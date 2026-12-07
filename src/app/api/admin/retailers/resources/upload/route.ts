import { handleResourceUpload } from "@/lib/retail/admin";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function POST(request: Request) {
  return handleResourceUpload(request, await getRetailDeps());
}
