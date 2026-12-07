import type { BlobStore } from "@/lib/retail/blobs";
import type { RetailConfig } from "@/lib/retail/config";
import type { RetailDb } from "@/lib/retail/db";
import type { IdentityProvider } from "@/lib/retail/identity";
import type { EmailTransport } from "@/lib/retail/mailer";

export type RetailDeps = {
  config: RetailConfig;
  db: RetailDb;
  /** Null until the identity provider is configured. Private features stay closed. */
  identity: IdentityProvider | null;
  /** Null until a real or emulator-only transport is configured. Jobs record the failure. */
  mailer: EmailTransport | null;
  /** Null until a resources bucket is configured. Uploads stay closed. */
  blobs: BlobStore | null;
  now: () => Date;
};
