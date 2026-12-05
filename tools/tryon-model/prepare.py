"""Run MediaPipe on every person photo once and cache the results (ROOT/mp/).

    python prepare.py --root /kaggle/input/viton-hd/train --out /kaggle/working/train
The output folder gets links/copies of image/, cloth/, cloth-mask/, image-parse-v3/ plus mp/.
"""
import argparse
import os
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from tqdm import tqdm

from lvton.mp import Vision


def link_dir(src: Path, dst: Path):
    if dst.exists() or not src.exists():
        return
    try:
        os.symlink(src, dst, target_is_directory=True)
    except OSError:
        shutil.copytree(src, dst)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True, help="folder with image/ and cloth/")
    ap.add_argument("--out", required=True)
    ap.add_argument("--limit", type=int, default=0, help="only the first N images (quick test)")
    a = ap.parse_args()
    root, out = Path(a.root), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for d in ("image", "cloth", "cloth-mask", "image-parse-v3"):
        link_dir(root / d, out / d)
    (out / "mp").mkdir(exist_ok=True)
    v = Vision()
    names = sorted(p.name for p in (root / "image").iterdir())
    if a.limit:
        names = names[: a.limit]
    missing = 0
    for n in tqdm(names):
        stem = Path(n).stem
        if (out / "mp" / f"{stem}_lm.npy").exists():
            continue
        rgb = np.asarray(Image.open(root / "image" / n).convert("RGB"))
        lm, seg = v(rgb)
        missing += lm is None
        np.save(out / "mp" / f"{stem}_lm.npy", lm if lm is not None else np.zeros((0,), np.float32))
        Image.fromarray(seg).save(out / "mp" / f"{stem}_seg.png")
    print(f"done: {len(names)} images, {missing} without a detected pose")


if __name__ == "__main__":
    main()
