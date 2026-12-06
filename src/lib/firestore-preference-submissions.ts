import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";
import { firebaseApp } from "@/lib/firestore-launch-signups";
import { isAlreadyExistsError } from "@/lib/launch-signup";
import {
  PREFERENCE_SUBMISSIONS_COLLECTION,
  preferenceFields,
  type PreferenceStore,
  type PreferenceWrite,
} from "@/lib/preference-submission";

/**
 * Cloud Run writes preferenceSubmissions with the Admin SDK.
 * The document id is the idempotency key, so a double submit stays one record.
 */
export function firestorePreferenceStore(db?: Firestore): PreferenceStore {
  return {
    async createIfAbsent(id, fields) {
      const database = db ?? getFirestore(firebaseApp());
      const ref = database.collection(PREFERENCE_SUBMISSIONS_COLLECTION).doc(id);
      try {
        await ref.create(preferenceFields(fields, FieldValue.serverTimestamp()));
        return "created";
      } catch (error) {
        if (isAlreadyExistsError(error)) return "exists";
        throw error;
      }
    },
  };
}

export type { PreferenceWrite };
