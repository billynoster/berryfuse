import { handleInquiry } from "@/lib/retail/inquiries";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function POST(request: Request) {
  return handleInquiry(request, await getRetailDeps());
}
