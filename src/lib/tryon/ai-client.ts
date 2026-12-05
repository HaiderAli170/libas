"use client";
/** Shared browser helpers for the AI photo try-on (store page and embeddable widget). */

export const AI_ERRORS: Record<string, string> = {
  not_configured: "AI try-on isn’t switched on yet. The store owner needs to add a Gemini API key.",
  rate_limited: "You’ve made a lot of try-ons this hour. Please try again a little later.",
  quota: "This store’s try-ons for today are used up. Please try again tomorrow.",
  bad_key: "This try-on button isn’t set up correctly. Please contact the store.",
  garment_unavailable: "We couldn’t load this product’s photo. Try another product.",
  bad_request: "That photo couldn’t be used. Try a JPG or PNG under 5 MB.",
  timeout: "The AI took too long. Please try again.",
};
export const AI_FALLBACK_ERROR = "The AI couldn’t create the image this time. Please try again or use another photo.";
export const AI_STEPS = ["Reading your pose…", "Matching the fabric and embroidery…", "Draping the garment…", "Adding light and shadows…"];

/** Downscale a photo to ≤1024 px JPEG so uploads are quick and cheap. */
export function shrinkImage(file: File): Promise<{ url: string; img: HTMLImageElement }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.9);
      const out = new Image();
      out.onload = () => resolve({ url, img: out });
      out.src = url;
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}


/** Downscale a canvas/video frame snapshot the same way. */
export function shrinkDataUrl(url: string) {
  return fetch(url).then((r) => r.blob()).then((b) => shrinkImage(new File([b], "photo.jpg", { type: b.type })));
}

export interface AiRequest {
  person: string;
  garmentUrl: string;
  name: string;
  kind: string;
  color?: string;
  size?: string;
  fit?: string;
  key?: string;
}

/** Call the AI try-on endpoint; resolves to an image data URL or throws a readable message. */
export async function runAiTryOn(req: AiRequest, base = ""): Promise<string> {
  let r: Response;
  try {
    r = await fetch(`${base}/api/tryon/ai`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
  } catch {
    throw new Error("Network error. Please check your connection and try again.");
  }
  const j = (await r.json().catch(() => ({}))) as { image?: string; error?: string };
  if (j.image) return j.image;
  throw new Error((j.error && AI_ERRORS[j.error]) || AI_FALLBACK_ERROR);
}
