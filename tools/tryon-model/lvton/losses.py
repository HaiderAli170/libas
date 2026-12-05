import torch
import torch.nn as nn
import torch.nn.functional as F


class VGGLoss(nn.Module):
    """Perceptual loss on VGG19 features (ImageNet weights downloaded by torchvision)."""

    def __init__(self, pretrained=True):
        super().__init__()
        import torchvision

        weights = torchvision.models.VGG19_Weights.IMAGENET1K_V1 if pretrained else None
        feats = torchvision.models.vgg19(weights=weights).features.eval()
        for p in feats.parameters():
            p.requires_grad = False
        self.slices = nn.ModuleList([feats[:2], feats[2:7], feats[7:12], feats[12:21], feats[21:30]])
        self.w = [1 / 32, 1 / 16, 1 / 8, 1 / 4, 1.0]
        self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1))
        self.register_buffer("std", torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))

    def forward(self, x, y):
        x = ((x + 1) / 2 - self.mean) / self.std
        y = ((y + 1) / 2 - self.mean) / self.std
        loss = 0.0
        for s, w in zip(self.slices, self.w):
            x, y = s(x), s(y)
            loss = loss + w * F.l1_loss(x, y.detach())
        return loss


def tv_loss(flow):
    """Smoothness of a flow field (keeps the garment from tearing)."""
    return (flow[:, :, 1:] - flow[:, :, :-1]).abs().mean() + (flow[:, :, :, 1:] - flow[:, :, :, :-1]).abs().mean()
