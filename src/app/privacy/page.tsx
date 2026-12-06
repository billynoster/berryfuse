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
          Notify me at launch stores the email address you submit. Your address is stored for launch updates. Each note
          will include a way to unsubscribe. Submitting the form does not send a message.
        </p>
        <p>The contact form and the retail form do not store what you enter.</p>
        <p>
          Build your six can save a flavor selection in this browser under the key berry-fuse-picks-v1. That selection
          is not sent to Berry Fuse. Clearing the selection removes it from this browser.
        </p>
      </div>
    </div>
  );
}
