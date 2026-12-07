import { handleInvitationContinue } from "@/lib/retail/auth";
import { getRetailDeps } from "@/lib/retail/server-deps";

export async function POST(request: Request) {
  return handleInvitationContinue(request, await getRetailDeps());
}
