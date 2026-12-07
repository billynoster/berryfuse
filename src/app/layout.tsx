import type { Metadata } from "next";
import { Barlow_Condensed, DM_Sans } from "next/font/google";
import { BagDrawer } from "@/components/bag-drawer";
import { CartAnnouncer, CartProvider, SiteFrame } from "@/components/cart-provider";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { MainRegion, PublicChrome } from "@/components/site-chrome";
import { commerceEnabled } from "@/config/features";
import { siteUrl, titleTemplate } from "@/lib/seo";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Berry Fuse",
    template: titleTemplate,
  },
  description: "Six sparkling flavor pairings. One refreshingly simple idea. Coming soon from Berry Fuse.",
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${barlow.variable}`}>
      <body className="bg-ivory font-sans text-ink antialiased">
        <CartProvider>
          <SiteFrame>
            <a className="skip-link" href="#main">
              Skip to content
            </a>
            <PublicChrome>
              <div data-sticky-header className="sticky top-0 z-30 bg-ivory">
                <Header />
              </div>
            </PublicChrome>
            <MainRegion>{children}</MainRegion>
            <PublicChrome>
              <Footer />
            </PublicChrome>
          </SiteFrame>
          {commerceEnabled ? <BagDrawer /> : null}
          <CartAnnouncer />
        </CartProvider>
      </body>
    </html>
  );
}
