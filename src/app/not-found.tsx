import Link from "next/link";
import { NotFoundFrame } from "@/components/not-found-frame";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({
  title: "Page not found",
  description: "Try the flavors, the six picker, or the story.",
});

export default function NotFound() {
  return (
    <NotFoundFrame>
    <div className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6">
      <h1>That page is not here</h1>
      <p className="mt-6 max-w-xl">Try the flavors, the six picker, or the story.</p>
      <div className="mt-8 flex flex-col items-start gap-2">
        <Link href="/" className="inline-flex min-h-11 items-center font-bold underline">
          Home
        </Link>
        <Link href="/flavors" className="inline-flex min-h-11 items-center font-bold underline">
          Flavors
        </Link>
      </div>
    </div>
    </NotFoundFrame>
  );
}
