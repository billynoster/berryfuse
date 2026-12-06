import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.privacy);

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
          Build your six keeps a flavor selection in this browser under the key berry-fuse-picks-v1. When you submit
          your picks, Berry Fuse stores the flavors you chose. An email address is stored only if you ask to join the
          waitlist. Submitting picks does not place an order, reserve a product, or send a message.
        </p>
      </div>
    </div>
  );
}
