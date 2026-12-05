import type { Metadata, Viewport } from "next";
import "@fontsource-variable/jost";
import "@fontsource-variable/bodoni-moda";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: { default: "LIBAAS — Pakistani Fashion Online | Shalwar Kameez, Lawn, Suits & More", template: "%s | LIBAAS" },
  description:
    "Shop men's and women's shalwar kameez, unstitched lawn, kurtas, suits, dresses, t-shirts and jeans. Try clothes on virtually with your camera. Cash on Delivery across Pakistan.",
  keywords: ["shalwar kameez", "unstitched lawn", "pakistani clothes online", "men kurta", "women suits", "virtual try on"],
  openGraph: { type: "website", siteName: "LIBAAS", locale: "en_PK" },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
