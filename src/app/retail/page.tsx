import type { Metadata } from "next";
import { HonestForm } from "@/components/honest-form";

export const metadata: Metadata = {
  title: "Retail inquiries",
  description: "Retail inquiries for Berry Fuse. Messages are not being collected yet.",
};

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
