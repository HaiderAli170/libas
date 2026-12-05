"""Real-time try-on on your webcam with a trained model (like the browser version will work).

    python live.py --ckpt checkpoints --garment my_abaya.jpg --kind full
Press Q to quit. Uses the GPU if there is one.
"""
import argparse
import time
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image

from lvton.model import TryOnModel
from lvton.mp import Vision
from lvton.prep import build_inputs, cloth_mask_from_white


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ckpt", default="checkpoints")
    ap.add_argument("--garment", required=True)
    ap.add_argument("--kind", default="top", choices=["top", "full"])
    ap.add_argument("--size", type=int, default=256)
    ap.add_argument("--camera", type=int, default=0)
    a = ap.parse_args()
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    size = (a.size, a.size * 3 // 4)
    m = TryOnModel().eval().to(dev)
    m.warp.load_state_dict(torch.load(Path(a.ckpt) / "warp.pt", map_location=dev))
    m.gen.load_state_dict(torch.load(Path(a.ckpt) / "gen.pt", map_location=dev))
    cloth = Image.open(a.garment).convert("RGB")
    cmask = cloth_mask_from_white(cloth)
    vision = Vision()
    cap = cv2.VideoCapture(a.camera)
    t, n = time.time(), 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frame = cv2.flip(frame, 1)
        fh, fw = frame.shape[:2]
        cw = int(fh * 0.75)  # centre 3:4 crop
        crop = cv2.cvtColor(frame[:, (fw - cw) // 2:(fw - cw) // 2 + cw], cv2.COLOR_BGR2RGB)
        lm, seg = vision(crop)
        d = build_inputs(Image.fromarray(crop), seg, lm, cloth, cmask, size, a.kind)
        with torch.no_grad():
            out = m(*(torch.from_numpy(d[k])[None].to(dev) for k in ("person", "cloth", "cloth_mask")))
        img = ((out[0].permute(1, 2, 0).cpu().numpy() + 1) * 127.5).clip(0, 255).astype(np.uint8)
        img = cv2.resize(img, (cw, fh), interpolation=cv2.INTER_CUBIC)
        n += 1
        fps = n / (time.time() - t)
        view = np.hstack([cv2.cvtColor(crop, cv2.COLOR_RGB2BGR), cv2.cvtColor(img, cv2.COLOR_RGB2BGR)])
        cv2.putText(view, f"{fps:.1f} FPS", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2)
        cv2.imshow("LIBAAS-VTON live (Q to quit)", view)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break
    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
