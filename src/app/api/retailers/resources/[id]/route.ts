import { handleResourceDownload } from "@/lib/retail/queries";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleResourceDownload(request, await getRetailDeps(), id);
}
