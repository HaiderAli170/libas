import type { Metadata } from "next";
import { EnterMarket } from "./EnterMarket";

// Shareable entry link for the Saudi storefront. WhatsApp/LinkedIn read these tags for the link preview,
// then the page switches the visitor to KSA + Arabic and opens the store.
const IMAGE = "https://images.unsplash.com/photo-1616147147027-60d49d3582c4?auto=format&fit=crop&w=1200&h=630&q=80";
const TITLE = "لباس — أزياء سعودية مع غرفة قياس افتراضية";
const DESC = "عبايات وثياب وبشوت وقفاطين، وجرّبها عليك بالكاميرا قبل الشراء. مدى وApple Pay وتابي وتمارا، والدفع عند الاستلام في جميع مناطق المملكة.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  openGraph: { type: "website", siteName: "لباس LIBAAS", locale: "ar_SA", title: TITLE, description: DESC, images: [{ url: IMAGE, width: 1200, height: 630, alt: "LIBAAS" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [IMAGE] },
};

export default function KsaPage() {
  return <EnterMarket />;
}
