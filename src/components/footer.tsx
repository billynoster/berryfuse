import Link from "next/link";
import { Logo } from "@/components/logo";
import { PartnerLink } from "@/components/retailers/partner-link";
import { commerceEnabled } from "@/config/features";
import { footerNav } from "@/lib/nav";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-12 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 w-fit items-center">
          <Logo className="w-16" />
        </Link>
        <nav aria-label="Footer" className="flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-8">
          {footerNav.map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center font-medium underline">
              {item.label}
            </Link>
          ))}
          <PartnerLink source="footer" className="inline-flex min-h-11 items-center font-medium underline" />
          {commerceEnabled ? (
            <Link href="/bag" className="inline-flex min-h-11 items-center font-medium underline">
              Bag
            </Link>
          ) : null}
          <a
            href="https://x.com/drinkberryfuse"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-medium underline"
          >
            X
          </a>
          <a
            href="https://www.instagram.com/drinkberryfuse/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-medium underline"
          >
            Instagram
          </a>
        </nav>
        <p className="text-[14px] leading-5">© {year} Berry Fuse</p>
      </div>
    </footer>
  );
}
