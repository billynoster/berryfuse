import { handleRunJobs } from "@/lib/retail/admin";
import { getRetailDeps } from "@/lib/retail/server-deps";

/** Cloud Scheduler target. Requires Authorization: Bearer $RETAIL_JOBS_SECRET. */
export async function POST(request: Request) {
  return handleRunJobs(request, await getRetailDeps());
}
