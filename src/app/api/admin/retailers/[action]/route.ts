import { handleAdminAction } from "@/lib/retail/admin";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleAdminAction(request, await getRetailDeps(), action);
}
