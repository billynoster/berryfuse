import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.privacy);

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6">
      <h1>Privacy</h1>
      <div className="mt-6 grid max-w-xl gap-4">
        <p>This site does not take payment. Shoppers do not need an account.</p>
        <p>
          Notify me at launch stores the email address you submit. Your address is stored for launch updates. Each note
          will include a way to unsubscribe. Submitting the form does not send a message.
        </p>
        <p>The contact form does not store what you enter.</p>
        <p>
          Build your six keeps a flavor selection in this browser under the key berry-fuse-picks-v1. When you submit
          your picks, Berry Fuse stores the flavors you chose. An email address is stored only if you ask to join the
          waitlist. Submitting picks does not place an order, reserve a product, or send a message.
        </p>

        <h2 className="mt-6 text-[clamp(28px,3vw,40px)]">Retail inquiries and partners</h2>
        <p>
          The retail inquiry form on the For retailers page stores what you enter: your business and contact details,
          location, the flavors you picked and any optional answers. Berry Fuse uses it to follow up about this inquiry
          and to plan where and what to launch. We also send you a receipt email and let our team know a new inquiry
          arrived. Submitting does not place an order or reserve inventory.
        </p>
        <p>
          Launch updates are separate. You are added to the launch list only if you check the box asking for news and
          launch updates. We record when you agreed and the wording you saw.
        </p>
        <p>
          Businesses we invite can sign in to a partner portal with a one-time email link. We store the signed-in email
          address, the business details, locations, sample requests and questions you add there. Signing in sets
          cookies that keep you signed in for up to five days and remember which business you are viewing. Sign-in uses
          Google Firebase Authentication; data is stored in Google Cloud in the United States.
        </p>
        <p>
          To prevent abuse we keep short-lived, hashed counters of request addresses. To ask us to update or delete
          your retail information, reply to any email from Berry Fuse.
        </p>
      </div>
    </div>
  );
}
