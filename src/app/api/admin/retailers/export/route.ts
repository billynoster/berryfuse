import { handleExport } from "@/lib/retail/queries";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function GET(request: Request) {
  return handleExport(request, await getRetailDeps());
}
