"""LIBAAS-VTON network, written from scratch.

Two modules:
  WarpNet       coarse-to-fine appearance flow: bends the flat garment photo onto the body.
  GeneratorNet  U-Net: paints arms, skin, folds and shadows, and decides where the warped
                garment shows (composition mask).
Plain convolutions + grid_sample only, so it exports to ONNX and runs in the browser.
"""
import torch
import torch.nn as nn
import torch.nn.functional as F

from .pose import POSE_CHANNELS

PERSON_CHANNELS = 3 + POSE_CHANNELS + 1  # agnostic RGB + pose maps + body silhouette
CLOTH_CHANNELS = 4  # garment RGB + garment mask


def conv(i, o, s=1):
    """3x3 conv block; depthwise-separable when there are enough input channels (much faster)."""
    if i < 16:
        return nn.Sequential(nn.Conv2d(i, o, 3, s, 1, bias=False), nn.BatchNorm2d(o), nn.LeakyReLU(0.1, inplace=True))
    return nn.Sequential(
        nn.Conv2d(i, i, 3, s, 1, groups=i, bias=False), nn.BatchNorm2d(i), nn.LeakyReLU(0.1, inplace=True),
        nn.Conv2d(i, o, 1, bias=False), nn.BatchNorm2d(o), nn.LeakyReLU(0.1, inplace=True),
    )


class ResBlock(nn.Module):
    """Mobile-style residual block: depthwise 3x3 + pointwise 1x1 (cheap enough for real time)."""

    def __init__(self, c):
        super().__init__()
        self.body = nn.Sequential(
            nn.Conv2d(c, c, 3, 1, 1, groups=c, bias=False), nn.BatchNorm2d(c), nn.LeakyReLU(0.1, inplace=True),
            nn.Conv2d(c, c, 1, bias=False), nn.BatchNorm2d(c), nn.LeakyReLU(0.1, inplace=True),
            nn.Conv2d(c, c, 3, 1, 1, groups=c, bias=False), nn.BatchNorm2d(c),
            nn.Conv2d(c, c, 1, bias=False), nn.BatchNorm2d(c),
        )

    def forward(self, x):
        return F.leaky_relu(x + self.body(x), 0.1)


class Pyramid(nn.Module):
    """Feature pyramid: returns features at 1/2, 1/4, 1/8, 1/16 resolution."""

    def __init__(self, cin, chans=(32, 64, 128, 192)):
        super().__init__()
        self.stages = nn.ModuleList()
        c = cin
        for o in chans:
            self.stages.append(nn.Sequential(conv(c, o, 2), ResBlock(o)))
            c = o
        self.chans = chans

    def forward(self, x):
        feats = []
        for s in self.stages:
            x = s(x)
            feats.append(x)
        return feats


def base_grid(n, h, w, device, dtype):
    ys = torch.linspace(-1, 1, h, device=device, dtype=dtype)
    xs = torch.linspace(-1, 1, w, device=device, dtype=dtype)
    gy, gx = torch.meshgrid(ys, xs, indexing="ij")
    return torch.stack([gx, gy], -1).unsqueeze(0).expand(n, h, w, 2)


def warp(x, flow):
    """Sample x at (identity grid + flow). flow: (n, 2, h, w) in normalised [-1,1] units."""
    n, _, h, w = flow.shape
    if x.shape[-2:] != (h, w):
        x = F.interpolate(x, size=(h, w), mode="bilinear", align_corners=True)
    grid = base_grid(n, h, w, flow.device, flow.dtype) + flow.permute(0, 2, 3, 1)
    return F.grid_sample(x, grid, mode="bilinear", padding_mode="zeros", align_corners=True)


class FlowHead(nn.Module):
    def __init__(self, c):
        super().__init__()
        self.net = nn.Sequential(conv(2 * c, c), conv(c, c // 2), nn.Conv2d(c // 2, 2, 3, 1, 1))
        nn.init.zeros_(self.net[-1].weight)
        nn.init.zeros_(self.net[-1].bias)

    def forward(self, cloth_f, person_f):
        return self.net(torch.cat([cloth_f, person_f], 1))


class WarpNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.cloth_enc = Pyramid(CLOTH_CHANNELS)
        self.person_enc = Pyramid(PERSON_CHANNELS)
        self.heads = nn.ModuleList([FlowHead(c) for c in self.cloth_enc.chans])

    def forward(self, person, cloth, cloth_mask):
        """Returns (warped cloth, warped mask, list of flows from coarse to fine)."""
        cf = self.cloth_enc(torch.cat([cloth, cloth_mask], 1))
        pf = self.person_enc(person)
        flow = None
        flows = []
        for lvl in reversed(range(len(cf))):  # 1/16 -> 1/2
            c = cf[lvl]
            if flow is None:
                n, _, h, w = c.shape
                flow = torch.zeros(n, 2, h, w, device=c.device, dtype=c.dtype)
            else:
                flow = F.interpolate(flow, size=c.shape[-2:], mode="bilinear", align_corners=True)
            flow = flow + self.heads[lvl](warp(c, flow), pf[lvl])
            flows.append(flow)
        full = F.interpolate(flow, size=cloth.shape[-2:], mode="bilinear", align_corners=True)
        return warp(cloth, full), warp(cloth_mask, full), flows


class GeneratorNet(nn.Module):
    """U-Net at half resolution; the sharp warped garment is composited back at full resolution."""

    def __init__(self, chans=(32, 64, 128, 256)):
        super().__init__()
        cin = PERSON_CHANNELS + 4  # person inputs + warped cloth + warped mask
        self.inc = nn.Sequential(conv(cin, chans[0], 2), ResBlock(chans[0]))
        self.downs = nn.ModuleList()
        for a, b in zip(chans[:-1], chans[1:]):
            self.downs.append(nn.Sequential(conv(a, b, 2), ResBlock(b)))
        self.mid = nn.Sequential(ResBlock(chans[-1]), ResBlock(chans[-1]))
        self.ups = nn.ModuleList()
        for a, b in zip(reversed(chans[1:]), reversed(chans[:-1])):
            self.ups.append(nn.Sequential(conv(a + b, b), ResBlock(b)))
        self.out = nn.Conv2d(chans[0], 4, 3, 1, 1)

    def forward(self, person, warped, warped_mask):
        x = self.inc(torch.cat([person, warped, warped_mask], 1))
        skips = [x]
        for d in self.downs:
            x = d(x)
            skips.append(x)
        x = self.mid(skips.pop())
        for u in self.ups:
            s = skips.pop()
            x = F.interpolate(x, size=s.shape[-2:], mode="bilinear", align_corners=False)
            x = u(torch.cat([x, s], 1))
        o = F.interpolate(self.out(x), size=person.shape[-2:], mode="bilinear", align_corners=False)
        rendered = torch.tanh(o[:, :3])
        m = torch.sigmoid(o[:, 3:4]) * warped_mask
        return warped * m + rendered * (1 - m), rendered, m


class TryOnModel(nn.Module):
    """Full model used for export / inference."""

    def __init__(self):
        super().__init__()
        self.warp = WarpNet()
        self.gen = GeneratorNet()

    def forward(self, person, cloth, cloth_mask):
        warped, wmask, _ = self.warp(person, cloth, cloth_mask)
        out, _, _ = self.gen(person, warped, wmask)
        return out
