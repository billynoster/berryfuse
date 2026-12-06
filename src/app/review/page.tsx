import { notFound } from "next/navigation";
import { BagView } from "@/components/bag-view";
import { commerceEnabled } from "@/config/features";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({
  title: "Order review",
  description: "Berry Fuse order review. Ordering is closed.",
});

export default function ReviewPage() {
  if (!commerceEnabled) notFound();
  return (
    <div className="mx-auto w-full max-w-[1280px] px-6 py-12">
      <h1>Order review</h1>
      <BagView variant="review" />
    </div>
  );
}
