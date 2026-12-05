"""Quick check that everything runs (no GPU, no MediaPipe, no downloads): synthetic data,
a few training steps of every stage, ONNX export and a speed estimate."""
import shutil
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageDraw

root = Path("selftest_data")
shutil.rmtree(root, ignore_errors=True)
shutil.rmtree("selftest_ckpt", ignore_errors=True)
for d in ("image", "cloth", "mp"):
    (root / d).mkdir(parents=True)
rng = np.random.default_rng(0)
for i in range(6):
    n = f"{i:05d}.jpg"
    person = Image.new("RGB", (384, 512), (230, 230, 230))
    seg = Image.new("L", (384, 512), 0)
    dp, ds = ImageDraw.Draw(person), ImageDraw.Draw(seg)
    col = tuple(int(c) for c in rng.integers(0, 255, 3))
    dp.ellipse((160, 40, 224, 120), fill=(200, 160, 130)); ds.ellipse((160, 40, 224, 120), fill=3)
    dp.rectangle((120, 130, 264, 330), fill=col); ds.rectangle((120, 130, 264, 330), fill=4)
    dp.rectangle((140, 330, 244, 500), fill=(40, 40, 60)); ds.rectangle((140, 330, 244, 500), fill=4)
    person.save(root / "image" / n)
    seg.save(root / "mp" / f"{i:05d}_seg.png")
    cloth = Image.new("RGB", (384, 512), (255, 255, 255))
    ImageDraw.Draw(cloth).rectangle((90, 80, 294, 430), fill=col)
    cloth.save(root / "cloth" / n)
    lm = np.zeros((33, 3), np.float32); lm[:, 2] = 1
    pts = {0: (192, 80), 11: (250, 140), 12: (134, 140), 13: (280, 230), 14: (104, 230), 15: (290, 320), 16: (94, 320),
           23: (230, 330), 24: (154, 330), 25: (225, 420), 26: (160, 420), 27: (222, 495), 28: (162, 495)}
    for k, (x, y) in pts.items():
        lm[k, :2] = (x / 384, y / 512)
    np.save(root / "mp" / f"{i:05d}_lm.npy", lm)

py = sys.executable
for stage in ("warp", "gen", "e2e"):
    subprocess.run([py, "train.py", "--data", str(root), "--stage", stage, "--epochs", "1", "--batch", "2",
                    "--workers", "0", "--out", "selftest_ckpt", "--no-vgg-weights", "--max-steps", "2"], check=True)
subprocess.run([py, "export_onnx.py", "--ckpt", "selftest_ckpt", "--out", "selftest.onnx"], check=True)

import onnxruntime as ort
from lvton.model import PERSON_CHANNELS
sess = ort.InferenceSession("selftest.onnx", providers=["CPUExecutionProvider"])
feed = {"person": np.random.randn(1, PERSON_CHANNELS, 256, 192).astype(np.float32),
        "cloth": np.random.randn(1, 3, 256, 192).astype(np.float32), "cloth_mask": np.ones((1, 1, 256, 192), np.float32)}
sess.run(None, feed)
t = time.time()
for _ in range(10):
    sess.run(None, feed)
ms = (time.time() - t) / 10 * 1000
params = sum(p.numel() for p in torch.load("selftest_ckpt/warp.pt").values()) + sum(p.numel() for p in torch.load("selftest_ckpt/gen.pt").values())
print(f"SELFTEST OK · {params / 1e6:.1f}M parameters · {ms:.0f} ms per frame on this CPU (ONNX, 256x192)")
