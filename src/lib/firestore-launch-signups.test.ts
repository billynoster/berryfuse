import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import { firestoreLaunchSignupStore } from "@/lib/firestore-launch-signups";
import { LAUNCH_SIGNUPS_COLLECTION } from "@/lib/launch-signup";

describe("firestore launch signup store", () => {
  it("creates one document and treats a repeat create as the same signup", async () => {
    const create = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce({ code: 6 });
    const ids: string[] = [];
    const db = {
      collection(name: string) {
        expect(name).toBe(LAUNCH_SIGNUPS_COLLECTION);
        return {
          doc(id: string) {
            ids.push(id);
            return { create };
          },
        };
      },
    } as unknown as Firestore;

    const store = firestoreLaunchSignupStore(db);
    await expect(store.createIfAbsent("ada@example.com")).resolves.toBe("created");
    await expect(store.createIfAbsent("ada@example.com")).resolves.toBe("exists");

    expect(ids).toEqual(["ada@example.com", "ada@example.com"]);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0]).toEqual({
      email: "ada@example.com",
      createdAt: FieldValue.serverTimestamp(),
      source: "site-form",
    });
  });

  it("leaves other write failures untouched", async () => {
    const create = vi.fn().mockRejectedValueOnce(Object.assign(new Error("denied"), { code: 7 }));
    const db = {
      collection() {
        return { doc: () => ({ create }) };
      },
    } as unknown as Firestore;
    await expect(firestoreLaunchSignupStore(db).createIfAbsent("ada@example.com")).rejects.toThrow("denied");
  });
});
