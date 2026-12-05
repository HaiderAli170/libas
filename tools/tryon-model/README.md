# LIBAAS-VTON: our own real-time try-on model

A small try-on network written from scratch for LIBAAS. It is trained on photos and then **runs live on the
camera**, Snapchat-style: every frame, MediaPipe finds the body, and the model draws the garment onto it.

| File | What it does |
|---|---|
| `lvton/model.py` | The network: **WarpNet** (bends the garment onto the body) + **GeneratorNet** (arms, folds, shadows, blending) |
| `lvton/prep.py`, `agnostic.py`, `pose.py` | Inputs from MediaPipe pose + segmentation, the same as the website uses |
| `prepare.py` | Runs MediaPipe once over a dataset |
| `train.py` | 3 training stages: `warp` → `gen` → `e2e` (resumable) |
| `export_onnx.py` | Exports the model to ONNX for the browser (onnxruntime-web) |
| `live.py` | Live webcam test on a PC |
| `selftest.py` | Checks that everything runs (CPU, synthetic data) |
| `LIBAAS_VTON_train_kaggle.ipynb` | Free training on Kaggle GPUs; the steps are inside |

## Data and licences
* **VITON-HD** (women's tops) is for research only. Use it to build and check the model.
* For **thobes/abayas** and **commercial use**, train on our own pairs (person wearing the garment + flat
  garment photo), collected with brands' permission. Write `pairs.txt` lines as `person.jpg cloth.jpg full|top`.

## Speed target
256×192, about 4.5 M parameters: tens of frames per second on a laptop GPU / WebGPU.
