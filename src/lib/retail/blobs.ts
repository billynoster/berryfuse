export type StoredBlob = { bytes: Uint8Array; contentType: string };

/** Private object storage for partner resources. Objects are never public; downloads go through an authorized route. */
export interface BlobStore {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<StoredBlob | null>;
  delete(key: string): Promise<void>;
}

export class MemoryBlobStore implements BlobStore {
  readonly objects = new Map<string, StoredBlob>();
  async put(key: string, bytes: Uint8Array, contentType: string) {
    this.objects.set(key, { bytes: new Uint8Array(bytes), contentType });
  }
  async get(key: string) {
    return this.objects.get(key) ?? null;
  }
  async delete(key: string) {
    this.objects.delete(key);
  }
}

export async function cloudStorageBlobStore(bucketName: string): Promise<BlobStore> {
  const { getStorage } = await import("firebase-admin/storage");
  const { firebaseApp } = await import("@/lib/firestore-launch-signups");
  const bucket = getStorage(firebaseApp()).bucket(bucketName);
  return {
    async put(key, bytes, contentType) {
      await bucket.file(key).save(Buffer.from(bytes), { contentType, resumable: false, private: true });
    },
    async get(key) {
      const file = bucket.file(key);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [[contents], [metadata]] = await Promise.all([file.download(), file.getMetadata()]);
      return {
        bytes: new Uint8Array(contents),
        contentType: String(metadata.contentType ?? "application/octet-stream"),
      };
    },
    async delete(key) {
      await bucket.file(key).delete({ ignoreNotFound: true });
    },
  };
}

export const MAX_RESOURCE_BYTES = 15 * 1024 * 1024;

const ALLOWED = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

export type AllowedType = keyof typeof ALLOWED;

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

/** Identifies the file from its bytes. The declared type and extension are not trusted. */
export function sniffContentType(bytes: Uint8Array): AllowedType | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "image/webp";
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

const PDF_ACTIVE = /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA|SubmitForm|ImportData)\b/;

export type FileCheck =
  | { ok: true; contentType: AllowedType; extension: string }
  | { ok: false; reason: "empty" | "too-large" | "unsupported-type" | "active-content" };

export function checkResourceFile(bytes: Uint8Array): FileCheck {
  if (bytes.byteLength === 0) return { ok: false, reason: "empty" };
  if (bytes.byteLength > MAX_RESOURCE_BYTES) return { ok: false, reason: "too-large" };
  const contentType = sniffContentType(bytes);
  if (!contentType) return { ok: false, reason: "unsupported-type" };
  if (contentType === "application/pdf") {
    const text = Buffer.from(bytes).toString("latin1");
    if (PDF_ACTIVE.test(text)) return { ok: false, reason: "active-content" };
  }
  return { ok: true, contentType, extension: ALLOWED[contentType] };
}

export const FILE_CHECK_MESSAGES: Record<Exclude<FileCheck, { ok: true }>["reason"], string> = {
  empty: "Choose a file to upload.",
  "too-large": "Files must be 15 MB or smaller.",
  "unsupported-type": "Upload a PNG, JPEG, WebP or PDF file.",
  "active-content": "This PDF contains scripts, embedded files or forms. Export a flat PDF and try again.",
};

export function safeFileName(name: string, extension: string): string {
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9 _-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return `${base || "berry-fuse-resource"}.${extension}`;
}
