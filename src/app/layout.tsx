import type { Metadata, Viewport } from "next";
import "@fontsource-variable/jost";
import "@fontsource-variable/bodoni-moda";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { PREFS_BOOT_SCRIPT } from "@/lib/market";
import "@fontsource-variable/noto-kufi-arabic";
import "@fontsource/amiri/400.css";
import "@fontsource/amiri/700.css";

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_BOOT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
