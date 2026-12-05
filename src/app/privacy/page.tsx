import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What this Berry Fuse site stores, and what it does not.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6">
      <h1>Privacy</h1>
      <div className="mt-6 grid max-w-xl gap-4">
        <p>This site does not take payment and does not ask you to create an account.</p>
        <p>
          The launch list, contact form, and retail form are not connected to a collection service. Submitting them
          does not save your email address or message.
        </p>
        <p>
          Build your six can save a flavor selection in this browser under the key berry-fuse-picks-v1. That selection
          is not sent to Berry Fuse. Clearing the selection removes it from this browser.
        </p>
        <p>When a launch list opens, messages will include a way to unsubscribe. That list is not open.</p>
      </div>
    </div>
  );
}
