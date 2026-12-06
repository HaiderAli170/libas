"""Prepare a dataset once: MediaPipe pose + segmentation for every person photo (ROOT/mp/) and a
small training-size cache (ROOT/cache256/) so training doesn't decode full-size photos every step.

    python prepare.py --root /kaggle/input/.../train --out /kaggle/working/train --workers 4
Safe to stop and rerun: finished photos are skipped.
"""
import argparse
import multiprocessing as mproc
import os
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from tqdm import tqdm

_vision = None
_cfg = {}


def link_dir(src: Path, dst: Path):
    if dst.exists() or not src.exists():
        return
    try:
        os.symlink(src, dst, target_is_directory=True)
    except OSError:
        shutil.copytree(src, dst)


def _init(cfg):
    global _vision, _cfg
    _cfg = cfg
    from lvton.mp import Vision

    _vision = Vision(cfg["models"])


def person_job(name: str):
    root, out, size = Path(_cfg["root"]), Path(_cfg["out"]), _cfg["size"]
    h, w = size
    stem = Path(name).stem
    lm_p, seg_p = out / "mp" / f"{stem}_lm.npy", out / "mp" / f"{stem}_seg.png"
    cache_p = out / f"cache{h}" / f"p_{stem}.npz"
    if cache_p.exists() and lm_p.exists():
        P = np.load(cache_p)
        return float(P["target"].mean()) if "target" in P.files else -1.0
    im = Image.open(root / "image" / name).convert("RGB")
    if lm_p.exists() and seg_p.exists():
        lm = np.load(lm_p)
        lm = None if lm.size == 0 else lm
        seg = np.asarray(Image.open(seg_p))
    else:
        lm, seg = _vision(np.asarray(im))
        np.save(lm_p, lm if lm is not None else np.zeros((0,), np.float32))
        Image.fromarray(seg).save(seg_p)
    data = {
        "img": np.asarray(im.resize((w, h), Image.BICUBIC), np.uint8),
        "seg": np.asarray(Image.fromarray(seg).resize((w, h), Image.NEAREST), np.uint8),
        "lm": lm if lm is not None else np.zeros((0,), np.float32),
    }
    parse_p = root / "image-parse-v3" / f"{stem}.png"
    if parse_p.exists():
        from lvton.prep import upper_from_parse

        data["target"] = upper_from_parse(Image.open(parse_p), (h, w))
    np.savez(cache_p, **data)
    return float(data["target"].mean()) if "target" in data else -1.0


def cloth_job(name: str):
    from lvton.prep import cloth_mask_from_white

    root, out, size = Path(_cfg["root"]), Path(_cfg["out"]), _cfg["size"]
    h, w = size
    cache_p = out / f"cache{h}" / f"c_{Path(name).stem}.npz"
    if cache_p.exists():
        return 0
    cloth = Image.open(root / "cloth" / name).convert("RGB")
    mp_ = root / "cloth-mask" / name
    mask = np.asarray(Image.open(mp_).convert("L")) if mp_.exists() else cloth_mask_from_white(cloth)
    np.savez(cache_p, cloth=np.asarray(cloth.resize((w, h), Image.BICUBIC), np.uint8),
             mask=(np.asarray(Image.fromarray(mask).resize((w, h), Image.NEAREST)) > 127).astype(np.uint8))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True, help="folder with image/ and cloth/")
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", type=int, default=256, help="training height (width = 3/4)")
    ap.add_argument("--workers", type=int, default=os.cpu_count() or 2)
    ap.add_argument("--limit", type=int, default=0, help="only the first N images (quick test)")
    a = ap.parse_args()
    root, out = Path(a.root), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for d in ("image", "cloth", "cloth-mask", "image-parse-v3"):
        link_dir(root / d, out / d)
    (out / "mp").mkdir(exist_ok=True)
    (out / f"cache{a.size}").mkdir(exist_ok=True)
    from lvton.mp import ensure_models

    cfg = {"root": str(root), "out": str(out), "size": (a.size, a.size * 3 // 4), "models": ensure_models("mp_models")}
    people = sorted(p.name for p in (root / "image").iterdir())
    clothes = sorted(p.name for p in (root / "cloth").iterdir())
    if a.limit:
        people, clothes = people[: a.limit], clothes[: a.limit]
    ctx = mproc.get_context("spawn")
    with ctx.Pool(a.workers, initializer=_init, initargs=(cfg,)) as pool:
        cov = [c for c in tqdm(pool.imap_unordered(person_job, people, chunksize=8), total=len(people), desc="people", mininterval=30) if c is not None]
        list(tqdm(pool.imap_unordered(cloth_job, clothes, chunksize=16), total=len(clothes), desc="clothes", mininterval=30))
    labelled = [c for c in cov if c >= 0]
    print(f"done: {len(people)} people, {len(clothes)} garments, cache in {out / f'cache{a.size}'}")
    if labelled:
        ok = sum(c >= 0.02 for c in labelled)
        print(f"garment labels: {ok}/{len(labelled)} usable, mean coverage {np.mean(labelled):.3f} (expect ~0.15-0.30)")
    else:
        print("garment labels: no image-parse-v3 folder; MediaPipe clothes mask will be used")


if __name__ == "__main__":
    main()
