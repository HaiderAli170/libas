"""Dataset of (person wearing garment, flat garment photo) pairs.

Folder layout (VITON-HD uses the same names, so it works as-is; add your own pairs the same way):
    ROOT/image/xxx.jpg            person photo
    ROOT/cloth/yyy.jpg            flat garment photo on white
    ROOT/cloth-mask/yyy.jpg       optional; computed from the white background when missing
    ROOT/image-parse-v3/xxx.png   optional; VITON-HD human parsing, used for a sharper target mask
    ROOT/mp/xxx_lm.npy, xxx_seg.png   written by prepare.py (MediaPipe pose + segmentation)
    pairs file: lines "person.jpg cloth.jpg [top|full]"
"""
import random
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch.utils.data import Dataset

from .prep import MIN_TARGET, build_from_arrays, build_inputs, cloth_mask_from_white, upper_from_parse



def read_pairs(root: Path, pairs_file=None):
    if pairs_file and Path(pairs_file).is_file():
        rows = [l.split() for l in Path(pairs_file).read_text().splitlines() if l.strip()]
        return [(r[0], r[1], r[2] if len(r) > 2 else "top") for r in rows]
    names = sorted(p.name for p in (root / "image").iterdir())
    return [(n, n, "top") for n in names if (root / "cloth" / n).exists()]


class TryOnDataset(Dataset):
    def __init__(self, root, pairs_file=None, size=(256, 192), train=True):
        self.root = Path(root)
        self.size = size
        self.train = train
        pairs = read_pairs(self.root, pairs_file)
        if train:
            # training needs each person with THE garment they wear (VITON-HD: same file name).
            # Some copies ship an "unpaired" pairs list (person A + garment B): the warp then cannot
            # match anything and learns to output nothing.
            fixed = [(a, a, k) if a != b and (self.root / "cloth" / a).exists() else (a, b, k) for a, b, k in pairs]
            changed = sum(f[1] != p[1] for f, p in zip(fixed, pairs))
            if changed:
                print(f"pairs file: {changed}/{len(pairs)} rows paired a person with a different garment; using their own garment")
            pairs = fixed
        self.pairs = [p for p in pairs if (self.root / "mp" / f"{Path(p[0]).stem}_lm.npy").exists()]
        if not self.pairs:
            raise RuntimeError(f"No prepared pairs in {root}. Run prepare.py first.")

    def __len__(self):
        return len(self.pairs)

    def _cloth_mask(self, cname, cloth):
        p = self.root / "cloth-mask" / cname
        if p.exists():
            return np.asarray(Image.open(p).convert("L"))
        return cloth_mask_from_white(cloth)

    def _cached(self, pname, cname, kind, flip):
        """Fast path: training-size arrays written by prepare.py (cache<H>/p_*.npz, c_*.npz)."""
        cdir = self.root / f"cache{self.size[0]}"
        pp, cp = cdir / f"p_{Path(pname).stem}.npz", cdir / f"c_{Path(cname).stem}.npz"
        if not (pp.exists() and cp.exists()):
            return None
        P, C = np.load(pp), np.load(cp)
        lm = P["lm"] if P["lm"].size else None
        f = lambda a: a.astype(np.float32) / 127.5 - 1.0
        d = build_from_arrays(f(P["img"]), P["seg"], lm, f(C["cloth"]), C["mask"].astype(np.float32), kind, flip)
        target = d["region"][0] * d["clothes"][0]
        if "target" in P.files and P["target"].mean() >= MIN_TARGET:
            t = P["target"].astype(np.float32)
            target = t[:, ::-1] if flip else t
        d["target_mask"] = np.ascontiguousarray(target[None], np.float32)
        del d["clothes"]
        return {k: torch.from_numpy(np.ascontiguousarray(v)) for k, v in d.items()}

    def __getitem__(self, i):
        pname, cname, kind = self.pairs[i]
        flip = self.train and random.random() < 0.5
        fast = self._cached(pname, cname, kind, flip)
        if fast is not None:
            return fast
        stem = Path(pname).stem
        person = Image.open(self.root / "image" / pname)
        cloth = Image.open(self.root / "cloth" / cname)
        lm = np.load(self.root / "mp" / f"{stem}_lm.npy")
        lm = None if lm.size == 0 else lm
        seg = np.asarray(Image.open(self.root / "mp" / f"{stem}_seg.png"))
        d = build_inputs(person, seg, lm, cloth, self._cloth_mask(cname, cloth), self.size, kind, flip)

        # where the garment really is on the person (supervision for the warp)
        parse_p = self.root / "image-parse-v3" / f"{stem}.png"
        target = d["region"][0] * d["clothes"][0]
        if parse_p.exists():
            t = upper_from_parse(Image.open(parse_p), self.size).astype(np.float32)
            if t.mean() >= MIN_TARGET:
                target = t[:, ::-1].copy() if flip else t
        d["target_mask"] = target[None].astype(np.float32)
        del d["clothes"]
        return {k: torch.from_numpy(v) for k, v in d.items()}
