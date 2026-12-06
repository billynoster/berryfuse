import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import { firestorePreferenceStore } from "@/lib/firestore-preference-submissions";
import { PREFERENCE_SUBMISSIONS_COLLECTION, type PreferenceWrite } from "@/lib/preference-submission";

const submission: PreferenceWrite = {
  submissionId: "11111111-1111-4111-8111-111111111111",
  flavorQuantities: { "blackberry-lime": 1 },
  selectionOrder: ["blackberry-lime"],
  totalCans: 1,
  distinctFlavors: 1,
  firstSelectedFlavor: "blackberry-lime",
  isFullPack: false,
  usedOneOfEach: false,
  selectionMethod: "manual",
  waitlistOptIn: false,
  referralSource: null,
  utmCampaign: null,
  lineupVersion: "1",
  idempotencyKey: "11111111-1111-4111-8111-111111111111",
};

describe("firestore preference store", () => {
  it("creates one document and treats a repeat key as the same submission", async () => {
    const create = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce({ code: 6 });
    const ids: string[] = [];
    const db = {
      collection(name: string) {
        expect(name).toBe(PREFERENCE_SUBMISSIONS_COLLECTION);
        return {
          doc(id: string) {
            ids.push(id);
            return { create };
          },
        };
      },
    } as unknown as Firestore;

    const store = firestorePreferenceStore(db);
    await expect(store.createIfAbsent(submission.idempotencyKey, submission)).resolves.toBe("created");
    await expect(store.createIfAbsent(submission.idempotencyKey, submission)).resolves.toBe("exists");

    expect(ids).toEqual([submission.idempotencyKey, submission.idempotencyKey]);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0]).toMatchObject({
      submissionId: submission.idempotencyKey,
      totalCans: 1,
      createdAt: FieldValue.serverTimestamp(),
    });
    expect(create.mock.calls[0][0]).not.toHaveProperty("subscriberEmail");
  });
});
