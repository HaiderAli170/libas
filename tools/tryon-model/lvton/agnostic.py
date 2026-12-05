"""The "agnostic" person: the shopper with the area the new garment will cover blanked out.

Built only from MediaPipe outputs (pose + multiclass segmentation) so training and live
inference in the browser use exactly the same rule.

MediaPipe selfie_multiclass_256x256 classes: 0 background, 1 hair, 2 body skin, 3 face skin,
4 clothes, 5 others (accessories).
"""
import numpy as np

BG, HAIR, BODY, FACE, CLOTHES, OTHERS = range(6)


def _dilate(m: np.ndarray, r: int) -> np.ndarray:
    if r <= 0:
        return m
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy > r * r:
                continue
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def garment_region(seg: np.ndarray, lm: np.ndarray, kind: str = "top") -> np.ndarray:
    """Boolean (h, w) mask of the area to replace.

    kind="top":  clothes + arms between the shoulders and a little below the hips (shirts, kurtas' tops)
    kind="full": clothes + arms/legs from the shoulders down to the ankles (thobe, abaya, dress)
    """
    h, w = seg.shape
    ys = np.arange(h)[:, None].repeat(w, 1)
    area = (seg == CLOTHES) | (seg == BODY)
    if lm is None:
        return _dilate(seg == CLOTHES, max(1, h // 64))
    sh_y = min(lm[11, 1], lm[12, 1]) * h
    hip_y = max(lm[23, 1], lm[24, 1]) * h
    torso = max(hip_y - sh_y, h * 0.1)
    top = sh_y - 0.12 * torso
    if kind == "full":
        ank = [lm[k, 1] * h for k in (27, 28) if lm[k, 2] > 0.5]
        bottom = max(ank) if ank else h
    else:
        bottom = hip_y + 0.25 * torso
    region = area & (ys >= top) & (ys <= bottom)
    region &= ~(seg == FACE) & ~(seg == HAIR)
    region = _dilate(region, max(1, h // 64))
    region &= ~(seg == FACE)
    return region


def agnostic(img: np.ndarray, region: np.ndarray) -> np.ndarray:
    """img: (h, w, 3) float in [-1, 1]; returns the image with the region set to 0 (grey)."""
    out = img.copy()
    out[region] = 0.0
    return out
