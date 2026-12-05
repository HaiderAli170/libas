"""Export the trained model to ONNX for the browser (onnxruntime-web, WebGPU/WASM).

    python export_onnx.py --ckpt checkpoints --size 256 --out libaas_vton_256.onnx
"""
import argparse
from pathlib import Path

import numpy as np
import torch

from lvton.model import CLOTH_CHANNELS, PERSON_CHANNELS, TryOnModel


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ckpt", default="checkpoints")
    ap.add_argument("--size", type=int, default=256)
    ap.add_argument("--out", default="libaas_vton.onnx")
    a = ap.parse_args()
    h, w = a.size, a.size * 3 // 4
    m = TryOnModel().eval()
    ck = Path(a.ckpt)
    m.warp.load_state_dict(torch.load(ck / "warp.pt", map_location="cpu"))
    m.gen.load_state_dict(torch.load(ck / "gen.pt", map_location="cpu"))
    x = (torch.randn(1, PERSON_CHANNELS, h, w), torch.randn(1, 3, h, w), torch.ones(1, 1, h, w))
    torch.onnx.export(m, x, a.out, input_names=["person", "cloth", "cloth_mask"], output_names=["tryon"],
                      opset_version=17, dynamo=False)
    import onnxruntime as ort

    sess = ort.InferenceSession(a.out, providers=["CPUExecutionProvider"])
    ref = m(*x).detach().numpy()
    got = sess.run(None, {"person": x[0].numpy(), "cloth": x[1].numpy(), "cloth_mask": x[2].numpy()})[0]
    print(f"exported {a.out} ({Path(a.out).stat().st_size / 1e6:.1f} MB), max diff vs PyTorch {np.abs(ref - got).max():.2e}")


if __name__ == "__main__":
    main()
