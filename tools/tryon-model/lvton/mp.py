"""MediaPipe pose (full) + multiclass segmentation: the same models the LIBAAS website runs in the browser
(public/models/pose_landmarker_full.task, selfie_multiclass_256x256.tflite)."""
import urllib.request
from pathlib import Path

import numpy as np

MODELS = {
    "pose": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task",
    "seg": "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite",
}


def ensure_models(cache="mp_models") -> dict:
    """Download the MediaPipe models once; returns {"pose": path, "seg": path}."""
    Path(cache).mkdir(exist_ok=True)
    paths = {}
    for k, url in MODELS.items():
        p = Path(cache) / url.rsplit("/", 1)[1]
        if not p.exists():
            urllib.request.urlretrieve(url, p)
        paths[k] = str(p)
    return paths


class Vision:
    def __init__(self, models="mp_models"):
        import mediapipe as mp
        from mediapipe.tasks import python as mpt
        from mediapipe.tasks.python import vision

        paths = models if isinstance(models, dict) else ensure_models(models)
        self.mp = mp
        self.pose = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=mpt.BaseOptions(model_asset_path=paths["pose"]), running_mode=vision.RunningMode.IMAGE, num_poses=1))
        self.seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
            base_options=mpt.BaseOptions(model_asset_path=paths["seg"]), running_mode=vision.RunningMode.IMAGE, output_category_mask=True))

    def __call__(self, rgb: np.ndarray):
        """rgb: uint8 (h, w, 3). Returns (landmarks (33,3) or None, labels uint8 (h, w))."""
        img = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))
        r = self.pose.detect(img)
        lm = None
        if r.pose_landmarks:
            lm = np.array([[p.x, p.y, p.visibility] for p in r.pose_landmarks[0]], np.float32)
        seg = np.asarray(self.seg.segment(img).category_mask.numpy_view()).astype(np.uint8)
        seg = seg.reshape(seg.shape[0], seg.shape[1])  # some versions return (h, w, 1)
        if seg.shape != rgb.shape[:2]:
            from PIL import Image
            seg = np.asarray(Image.fromarray(seg).resize((rgb.shape[1], rgb.shape[0]), Image.NEAREST))
        return lm, seg
