import type {
  BusinessStatus,
  BusinessType,
  ContentStatus,
  LeadStage,
  LocationCount,
  MembershipRole,
  MembershipStatus,
  OpeningQuantity,
  Referral,
  ResourceKind,
  SampleInterest,
  SampleStatus,
  SupportStatus,
  UsState,
} from "@/lib/retail/constants";

/** Firestore collection names. Additive; existing launchSignups and preferenceSubmissions are untouched. */
export const COLLECTIONS = {
  inquiries: "retailInquiries",
  businesses: "retailBusinesses",
  memberships: "retailMemberships",
  invitations: "retailInvitations",
  locations: "retailLocations",
  samples: "retailSampleRequests",
  resources: "retailResources",
  announcements: "retailAnnouncements",
  support: "retailSupportRequests",
  notes: "retailInternalNotes",
  audit: "retailAuditEvents",
  jobs: "notificationJobs",
  admins: "retailAdmins",
  rateLimits: "retailRateLimits",
  signInLinks: "retailSignInLinks",
  devOutbox: "retailDevOutbox",
} as const;

export type ConsentEvidence = {
  granted: boolean;
  at: Date | null;
  source: string;
  copyVersion: string;
  copy: string;
};

export type InquiryFields = {
  businessName: string;
  firstName: string;
  lastName: string;
  email: string;
  businessType: BusinessType;
  businessTypeOther: string | null;
  city: string;
  state: UsState;
  zip: string;
  phone: string | null;
  title: string | null;
  website: string | null;
  street: string | null;
  locationCount: LocationCount | null;
  flavorIds: string[];
  openingQuantity: OpeningQuantity | null;
  sampleInterest: SampleInterest | null;
  referral: Referral | null;
  notes: string | null;
};

export type RetailInquiry = InquiryFields & {
  idempotencyKey: string;
  emailNormalized: string;
  source: "retailers-page";
  contactConsent: ConsentEvidence;
  marketingConsent: ConsentEvidence;
  stage: LeadStage;
  stageUpdatedAt: Date;
  lastContactedAt: Date | null;
  nextAction: string | null;
  businessId: string | null;
  possibleDuplicateOf: string[];
  duplicateReview: "none" | "pending" | "reviewed";
  /** Honeypot or implausibly fast submit. Saved for review; no emails are sent. */
  suspectedSpam?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type BusinessContact = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  title: string | null;
};

export type RetailBusiness = {
  name: string;
  type: BusinessType;
  typeOther: string | null;
  contact: BusinessContact;
  website: string | null;
  street: string | null;
  city: string;
  state: UsState;
  zip: string;
  status: BusinessStatus;
  onboardingStep: "contact" | "location" | "flavors" | "done";
  onboardingCompletedAt: Date | null;
  flavorIds: string[];
  openingQuantity: OpeningQuantity | null;
  preferencesUpdatedAt: Date | null;
  contactByEmail: boolean;
  contactByPhone: boolean;
  /** Set only by an admin after verified stock. Approval never implies stocking. */
  stockistStatus: "none" | "active";
  sourceInquiryIds: string[];
  approvedAt: Date;
  approvedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export type RetailMembership = {
  userId: string;
  businessId: string;
  email: string;
  role: MembershipRole;
  status: MembershipStatus;
  invitationId: string;
  acceptedAt: Date;
  suspendedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RetailInvitation = {
  businessId: string;
  emailNormalized: string;
  firstName: string;
  tokenDigest: string;
  expiresAt: Date;
  invitedBy: string;
  createdAt: Date;
  acceptedAt: Date | null;
  acceptedBy: string | null;
  revokedAt: Date | null;
  revokedReason: "resent" | "admin" | null;
  deliveryJobId: string | null;
};

export type InvitationState = "pending" | "accepted" | "revoked" | "expired";

export type RetailLocation = {
  businessId: string;
  name: string;
  street: string;
  street2: string | null;
  city: string;
  state: UsState;
  zip: string;
  phone: string | null;
  email: string | null;
  archived: boolean;
  archivedAt: Date | null;
  listingConsent: false;
  published: false;
  createdAt: Date;
  updatedAt: Date;
};

export type SampleHistoryEntry = {
  status: SampleStatus;
  at: Date;
  by: "partner" | "admin";
  note: string | null;
};

export type RetailSampleRequest = {
  businessId: string;
  locationId: string;
  delivery: { name: string; street: string; street2: string | null; city: string; state: UsState; zip: string };
  recipient: { name: string; email: string; phone: string | null };
  flavorIds: string[];
  notes: string | null;
  status: SampleStatus;
  history: SampleHistoryEntry[];
  handoff: "carrier" | "local" | null;
  tracking: { carrier: string | null; number: string | null; url: string | null } | null;
  requestedBy: string;
  requesterEmail: string;
  createdAt: Date;
  updatedAt: Date;
};

export type RetailResource = {
  title: string;
  description: string;
  kind: ResourceKind;
  isConcept: boolean;
  usage: string;
  fileKey: string;
  fileName: string;
  contentType: string;
  bytes: number;
  version: number;
  status: ContentStatus;
  publishedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export type RetailAnnouncement = {
  title: string;
  body: string;
  status: ContentStatus;
  publishedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export type RetailSupportRequest = {
  businessId: string;
  requesterUid: string;
  requesterEmail: string;
  subject: string;
  body: string;
  status: SupportStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type SubjectType =
  | "inquiry"
  | "business"
  | "membership"
  | "invitation"
  | "sample"
  | "resource"
  | "announcement"
  | "support"
  | "location"
  | "job"
  | "admin";

export type InternalNote = {
  subjectType: "inquiry" | "business";
  subjectId: string;
  body: string;
  authorUid: string;
  authorEmail: string;
  createdAt: Date;
};

export type AuditEvent = {
  subjectType: SubjectType;
  subjectId: string;
  actorType: "admin" | "partner" | "system" | "public";
  actorId: string | null;
  action: string;
  detail: Record<string, string | number | boolean | null>;
  at: Date;
};

export type EmailTemplateId =
  | "inquiry-receipt"
  | "founder-inquiry"
  | "invitation"
  | "sign-in"
  | "founder-sample"
  | "sample-receipt"
  | "sample-status"
  | "founder-support"
  | "support-receipt";

export type RecipientRef =
  | { type: "founder" }
  | { type: "inquiry"; id: string }
  | { type: "invitation"; id: string }
  | { type: "user"; email: string }
  | { type: "sample"; id: string }
  | { type: "support"; id: string };

export type JobState = "pending" | "sending" | "sent" | "failed";

export type NotificationJob = {
  eventId: string;
  template: EmailTemplateId;
  recipient: RecipientRef;
  /** The record whose fields fill the template, resolved at send time. */
  subject: { collection: string; id: string };
  state: JobState;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  leaseUntil: Date | null;
  providerMessageId: string | null;
  lastError: string | null;
  /** False for messages that carry a one-time secret. Those are re-issued, never replayed. */
  retryable: boolean;
  createdAt: Date;
  updatedAt: Date;
  sentAt: Date | null;
};

export type RetailAdmin = {
  email: string;
  active: boolean;
  grantedAt: Date;
  grantedBy: string;
};

export type SignInLinkRecord = {
  emailNormalized: string;
  purpose: "sign-in" | "invitation";
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
};
