import { HonestForm } from "@/components/honest-form";
import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.contact);

export default function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6">
      <h1>Contact</h1>
      <p className="mt-6 max-w-xl">Send a note when you want to reach Berry Fuse. Collection is not open.</p>
      <HonestForm intent="contact" />
    </div>
  );
}
