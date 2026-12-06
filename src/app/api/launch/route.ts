import { firestoreLaunchSignupStore } from "@/lib/firestore-launch-signups";
import { handleLaunchSignup } from "@/lib/launch-signup";

export async function POST(request: Request) {
  return handleLaunchSignup(request, firestoreLaunchSignupStore());
}
