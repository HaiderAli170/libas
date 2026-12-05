"use client";
/**
 * Lazy, shared MediaPipe models for the try-on. Everything (WASM + models) is served from /public,
 * so camera frames and photos never leave the device.
 *
 *  - pose (VIDEO)  : live body tracking on the camera feed
 *  - pose (IMAGE)  : finds the model's body in a product photo
 *  - seg  (IMAGE)  : cuts the garment out of a product photo (clothes class)
 *  - seg  (VIDEO)  : hair / face / skin of the shopper, so they can sit in front of the garment
 *
 * selfie_multiclass_256x256 categories: 0 background, 1 hair, 2 body-skin, 3 face-skin, 4 clothes, 5 others.
 */
import type { ImageSegmenter, PoseLandmarker } from "@mediapipe/tasks-vision";

export const SEG = { background: 0, hair: 1, bodySkin: 2, faceSkin: 3, clothes: 4, others: 5 } as const;

type Vision = typeof import("@mediapipe/tasks-vision");
let mod: Promise<{ vision: Vision; fileset: Awaited<ReturnType<Vision["FilesetResolver"]["forVisionTasks"]>> }> | null = null;
const base = () => {
  mod ??= (async () => {
    const vision = await import("@mediapipe/tasks-vision");
    const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe");
    return { vision, fileset };
  })().catch((e) => {
    mod = null;
    throw e;
  });
  return mod;
};

/** Tries the GPU delegate first and falls back to CPU. */
async function withDelegate<T>(make: (delegate: "GPU" | "CPU") => Promise<T>): Promise<{ task: T; gpu: boolean }> {
  try {
    return { task: await make("GPU"), gpu: true };
  } catch {
    return { task: await make("CPU"), gpu: false };
  }
}

function once<T>(f: () => Promise<T>) {
  let p: Promise<T> | null = null;
  return () => {
    p ??= f().catch((e) => {
      p = null;
      throw e;
    });
    return p;
  };
}

export const videoPose = once(async (): Promise<PoseLandmarker> => {
  const { vision, fileset } = await base();
  const { task } = await withDelegate((delegate) =>
    vision.PoseLandmarker.createFromOptions(fileset, {
      // full model on GPU for accuracy; lite on CPU to keep the frame rate up
      baseOptions: { modelAssetPath: delegate === "GPU" ? "/models/pose_landmarker_full.task" : "/models/pose_landmarker_lite.task", delegate },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    }),
  );
  return task;
});

export const imagePose = once(async (): Promise<PoseLandmarker> => {
  const { vision, fileset } = await base();
  const { task } = await withDelegate((delegate) =>
    vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: "/models/pose_landmarker_full.task", delegate },
      runningMode: "IMAGE",
      numPoses: 2, // a second person in a product photo makes it a poor try-on source
      minPoseDetectionConfidence: 0.4,
    }),
  );
  return task;
});

const segmenter = (runningMode: "IMAGE" | "VIDEO") =>
  once(async (): Promise<ImageSegmenter> => {
    const { vision, fileset } = await base();
    const { task } = await withDelegate((delegate) =>
      vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/models/selfie_multiclass_256x256.tflite", delegate },
        runningMode,
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      }),
    );
    return task;
  });

export const imageSegmenter = segmenter("IMAGE");
export const videoSegmenter = segmenter("VIDEO");
