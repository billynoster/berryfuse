/**
 * Minimal document store used by the retail features.
 * Production uses Firestore through the Admin SDK (`firestore-db.ts`).
 * Tests use the in-memory adapter below, which serializes transactions.
 * Transactions must do every read before any write, as Firestore requires.
 */

export type WhereOp = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "array-contains";
export type Where = [field: string, op: WhereOp, value: unknown];
export type QuerySpec = {
  where?: Where[];
  orderBy?: { field: string; direction?: "asc" | "desc" };
  limit?: number;
};
export type Doc<T> = { id: string; data: T };

export interface RetailTx {
  get<T>(collection: string, id: string): Promise<T | null>;
  query<T>(collection: string, spec: QuerySpec): Promise<Doc<T>[]>;
  /** Fails the whole transaction with AlreadyExistsError if the document exists. */
  create(collection: string, id: string, data: object): void;
  set(collection: string, id: string, data: object): void;
  update(collection: string, id: string, data: object): void;
  delete(collection: string, id: string): void;
}

export interface RetailDb {
  get<T>(collection: string, id: string): Promise<T | null>;
  query<T>(collection: string, spec?: QuerySpec): Promise<Doc<T>[]>;
  create(collection: string, id: string, data: object): Promise<"created" | "exists">;
  set(collection: string, id: string, data: object): Promise<void>;
  update(collection: string, id: string, data: object): Promise<void>;
  delete(collection: string, id: string): Promise<void>;
  runTransaction<R>(fn: (tx: RetailTx) => Promise<R>): Promise<R>;
}

export class AlreadyExistsError extends Error {
  readonly code = "already-exists";
  constructor(path: string) {
    super(`Document already exists: ${path}`);
  }
}

export class NotFoundError extends Error {
  readonly code = "not-found";
  constructor(path: string) {
    super(`Document not found: ${path}`);
  }
}

function readField(data: unknown, field: string): unknown {
  let value: unknown = data;
  for (const part of field.split(".")) {
    if (value === null || typeof value !== "object") return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return value;
}

function comparable(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function matches(data: unknown, [field, op, expected]: Where): boolean {
  const actual = comparable(readField(data, field));
  const target = comparable(expected);
  switch (op) {
    case "==":
      return actual === target;
    case "!=":
      return actual !== target && actual !== undefined;
    case "<":
      return (actual as number) < (target as number);
    case "<=":
      return (actual as number) <= (target as number);
    case ">":
      return (actual as number) > (target as number);
    case ">=":
      return (actual as number) >= (target as number);
    case "in":
      return Array.isArray(expected) && expected.map(comparable).includes(actual);
    case "array-contains":
      return Array.isArray(readField(data, field)) && (readField(data, field) as unknown[]).includes(expected);
  }
}

export function applyQuery<T>(docs: Doc<T>[], spec: QuerySpec = {}): Doc<T>[] {
  let result = docs.filter((doc) => (spec.where ?? []).every((clause) => matches(doc.data, clause)));
  if (spec.orderBy) {
    const { field, direction = "asc" } = spec.orderBy;
    const sign = direction === "asc" ? 1 : -1;
    result = [...result].sort((a, b) => {
      const left = comparable(readField(a.data, field)) as number | string;
      const right = comparable(readField(b.data, field)) as number | string;
      if (left === right) return 0;
      if (left === undefined || left === null) return 1;
      if (right === undefined || right === null) return -1;
      return left < right ? -sign : sign;
    });
  }
  if (spec.limit !== undefined) result = result.slice(0, spec.limit);
  return result;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function stripUndefined<T>(data: T): T {
  if (Array.isArray(data)) return data.map((item) => stripUndefined(item)) as T;
  if (data === null || typeof data !== "object" || data instanceof Date) return data;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) out[key] = stripUndefined(value);
  }
  return out as T;
}

type Write =
  | { kind: "create" | "set"; collection: string; id: string; data: object }
  | { kind: "update"; collection: string; id: string; data: object }
  | { kind: "delete"; collection: string; id: string };

/** In-memory store for tests and local fixtures. Never used when Firestore is configured. */
export class MemoryDb implements RetailDb {
  private readonly collections = new Map<string, Map<string, object>>();
  private queue: Promise<unknown> = Promise.resolve();
  /** Test hook: throw from the next N writes to simulate an outage. */
  failNextWrites = 0;

  private col(name: string): Map<string, object> {
    let map = this.collections.get(name);
    if (!map) {
      map = new Map();
      this.collections.set(name, map);
    }
    return map;
  }

  private checkFailure() {
    if (this.failNextWrites > 0) {
      this.failNextWrites -= 1;
      throw Object.assign(new Error("Simulated write failure"), { code: "unavailable" });
    }
  }

  all<T>(collection: string): Doc<T>[] {
    return [...this.col(collection).entries()].map(([id, data]) => ({ id, data: clone(data) as T }));
  }

  async get<T>(collection: string, id: string): Promise<T | null> {
    const data = this.col(collection).get(id);
    return data ? (clone(data) as T) : null;
  }

  async query<T>(collection: string, spec?: QuerySpec): Promise<Doc<T>[]> {
    return applyQuery(this.all<T>(collection), spec);
  }

  async create(collection: string, id: string, data: object): Promise<"created" | "exists"> {
    this.checkFailure();
    const map = this.col(collection);
    if (map.has(id)) return "exists";
    map.set(id, stripUndefined(clone(data)));
    return "created";
  }

  async set(collection: string, id: string, data: object): Promise<void> {
    this.checkFailure();
    this.col(collection).set(id, stripUndefined(clone(data)));
  }

  async update(collection: string, id: string, data: object): Promise<void> {
    this.checkFailure();
    const map = this.col(collection);
    const existing = map.get(id);
    if (!existing) throw new NotFoundError(`${collection}/${id}`);
    map.set(id, stripUndefined({ ...existing, ...clone(data) }));
  }

  async delete(collection: string, id: string): Promise<void> {
    this.checkFailure();
    this.col(collection).delete(id);
  }

  runTransaction<R>(fn: (tx: RetailTx) => Promise<R>): Promise<R> {
    const run = async () => {
      const writes: Write[] = [];
      const tx: RetailTx = {
        get: (collection, id) => this.get(collection, id),
        query: (collection, spec) => this.query(collection, spec),
        create: (collection, id, data) => writes.push({ kind: "create", collection, id, data: clone(data) }),
        set: (collection, id, data) => writes.push({ kind: "set", collection, id, data: clone(data) }),
        update: (collection, id, data) => writes.push({ kind: "update", collection, id, data: clone(data) }),
        delete: (collection, id) => writes.push({ kind: "delete", collection, id }),
      };
      const result = await fn(tx);
      if (writes.length > 0) this.checkFailure();
      for (const write of writes) {
        const map = this.col(write.collection);
        if (write.kind === "create" && map.has(write.id))
          throw new AlreadyExistsError(`${write.collection}/${write.id}`);
        if (write.kind === "update" && !map.has(write.id)) throw new NotFoundError(`${write.collection}/${write.id}`);
      }
      for (const write of writes) {
        const map = this.col(write.collection);
        if (write.kind === "delete") map.delete(write.id);
        else if (write.kind === "update") map.set(write.id, stripUndefined({ ...map.get(write.id), ...write.data }));
        else map.set(write.id, stripUndefined(write.data));
      }
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }
}

export function isAlreadyExists(error: unknown): boolean {
  if (error instanceof AlreadyExistsError) return true;
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  const code = (error as { code: unknown }).code;
  return code === 6 || code === "6" || code === "already-exists" || code === "ALREADY_EXISTS";
}
