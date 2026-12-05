import type { Metadata } from "next";
import { Barlow_Condensed, DM_Sans } from "next/font/google";
import { BagDrawer } from "@/components/bag-drawer";
import { CartAnnouncer, CartProvider, SiteFrame } from "@/components/cart-provider";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { commerceEnabled } from "@/config/features";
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
  title: {
    default: "Berry Fuse",
    template: "%s · Berry Fuse",
  },
  description: "Berry Fuse sparkling. Six flavor pairings, coming soon.",
  robots: { index: false, follow: false, nocache: true },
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
            <div data-sticky-header className="sticky top-0 z-30 bg-ivory">
              <Header />
            </div>
            <main id="main" tabIndex={-1} className="outline-none">
              {children}
            </main>
            <Footer />
          </SiteFrame>
          {commerceEnabled ? <BagDrawer /> : null}
          <CartAnnouncer />
        </CartProvider>
      </body>
    </html>
  );
}
