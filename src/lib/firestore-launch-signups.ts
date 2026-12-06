import { applicationDefault, getApps, initializeApp, type App } from "firebase-admin/app";
import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";
import {
  isAlreadyExistsError,
  LAUNCH_SIGNUPS_COLLECTION,
  launchSignupFields,
  type LaunchSignupStore,
} from "@/lib/launch-signup";

/** Cloud Run sets GOOGLE_CLOUD_PROJECT. Local runs use the same project when ADC is present. */
export const FIRESTORE_PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || "berryfuse";

/**
 * Default Firestore database. The database itself must live in us-central1.
 * Credentials are Application Default Credentials (the Cloud Run runtime service account).
 * Do not pass a private key here, and do not commit one.
 */
export function firestoreLaunchSignupStore(db?: Firestore): LaunchSignupStore {
  return {
    async createIfAbsent(email) {
      const database = db ?? defaultFirestore();
      const ref = database.collection(LAUNCH_SIGNUPS_COLLECTION).doc(email);
      try {
        await ref.create(launchSignupFields(email, FieldValue.serverTimestamp()));
        return "created";
      } catch (error) {
        if (isAlreadyExistsError(error)) return "exists";
        throw error;
      }
    },
  };
}

function defaultFirestore(): Firestore {
  return getFirestore(firebaseApp());
}

export function firebaseApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  return initializeApp({
    credential: applicationDefault(),
    projectId: FIRESTORE_PROJECT_ID,
  });
}
