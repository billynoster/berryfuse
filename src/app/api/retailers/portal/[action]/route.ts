import { handlePortalAction } from "@/lib/retail/portal";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handlePortalAction(request, await getRetailDeps(), action);
}
