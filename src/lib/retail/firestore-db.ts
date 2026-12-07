import { getFirestore, Timestamp, type Firestore, type Query, type Transaction } from "firebase-admin/firestore";
import { firebaseApp } from "@/lib/firestore-launch-signups";
import {
  isAlreadyExists,
  stripUndefined,
  type Doc,
  type QuerySpec,
  type RetailDb,
  type RetailTx,
} from "@/lib/retail/db";

function fromFirestore<T>(value: unknown): T {
  if (value instanceof Timestamp) return value.toDate() as T;
  if (Array.isArray(value)) return value.map((item) => fromFirestore(item)) as T;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = fromFirestore(item);
    return out as T;
  }
  return value as T;
}

function buildQuery(db: Firestore, collection: string, spec: QuerySpec = {}): Query {
  let query: Query = db.collection(collection);
  for (const [field, op, value] of spec.where ?? []) query = query.where(field, op, value);
  if (spec.orderBy) query = query.orderBy(spec.orderBy.field, spec.orderBy.direction ?? "asc");
  if (spec.limit !== undefined) query = query.limit(spec.limit);
  return query;
}

/** Admin SDK adapter. Credentials are Application Default Credentials; no key in the repo. */
export function firestoreRetailDb(database?: Firestore): RetailDb {
  const db = () => database ?? getFirestore(firebaseApp());
  return {
    async get<T>(collection: string, id: string) {
      const snap = await db().collection(collection).doc(id).get();
      return snap.exists ? fromFirestore<T>(snap.data()) : null;
    },
    async query<T>(collection: string, spec?: QuerySpec) {
      const snap = await buildQuery(db(), collection, spec).get();
      return snap.docs.map((doc) => ({ id: doc.id, data: fromFirestore<T>(doc.data()) })) as Doc<T>[];
    },
    async create(collection, id, data) {
      try {
        await db().collection(collection).doc(id).create(stripUndefined(data));
        return "created";
      } catch (error) {
        if (isAlreadyExists(error)) return "exists";
        throw error;
      }
    },
    async set(collection, id, data) {
      await db().collection(collection).doc(id).set(stripUndefined(data));
    },
    async update(collection, id, data) {
      await db()
        .collection(collection)
        .doc(id)
        .update(stripUndefined(data) as Record<string, unknown>);
    },
    async delete(collection, id) {
      await db().collection(collection).doc(id).delete();
    },
    runTransaction(fn) {
      const firestore = db();
      return firestore.runTransaction(async (transaction: Transaction) => {
        const tx: RetailTx = {
          async get<T>(collection: string, id: string) {
            const snap = await transaction.get(firestore.collection(collection).doc(id));
            return snap.exists ? fromFirestore<T>(snap.data()) : null;
          },
          async query<T>(collection: string, spec: QuerySpec) {
            const snap = await transaction.get(buildQuery(firestore, collection, spec));
            return snap.docs.map((doc) => ({ id: doc.id, data: fromFirestore<T>(doc.data()) })) as Doc<T>[];
          },
          create(collection, id, data) {
            transaction.create(firestore.collection(collection).doc(id), stripUndefined(data));
          },
          set(collection, id, data) {
            transaction.set(firestore.collection(collection).doc(id), stripUndefined(data));
          },
          update(collection, id, data) {
            transaction.update(
              firestore.collection(collection).doc(id),
              stripUndefined(data) as Record<string, unknown>,
            );
          },
          delete(collection, id) {
            transaction.delete(firestore.collection(collection).doc(id));
          },
        };
        return fn(tx);
      });
    },
  };
}
