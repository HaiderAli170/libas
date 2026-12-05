import type { Product } from "@/lib/types";

/** Body try-on works for garments worn on the torso/legs; headwear (shemagh, ghutra) is excluded for now. */
export const canTryOn = (p: Pick<Product, "silhouette">) => p.silhouette !== "headwear";
