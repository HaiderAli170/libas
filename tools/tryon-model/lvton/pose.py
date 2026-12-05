"""Pose maps from MediaPipe Pose landmarks (33 points, normalised x/y in [0,1])."""
import numpy as np

# Keypoints used as heatmap channels (MediaPipe indices).
KEYPOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
# Left/right MediaPipe index pairs, swapped when the image is mirrored.
MIRROR = {11: 12, 12: 11, 13: 14, 14: 13, 15: 16, 16: 15, 23: 24, 24: 23, 25: 26, 26: 25, 27: 28, 28: 27,
          1: 4, 4: 1, 2: 5, 5: 2, 3: 6, 6: 3, 7: 8, 8: 7, 9: 10, 10: 9, 17: 18, 18: 17, 19: 20, 20: 19,
          21: 22, 22: 21, 29: 30, 30: 29, 31: 32, 32: 31}
LIMBS = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24),
         (23, 25), (25, 27), (24, 26), (26, 28)]
POSE_CHANNELS = len(KEYPOINTS) + 1  # heatmaps + one skeleton channel


def mirror_landmarks(lm: np.ndarray) -> np.ndarray:
    """lm: (33, 3) [x, y, visibility]. Returns the landmarks of the horizontally flipped image."""
    out = lm.copy()
    out[:, 0] = 1.0 - out[:, 0]
    idx = [MIRROR.get(i, i) for i in range(33)]
    return out[idx]


def pose_maps(lm: np.ndarray, h: int, w: int, sigma: float = 0.035) -> np.ndarray:
    """(POSE_CHANNELS, h, w) float32 in [0,1]: Gaussian heatmaps plus a skeleton line map.
    sigma is a fraction of the image height so maps look the same at every resolution."""
    s = sigma * h
    maps = np.zeros((POSE_CHANNELS, h, w), np.float32)
    if lm is None:
        return maps
    ys, xs = np.arange(h, dtype=np.float32), np.arange(w, dtype=np.float32)
    px, py, vis = lm[:, 0] * w, lm[:, 1] * h, lm[:, 2]
    for c, k in enumerate(KEYPOINTS):  # separable Gaussian: outer product of two 1-D curves
        if vis[k] > 0.5:
            maps[c] = np.outer(np.exp(-((ys - py[k]) ** 2) / (2 * s * s)), np.exp(-((xs - px[k]) ** 2) / (2 * s * s)))
    # skeleton at half resolution, then upsampled (it is a soft map anyway)
    h2, w2 = (h + 1) // 2, (w + 1) // 2
    gy, gx = np.mgrid[0:h2, 0:w2].astype(np.float32)
    gy, gx = gy * 2 + 0.5, gx * 2 + 0.5
    sk = np.zeros((h2, w2), np.float32)
    for a, b in LIMBS:
        if vis[a] > 0.5 and vis[b] > 0.5:
            ax, ay, bx, by = px[a], py[a], px[b], py[b]
            dx, dy = bx - ax, by - ay
            t = np.clip(((gx - ax) * dx + (gy - ay) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1)
            d2 = (gx - ax - t * dx) ** 2 + (gy - ay - t * dy) ** 2
            np.maximum(sk, np.exp(-d2 / (2 * (0.5 * s) ** 2)), out=sk)
    maps[-1] = sk.repeat(2, 0).repeat(2, 1)[:h, :w]
    return maps
