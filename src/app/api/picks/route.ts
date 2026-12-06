import { firestorePreferenceStore } from "@/lib/firestore-preference-submissions";
import { handlePreferenceSubmission } from "@/lib/preference-submission";

export async function POST(request: Request) {
  return handlePreferenceSubmission(request, firestorePreferenceStore());
}
