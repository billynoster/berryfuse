import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { SignOutButton } from "@/components/retailers/action-button";
import { AuthFrame } from "@/components/retailers/auth-frame";
import { AcceptInvitation, ContinueInvitation } from "@/components/retailers/invitation-actions";
import { ACCEPT_MESSAGES, lookupInvitation, maskEmail } from "@/lib/retail/auth";
import { INVITE_COOKIE } from "@/lib/retail/cookies";
import { currentViewer } from "@/lib/retail/server-deps";
import { isTokenShape } from "@/lib/retail/tokens";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({ title: "Your partner invitation" });

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Read-only: viewing an invitation never redeems it. Accepting is a POST from a signed-in invitee. */
export default async function AcceptPage({ searchParams }: { searchParams: SearchParams }) {
  const { deps, open, viewer } = await currentViewer();
  if (!open) notFound();
  const params = await searchParams;
  const fromUrl = Array.isArray(params.token) ? params.token[0] : params.token;
  const jar = await cookies();
  const token = isTokenShape(fromUrl) ? fromUrl : (jar.get(INVITE_COOKIE)?.value ?? null);
  const lookup = await lookupInvitation(deps, token);

  if (lookup.state === "accepted" && viewer && viewer.memberships.length > 0) {
    return (
      <AuthFrame title="You're already in.">
        <p className="mt-6">This invitation has been used. Your partner portal is ready.</p>
        <Link href="/retailers/dashboard" className="btn-ink mt-8">
          Open portal
        </Link>
      </AuthFrame>
    );
  }

  if (lookup.state !== "pending" || !token) {
    const message = lookup.state === "pending" ? ACCEPT_MESSAGES.invalid : ACCEPT_MESSAGES[lookup.state];
    return (
      <AuthFrame title="This invitation can't be used.">
        <p className="mt-6">{message}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/retailers/sign-in" className="btn-ink">
            Sign in
          </Link>
          <Link href="/retailers" className="inline-flex min-h-11 items-center font-bold underline">
            Retail partnerships
          </Link>
        </div>
      </AuthFrame>
    );
  }

  if (!lookup.businessActive) {
    return (
      <AuthFrame title="This invitation can't be used.">
        <p className="mt-6">{ACCEPT_MESSAGES["business-inactive"]}</p>
      </AuthFrame>
    );
  }

  const title = `Welcome, ${lookup.invitation.firstName}.`;
  const intro = (
    <p className="mt-6">
      You&apos;re invited to the Berry Fuse partner portal for <strong>{lookup.businessName}</strong>. It&apos;s where
      you&apos;ll share flavor preferences, request samples when they&apos;re available, and get updates as our launch
      takes shape.
    </p>
  );

  if (!viewer) {
    return (
      <AuthFrame title={title}>
        {intro}
        <p className="mt-4">
          To keep the account secure, we&apos;ll email a one-time sign-in link to the invited address,{" "}
          <strong>{maskEmail(lookup.invitation.emailNormalized)}</strong>. The invitation expires in 72 hours.
        </p>
        <ContinueInvitation token={token} />
      </AuthFrame>
    );
  }

  if (viewer.email !== lookup.invitation.emailNormalized) {
    return (
      <AuthFrame title="Different email signed in.">
        <p className="mt-6">{ACCEPT_MESSAGES.mismatch}</p>
        <div className="mt-8">
          <SignOutButton className="btn-ink" />
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={title}>
      {intro}
      <AcceptInvitation token={token} />
    </AuthFrame>
  );
}
