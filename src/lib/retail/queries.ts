import { productName } from "@/lib/catalog";
import {
  BUSINESS_TYPES,
  FLAVOR_IDS,
  ids,
  labelFor,
  LEAD_STAGES,
  LOCATION_COUNTS,
  OPENING_QUANTITIES,
  REFERRALS,
  SAMPLE_INTEREST,
  SAMPLE_STATUSES,
  US_STATES,
} from "@/lib/retail/constants";
import type { Doc } from "@/lib/retail/db";
import type { RetailDeps } from "@/lib/retail/deps";
import { json, notFound, readCookie } from "@/lib/retail/http";
import { BUSINESS_COOKIE, portalOpen, resolveAdmin, resolvePartner, SESSION_COOKIE } from "@/lib/retail/session";
import {
  COLLECTIONS,
  type RetailAnnouncement,
  type RetailBusiness,
  type RetailInquiry,
  type RetailInvitation,
  type RetailLocation,
  type RetailMembership,
  type RetailResource,
  type RetailSampleRequest,
  type RetailSupportRequest,
} from "@/lib/retail/types";

/** Admin lists load the newest records up to this cap, then filter on the server. */
export const ADMIN_SCAN_LIMIT = 2000;
export const PAGE_SIZE = 25;

export type InquiryFilters = {
  q: string;
  stage: string;
  state: string;
  type: string;
  flavor: string;
  samples: string;
  duplicates: string;
  from: string;
  to: string;
  sort: "newest" | "oldest" | "business" | "stage";
  page: number;
};

function pick(value: string | string[] | undefined, allowed?: readonly string[]): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 100);
  if (allowed && trimmed && !allowed.includes(trimmed)) return "";
  return trimmed;
}

