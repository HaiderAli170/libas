"""Turn (person photo, MediaPipe outputs, garment photo) into network inputs.

Used by training, offline inference and (mirrored in JS) the browser, so all three match.
"""
import numpy as np
from PIL import Image

from .agnostic import BG, CLOTHES, garment_region, agnostic
from .pose import pose_maps


def to_np(img: Image.Image, size, resample=Image.BICUBIC) -> np.ndarray:
    """PIL -> float32 (h, w, 3) in [-1, 1] at size=(h, w)."""
    h, w = size
    return np.asarray(img.convert("RGB").resize((w, h), resample), np.float32) / 127.5 - 1.0


def resize_labels(seg: np.ndarray, size) -> np.ndarray:
    h, w = size
    return np.asarray(Image.fromarray(seg.astype(np.uint8)).resize((w, h), Image.NEAREST))


# VITON-HD human parsing: label index -> colour when a copy stores the PNGs as RGB instead of palette indices
VITON_UPPER = (5, 6, 7)  # upper clothes, dress, coat
VITON_UPPER_RGB = ((255, 85, 0), (0, 0, 85), (0, 119, 221))
MIN_TARGET = 0.02  # a person photo whose garment covers less than 2% of the frame is treated as unlabelled


def upper_from_parse(parse_img: Image.Image, size=None) -> np.ndarray:
    """Upper-garment mask (h, w) uint8 from a VITON-HD parse PNG, palette-indexed or RGB."""
    if size is not None:
        parse_img = parse_img.resize((size[1], size[0]), Image.NEAREST)
    if parse_img.mode in ("P", "L", "I", "I;16"):
        return np.isin(np.asarray(parse_img), VITON_UPPER).astype(np.uint8)
    a = np.asarray(parse_img.convert("RGB")).astype(np.int16)
    m = np.zeros(a.shape[:2], bool)
    for c in VITON_UPPER_RGB:
        m |= (np.abs(a - np.array(c, np.int16)).max(-1) <= 4)
    return m.astype(np.uint8)


def cloth_mask_from_white(cloth: Image.Image, thresh: int = 235) -> np.ndarray:
    """Mask of a garment shot on a white/very light background (largest blob, holes filled)."""
    import cv2

    a = np.asarray(cloth.convert("RGB"))
    m = (a.min(axis=2) < thresh).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    out = np.zeros_like(m)
    if cs:
        cv2.drawContours(out, [max(cs, key=cv2.contourArea)], -1, 255, -1)
    return out


def build_from_arrays(img: np.ndarray, seg: np.ndarray, lm, cl: np.ndarray, cm: np.ndarray, kind: str = "top", flip: bool = False):
    """All inputs already at training size. img/cl: float (h, w, 3) in [-1,1]; seg uint8 (h, w); cm float (h, w)."""
    from .pose import mirror_landmarks

    h, w = seg.shape
    lm = None if lm is None else np.asarray(lm, np.float32)
    if flip:
        img, seg, cl, cm = img[:, ::-1], seg[:, ::-1], cl[:, ::-1], cm[:, ::-1]
        if lm is not None:
            lm = mirror_landmarks(lm)
    region = garment_region(np.ascontiguousarray(seg), lm, kind)
    ag = agnostic(np.ascontiguousarray(img), region)
    body = (seg != BG).astype(np.float32)[None]
    pm = pose_maps(lm, h, w)
    cl = cl * cm[..., None]  # garment on black outside its mask
    person_in = np.concatenate([ag.transpose(2, 0, 1), pm, body], 0)
    return {
        "person": person_in.astype(np.float32),
        "cloth": np.ascontiguousarray(cl.transpose(2, 0, 1), np.float32),
        "cloth_mask": np.ascontiguousarray(cm[None], np.float32),
        "image": np.ascontiguousarray(img.transpose(2, 0, 1), np.float32),
        "region": region[None].astype(np.float32),
        "clothes": (seg == CLOTHES)[None].astype(np.float32),  # MediaPipe "clothes" pixels
    }


def build_inputs(person: Image.Image, seg: np.ndarray, lm, cloth: Image.Image, cloth_mask: np.ndarray,
                 size=(256, 192), kind: str = "top", flip: bool = False):
    """Same as build_from_arrays, from full-size photos (used for live / offline inference)."""
    h, w = size
    cm = (np.asarray(Image.fromarray(cloth_mask.astype(np.uint8)).resize((w, h), Image.NEAREST)) > 127).astype(np.float32)
    return build_from_arrays(to_np(person, size), resize_labels(seg, size), lm, to_np(cloth, size), cm, kind, flip)
