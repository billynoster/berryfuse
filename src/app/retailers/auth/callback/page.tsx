import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AuthFrame } from "@/components/retailers/auth-frame";
import { CallbackForm } from "@/components/retailers/callback-form";
import { SIGNIN_EMAIL_COOKIE } from "@/lib/retail/cookies";
import { safeNext } from "@/lib/retail/http";
import { currentViewer } from "@/lib/retail/server-deps";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({ title: "Finish signing in" });

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Read-only: rendering this page never consumes the sign-in code. */
export default async function AuthCallbackPage({ searchParams }: { searchParams: SearchParams }) {
  const { open } = await currentViewer();
  if (!open) notFound();
  const params = await searchParams;
  const code = first(params.code);
  const nextParam = first(params.next);
  const next = nextParam ? safeNext(nextParam) : null;
  const jar = await cookies();
  const prefill = jar.get(SIGNIN_EMAIL_COOKIE)?.value ?? null;

  if (!code || !/^[A-Za-z0-9_-]{8,512}$/.test(code)) {
    return (
      <AuthFrame title="This link isn't complete.">
        <p className="mt-6">The sign-in link looks cut off. Open it straight from the email, or request a new one.</p>
        <Link href="/retailers/sign-in" className="btn-ink mt-8">
          Request a new link
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Finish signing in.">
      <p className="mt-6">
        Confirm your email to open the Berry Fuse partner portal. The link works once and expires 30 minutes after it
        was sent.
      </p>
      <CallbackForm code={code} next={next} prefillEmail={prefill} />
    </AuthFrame>
  );
}