function dateParam(value: string | string[] | undefined): string {
  const raw = pick(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
}

export function parseInquiryFilters(params: Record<string, string | string[] | undefined>): InquiryFilters {
  const sort = pick(params.sort, ["newest", "oldest", "business", "stage"]) as InquiryFilters["sort"];
  const page = Number.parseInt(pick(params.page), 10);
  return {
    q: pick(params.q),
    stage: pick(params.stage, ids(LEAD_STAGES)),
    state: pick(params.state, ids(US_STATES)),
    type: pick(params.type, ids(BUSINESS_TYPES)),
    flavor: pick(params.flavor, FLAVOR_IDS),
    samples: pick(params.samples, [...ids(SAMPLE_INTEREST), "unknown"]),
    duplicates: pick(params.duplicates, ["pending"]),
    from: dateParam(params.from),
    to: dateParam(params.to),
    sort: sort || "newest",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
}

function inRange(date: Date, from: string, to: string): boolean {
  if (from && date < new Date(`${from}T00:00:00-06:00`)) return false;
  if (to && date >= new Date(new Date(`${to}T00:00:00-06:00`).getTime() + 86_400_000)) return false;
  return true;
}

export function filterInquiries(docs: Doc<RetailInquiry>[], filters: InquiryFilters): Doc<RetailInquiry>[] {
  const q = filters.q.toLowerCase();
  const stageOrder = ids(LEAD_STAGES);
  const result = docs.filter(({ data }) => {
    if (filters.stage && data.stage !== filters.stage) return false;
    if (filters.state && data.state !== filters.state) return false;
    if (filters.type && data.businessType !== filters.type) return false;
    if (filters.flavor && !data.flavorIds.includes(filters.flavor)) return false;
    if (
      filters.samples === "unknown"
        ? data.sampleInterest !== null
        : filters.samples && data.sampleInterest !== filters.samples
    )
      return false;
    if (filters.duplicates === "pending" && data.duplicateReview !== "pending") return false;
    if (!inRange(data.createdAt, filters.from, filters.to)) return false;
    if (q) {
      const haystack = [data.businessName, data.firstName, data.lastName, data.emailNormalized, data.city, data.zip]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  return result.sort((a, b) => {
    switch (filters.sort) {
      case "oldest":
        return a.data.createdAt.getTime() - b.data.createdAt.getTime();
      case "business":
        return a.data.businessName.localeCompare(b.data.businessName);
      case "stage":
        return (
          stageOrder.indexOf(a.data.stage) - stageOrder.indexOf(b.data.stage) ||
          b.data.createdAt.getTime() - a.data.createdAt.getTime()
        );
      default:
        return b.data.createdAt.getTime() - a.data.createdAt.getTime();
    }
  });
}

export async function loadInquiries(deps: RetailDeps): Promise<Doc<RetailInquiry>[]> {
  return deps.db.query<RetailInquiry>(COLLECTIONS.inquiries, {
    orderBy: { field: "createdAt", direction: "desc" },
    limit: ADMIN_SCAN_LIMIT,
  });
}

/** Neutralizes spreadsheet formulas (CWE-1236) and quotes every cell. */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const CSV_COLUMNS: [string, (inquiry: Doc<RetailInquiry>) => unknown][] = [
  ["Inquiry ID", (doc) => doc.id],
  ["Submitted", (doc) => doc.data.createdAt],
  ["Stage", (doc) => labelFor(LEAD_STAGES, doc.data.stage)],
  ["Business", (doc) => doc.data.businessName],
  [
    "Business type",
    (doc) =>
      doc.data.businessType === "other"
        ? `Other: ${doc.data.businessTypeOther ?? ""}`
        : labelFor(BUSINESS_TYPES, doc.data.businessType),
  ],
  ["First name", (doc) => doc.data.firstName],
  ["Last name", (doc) => doc.data.lastName],
  ["Email", (doc) => doc.data.email],
  ["Phone", (doc) => doc.data.phone],
  ["Title", (doc) => doc.data.title],
  ["Website", (doc) => doc.data.website],
  ["Street", (doc) => doc.data.street],
  ["City", (doc) => doc.data.city],
  ["State", (doc) => doc.data.state],
  ["ZIP", (doc) => doc.data.zip],
  ["Locations", (doc) => labelFor(LOCATION_COUNTS, doc.data.locationCount)],
  ["Flavors", (doc) => doc.data.flavorIds.map((id) => productName(id)).join("; ")],
  ["Opening quantity (nonbinding)", (doc) => labelFor(OPENING_QUANTITIES, doc.data.openingQuantity)],
  ["Samples", (doc) => labelFor(SAMPLE_INTEREST, doc.data.sampleInterest)],
  ["Referral", (doc) => labelFor(REFERRALS, doc.data.referral)],
  ["Marketing consent", (doc) => (doc.data.marketingConsent.granted ? "Yes" : "No")],
  ["Last contacted", (doc) => doc.data.lastContactedAt],
  ["Next action", (doc) => doc.data.nextAction],
  ["Business ID", (doc) => doc.data.businessId],
  ["Possible duplicate", (doc) => (doc.data.duplicateReview === "pending" ? "Review" : "")],
  ["Notes", (doc) => doc.data.notes],
];

export function inquiriesCsv(docs: Doc<RetailInquiry>[]): string {
  const header = CSV_COLUMNS.map(([name]) => csvCell(name)).join(",");
  const rows = docs.map((doc) => CSV_COLUMNS.map(([, read]) => csvCell(read(doc))).join(","));
  return `\uFEFF${[header, ...rows].join("\r\n")}\r\n`;
}

export async function handleExport(request: Request, deps: RetailDeps): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  const admin = await resolveAdmin(deps, readCookie(request, SESSION_COOKIE));
  if (!admin) return notFound();
  const url = new URL(request.url);
  const filters = parseInquiryFilters(Object.fromEntries(url.searchParams.entries()));
  const docs = filterInquiries(await loadInquiries(deps), filters);
  const stamp = deps.now().toISOString().slice(0, 10);
  return new Response(inquiriesCsv(docs), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="berry-fuse-retail-inquiries-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}

export type BucketCount = { id: string; label: string; count: number };

export type RetailMetrics = {
  submissions: number;
  uniqueInquirers: number;
  repeatSubmissions: number;
  suspectedSpam: number;
  byStage: BucketCount[];
  qualifiedOrApproved: number;
  businesses: number;
  invitedBusinesses: number;
  activatedBusinesses: number;
  flavorInterest: { id: string; label: string; count: number }[];
  flavorDenominator: number;
  openingBuckets: BucketCount[];
  openingUnknown: number;
  sampleInterest: BucketCount[];
  sampleRequests: BucketCount[];
  byState: BucketCount[];
};

/**
 * Counts people and businesses, not cans. Each unique inquirer (latest inquiry per email,
 * or the linked business's current preferences) counts once per flavor. Opening ranges are
 * reported as bucket counts; nothing is summed or multiplied by location count.
 */
export async function computeMetrics(deps: RetailDeps, from = "", to = ""): Promise<RetailMetrics> {
  const [inquiries, businesses, invitations, memberships, samples] = await Promise.all([
    loadInquiries(deps),
    deps.db.query<RetailBusiness>(COLLECTIONS.businesses, { limit: ADMIN_SCAN_LIMIT }),
    deps.db.query<RetailInvitation>(COLLECTIONS.invitations, { limit: ADMIN_SCAN_LIMIT }),
    deps.db.query<RetailMembership>(COLLECTIONS.memberships, { limit: ADMIN_SCAN_LIMIT }),
    deps.db.query<RetailSampleRequest>(COLLECTIONS.samples, { limit: ADMIN_SCAN_LIMIT }),
  ]);
  const inWindow = inquiries.filter((doc) => inRange(doc.data.createdAt, from, to));
  const real = inWindow.filter((doc) => !doc.data.suspectedSpam);
  const latestByPerson = new Map<string, Doc<RetailInquiry>>();
  for (const doc of real) {
    const key = doc.data.businessId ?? doc.data.emailNormalized;
    const current = latestByPerson.get(key);
    if (!current || current.data.createdAt < doc.data.createdAt) latestByPerson.set(key, doc);
  }
  const businessMap = new Map(businesses.map((doc) => [doc.id, doc.data]));
  const units = [...latestByPerson.values()].map((doc) => {
    const business = doc.data.businessId ? businessMap.get(doc.data.businessId) : undefined;
    return {
      flavorIds: business ? business.flavorIds : doc.data.flavorIds,
      openingQuantity: business ? business.openingQuantity : doc.data.openingQuantity,
      sampleInterest: doc.data.sampleInterest,
      state: doc.data.state,
      stage: doc.data.stage,
    };
  });
  const count = <T>(items: T[], predicate: (item: T) => boolean) => items.filter(predicate).length;
  const invited = new Set(invitations.map((doc) => doc.data.businessId));
  const activated = new Set(
    memberships.filter((doc) => doc.data.status === "active").map((doc) => doc.data.businessId),
  );
  const states = new Map<string, number>();
  for (const unit of units) states.set(unit.state, (states.get(unit.state) ?? 0) + 1);

  return {
    submissions: inWindow.length,
    uniqueInquirers: latestByPerson.size,
    repeatSubmissions: real.length - latestByPerson.size,
    suspectedSpam: inWindow.length - real.length,
    byStage: LEAD_STAGES.map((stage) => ({
      id: stage.id,
      label: stage.label,
      count: count(units, (unit) => unit.stage === stage.id),
    })),
    qualifiedOrApproved: count(units, (unit) => unit.stage === "qualified" || unit.stage === "approved"),
    businesses: businesses.length,
    invitedBusinesses: [...invited].filter((id) => businessMap.has(id)).length,
    activatedBusinesses: [...activated].filter((id) => invited.has(id)).length,
    flavorInterest: FLAVOR_IDS.map((id) => ({
      id,
      label: productName(id),
      count: count(units, (unit) => unit.flavorIds.includes(id)),
    })),
    flavorDenominator: units.length,
    openingBuckets: OPENING_QUANTITIES.map((bucket) => ({
      id: bucket.id,
      label: bucket.label,
      count: count(units, (unit) => unit.openingQuantity === bucket.id),
    })),
    openingUnknown: count(units, (unit) => unit.openingQuantity === null),
    sampleInterest: [
      ...SAMPLE_INTEREST.map((item) => ({
        id: item.id,
        label: item.label,
        count: count(units, (unit) => unit.sampleInterest === item.id),
      })),
      { id: "unknown", label: "Not answered", count: count(units, (unit) => unit.sampleInterest === null) },
    ],
    sampleRequests: SAMPLE_STATUSES.map((status) => ({
      id: status.id,
      label: status.label,
      count: count(samples, (doc) => doc.data.status === status.id && inRange(doc.data.createdAt, from, to)),
    })),
    byState: [...states.entries()]
      .map(([id, value]) => ({ id, label: labelFor(US_STATES, id), count: value }))
      .sort((a, b) => b.count - a.count),
  };
}

export async function partnerLocations(deps: RetailDeps, businessId: string): Promise<Doc<RetailLocation>[]> {
  const docs = await deps.db.query<RetailLocation>(COLLECTIONS.locations, {
    where: [["businessId", "==", businessId]],
    limit: 100,
  });
  return docs.sort(
    (a, b) => Number(a.data.archived) - Number(b.data.archived) || a.data.name.localeCompare(b.data.name),
  );
}

export async function partnerSamples(deps: RetailDeps, businessId: string): Promise<Doc<RetailSampleRequest>[]> {
  const docs = await deps.db.query<RetailSampleRequest>(COLLECTIONS.samples, {
    where: [["businessId", "==", businessId]],
    limit: 200,
  });
  return docs.sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime());
}

export async function partnerSupport(deps: RetailDeps, businessId: string): Promise<Doc<RetailSupportRequest>[]> {
  const docs = await deps.db.query<RetailSupportRequest>(COLLECTIONS.support, {
    where: [["businessId", "==", businessId]],
    limit: 200,
  });
  return docs.sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime());
}

export async function publishedAnnouncements(deps: RetailDeps): Promise<Doc<RetailAnnouncement>[]> {
  const docs = await deps.db.query<RetailAnnouncement>(COLLECTIONS.announcements, {
    where: [["status", "==", "published"]],
    limit: 200,
  });
  return docs.sort((a, b) => (b.data.publishedAt?.getTime() ?? 0) - (a.data.publishedAt?.getTime() ?? 0));
}

export async function publishedResources(deps: RetailDeps): Promise<Doc<RetailResource>[]> {
  const docs = await deps.db.query<RetailResource>(COLLECTIONS.resources, {
    where: [["status", "==", "published"]],
    limit: 200,
  });
  return docs.sort((a, b) => (b.data.publishedAt?.getTime() ?? 0) - (a.data.publishedAt?.getTime() ?? 0));
}

/** Partners download published resources only; drafts and archives look missing. */
export async function handleResourceDownload(request: Request, deps: RetailDeps, id: string): Promise<Response> {
  if (!portalOpen(deps) || !deps.blobs) return notFound();
  const session = readCookie(request, SESSION_COOKIE);
  const admin = await resolveAdmin(deps, session);
  if (!admin) {
    const partner = await resolvePartner(deps, session, readCookie(request, BUSINESS_COOKIE));
    if (partner.kind !== "ok")
      return partner.kind === "signed-out" ? json({ ok: false, error: "unauthorized" }, 401) : notFound();
  }
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return notFound();
  const resource = await deps.db.get<RetailResource>(COLLECTIONS.resources, id);
  if (!resource || (resource.status !== "published" && !admin)) return notFound();
  const blob = await deps.blobs.get(resource.fileKey);
  if (!blob) return notFound();
  return new Response(Buffer.from(blob.bytes), {
    status: 200,
    headers: {
      "Content-Type": resource.contentType,
      "Content-Length": String(blob.bytes.byteLength),
      "Content-Disposition": `attachment; filename="${resource.fileName}"`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
