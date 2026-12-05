import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BagView } from "@/components/bag-view";
import { commerceEnabled } from "@/config/features";

export const metadata: Metadata = {
  title: "Your bag",
  description: "Berry Fuse bag. Ordering is closed.",
};

export default function BagPage() {
  if (!commerceEnabled) notFound();
  return (
    <div className="mx-auto w-full max-w-[1280px] px-6 py-12">
      <h1>Your bag</h1>
      <BagView variant="page" />
    </div>
  );
}
