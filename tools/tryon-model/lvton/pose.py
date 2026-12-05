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
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    s = sigma * h
    maps = np.zeros((POSE_CHANNELS, h, w), np.float32)
    if lm is None:
        return maps
    px, py, vis = lm[:, 0] * w, lm[:, 1] * h, lm[:, 2]
    for c, k in enumerate(KEYPOINTS):
        if vis[k] > 0.5:
            maps[c] = np.exp(-((xs - px[k]) ** 2 + (ys - py[k]) ** 2) / (2 * s * s))
    sk = maps[-1]
    for a, b in LIMBS:
        if vis[a] > 0.5 and vis[b] > 0.5:
            ax, ay, bx, by = px[a], py[a], px[b], py[b]
            dx, dy = bx - ax, by - ay
            t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1)
            d2 = (xs - ax - t * dx) ** 2 + (ys - ay - t * dy) ** 2
            np.maximum(sk, np.exp(-d2 / (2 * (0.5 * s) ** 2)), out=sk)
    return maps
