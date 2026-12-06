"""Train LIBAAS-VTON.

Stage 1 (warp): learn to bend the flat garment onto the body.
Stage 2 (gen):  learn to blend it in (arms, skin, folds, shadows); warp frozen.
Stage 3 (e2e):  fine-tune both together.

    python train.py --data /kaggle/working/train --pairs /kaggle/input/viton-hd/train_pairs.txt --stage warp --epochs 30
    python train.py ... --stage gen --epochs 30
    python train.py ... --stage e2e --epochs 10
Checkpoints are saved to --out after every epoch; rerun the same command to resume.
"""
import argparse
import time
from pathlib import Path

import torch
import torch.nn.functional as F
import torchvision.utils as vutils
from torch.utils.data import DataLoader

from lvton.data import TryOnDataset
from lvton.losses import VGGLoss, tv_loss
from lvton.model import GeneratorNet, WarpNet, warp


def warp_losses(batch, warped, wmask, flows, vgg):
    tm = batch["target_mask"]
    target = batch["image"] * tm
    loss = F.l1_loss(warped * tm, target) + F.l1_loss(wmask, tm) + 0.2 * vgg(warped * tm, target)
    # deep supervision on every pyramid level + smoothness
    for i, f in enumerate(flows):
        h, w = f.shape[-2:]
        t = F.interpolate(target, size=(h, w), mode="bilinear", align_corners=True)
        m = F.interpolate(tm, size=(h, w), mode="bilinear", align_corners=True)
        c = F.interpolate(batch["cloth"], size=(h, w), mode="bilinear", align_corners=True)
        loss = loss + 0.5 * F.l1_loss(warp(c, f) * m, t) + (0.5 / (len(flows) - i)) * tv_loss(f)
    return loss


def gen_losses(batch, out, m, wmask, vgg):
    img = batch["image"]
    return F.l1_loss(out, img) + vgg(out, img) + 0.5 * F.l1_loss(m, batch["target_mask"] * wmask)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--pairs", default=None)
    ap.add_argument("--stage", choices=["warp", "gen", "e2e"], required=True)
    ap.add_argument("--size", type=int, default=256, help="height; width = 3/4 of it (256 or 512)")
    ap.add_argument("--epochs", type=int, default=30)
    ap.add_argument("--batch", type=int, default=16)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--out", default="checkpoints")
    ap.add_argument("--no-vgg-weights", action="store_true", help="tests only")
    ap.add_argument("--max-steps", type=int, default=0, help="stop after N steps (tests)")
    a = ap.parse_args()

    dev = "cuda" if torch.cuda.is_available() else "cpu"
    size = (a.size, a.size * 3 // 4)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    ds = TryOnDataset(a.data, a.pairs, size, train=True)
    dl = DataLoader(ds, batch_size=a.batch, shuffle=True, num_workers=a.workers, drop_last=len(ds) > a.batch, pin_memory=dev == "cuda")
    print(f"{len(ds)} training pairs at {size[0]}x{size[1]} on {dev} ({torch.cuda.device_count()} GPU)")
    # sanity check: the warp learns from where the garment sits on the person; an empty target
    # makes it push the garment off the image (the run looks fine but learns nothing)
    idx = torch.linspace(0, len(ds) - 1, min(64, len(ds))).long().tolist()
    cov = [ds[i]["target_mask"].mean().item() for i in idx]
    empty = sum(c < 0.02 for c in cov)
    print(f"garment target coverage: mean {sum(cov) / len(cov):.3f}, {empty}/{len(cov)} empty")
    if empty > len(cov) // 2:
        raise SystemExit("Most garment targets are empty: check image-parse-v3 / prepare.py before training.")

    warp_net, gen_net = WarpNet().to(dev), GeneratorNet().to(dev)
    # load earlier stages
    for name, net in (("warp", warp_net), ("gen", gen_net)):
        for p in (out / f"{name}_best.pt", out / f"{name}.pt"):
            if p.exists():
                net.load_state_dict(torch.load(p, map_location=dev))
                print("loaded", p)
                break
    if a.stage == "warp":
        params = list(warp_net.parameters())
    elif a.stage == "gen":
        params = list(gen_net.parameters())
        warp_net.eval().requires_grad_(False)
    else:
        params = [{"params": warp_net.parameters(), "lr": a.lr * 0.1}, {"params": gen_net.parameters()}]
    opt = torch.optim.Adam(params, lr=a.lr, betas=(0.5, 0.999))
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=a.epochs * len(dl))
    vgg = VGGLoss(pretrained=not a.no_vgg_weights).to(dev)
    scaler = torch.amp.GradScaler(enabled=dev == "cuda")

    state_p = out / f"state_{a.stage}.pt"
    start = 0
    if state_p.exists():
        s = torch.load(state_p, map_location=dev)
        opt.load_state_dict(s["opt"]); sched.load_state_dict(s["sched"]); start = s["epoch"] + 1
        print(f"resuming {a.stage} at epoch {start}")

    W = torch.nn.DataParallel(warp_net) if torch.cuda.device_count() > 1 else warp_net
    G = torch.nn.DataParallel(gen_net) if torch.cuda.device_count() > 1 else gen_net
    step = 0
    for ep in range(start, a.epochs):
        if a.stage != "gen":
            warp_net.train()
        gen_net.train(a.stage != "warp")
        t0, total = time.time(), 0.0
        for batch in dl:
            batch = {k: v.to(dev, non_blocking=True) for k, v in batch.items()}
            with torch.autocast(dev, enabled=dev == "cuda"):
                if a.stage == "gen":
                    with torch.no_grad():
                        warped, wmask, flows = W(batch["person"], batch["cloth"], batch["cloth_mask"])
                else:
                    warped, wmask, flows = W(batch["person"], batch["cloth"], batch["cloth_mask"])
                if a.stage == "warp":
                    loss = warp_losses(batch, warped, wmask, flows, vgg)
                else:
                    o, _, m = G(batch["person"], warped, wmask)
                    loss = gen_losses(batch, o, m, wmask, vgg)
                    if a.stage == "e2e":
                        loss = loss + 0.5 * warp_losses(batch, warped, wmask, flows, vgg)
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.step(opt)
            scaler.update()
            sched.step()
            total += loss.item()
            step += 1
            if a.max_steps and step >= a.max_steps:
                break
        n = max(1, min(len(dl), step if a.max_steps else len(dl)))
        wm = wmask.float().mean().item()
        print(f"[{a.stage}] epoch {ep + 1}/{a.epochs} loss {total / n:.4f} warped-garment area {wm:.3f} ({time.time() - t0:.0f}s)")
        if wm < 0.01:
            print("  WARNING: the warped garment is almost empty - the warp is collapsing")
        torch.save(warp_net.state_dict(), out / "warp.pt")
        torch.save(gen_net.state_dict(), out / "gen.pt")
        torch.save({"opt": opt.state_dict(), "sched": sched.state_dict(), "epoch": ep}, state_p)
        # sample sheet: photo | garment | target (garment on the photo) | warped | result
        with torch.no_grad():
            tm = batch["target_mask"][:4]
            sheet = [batch["image"][:4], batch["cloth"][:4], batch["image"][:4] * tm, warped[:4].float()]
            if a.stage != "warp":
                sheet.append(o[:4].float())
            vutils.save_image(torch.cat(sheet, 3), out / f"sample_{a.stage}_{ep + 1:03d}.jpg", nrow=1, normalize=True, value_range=(-1, 1))
        if a.max_steps and step >= a.max_steps:
            break


if __name__ == "__main__":
    main()
