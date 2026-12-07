import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/retailers/action-button";
import { AuthFrame } from "@/components/retailers/auth-frame";
import { SignInForm } from "@/components/retailers/sign-in-form";
import { safeNext } from "@/lib/retail/http";
import { currentViewer } from "@/lib/retail/server-deps";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({ title: "Retailer sign in" });

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { open, viewer } = await currentViewer();
  const nextParam = first(params.next);
  const next = nextParam ? safeNext(nextParam) : null;

  if (!open) {
    return (
      <AuthFrame title="Partner sign-in is coming soon.">
        <p className="mt-6">
          The Berry Fuse partner portal isn&apos;t open yet. Interested in carrying Berry Fuse? Tell us about your
          business and we&apos;ll be in touch.
        </p>
        <Link href="/retailers#inquiry" className="btn-ink mt-8">
          Become a retail partner
        </Link>
      </AuthFrame>
    );
  }

  if (viewer && first(params["no-access"]) !== "1") {
    if (viewer.memberships.length > 0) redirect(next ?? "/retailers/dashboard");
    if (viewer.isAdmin) redirect(next ?? "/admin/retailers");
  }

  if (viewer && viewer.memberships.length === 0 && !viewer.isAdmin) {
    return (
      <AuthFrame title="No partner access yet.">
        <p className="mt-6">
          You&apos;re signed in as <strong>{viewer.email}</strong>, but this address isn&apos;t connected to a retail
          partner account. If you were invited, open the invitation email and use that link. Otherwise, sign out and try
          the address we invited.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <SignOutButton className="btn-ink" />
          <Link href="/retailers#inquiry" className="inline-flex min-h-11 items-center font-bold underline">
            Become a retail partner
          </Link>
        </div>
      </AuthFrame>
    );
  }

  const notice =
    first(params["signed-out"]) === "1"
      ? "You're signed out."
      : first(params.expired) === "1"
        ? "Your session ended. Sign in again to continue."
        : null;

  return (
    <AuthFrame title="Welcome back.">
      {notice ? (
        <p role="status" className="bf-notice mt-6 font-medium">
          {notice}
        </p>
      ) : null}
      <p className="mt-6">
        Enter the email address we invited and we&apos;ll send you a one-time sign-in link. No password needed.
      </p>
      <SignInForm next={next} />
      <p className="mt-10 text-[16px] leading-[22px]">
        Not a partner yet? <Link href="/retailers#inquiry">Tell us about your business</Link>.
      </p>
    </AuthFrame>
  );
}
