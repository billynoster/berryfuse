import { HonestForm } from "@/components/honest-form";
import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.retail);

export default function RetailPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6">
      <h1>Retail inquiries</h1>
      <p className="mt-6 max-w-xl">
        For stores that want to know about Berry Fuse. Inquiries are not being collected yet.
      </p>
      <HonestForm intent="retail" />
    </div>
  );
}
