/**
 * Public switches for the pre-launch site.
 * Ecommerce modules stay in the repo and render only when `commerceEnabled` is true.
 * Launch addresses are stored by POST /api/launch in Firestore.
 * Flavor preferences are stored by POST /api/picks in Firestore.
 * Retail inquiries are stored by POST /api/retailers/inquiries; the partner portal is gated by
 * RETAIL_PORTAL_ENABLED and server configuration (see src/lib/retail/config.ts).
 * No key belongs in this file. The contact inbox stays closed.
 */
export const commerceEnabled = false;

export const launchList = {
  provider: "firestore" as const,
  /** Shown on the launch form and the privacy page. */
  privacyNotice: "Your address is stored for launch updates. Each note will include a way to unsubscribe.",
  backend: "cloud-run" as const,
};

export const preferencePoll = {
  backend: null as string | null,
};

export const contactInbox = {
  backend: null as string | null,
};

export function launchListReady(): boolean {
  return Boolean(launchList.provider && launchList.privacyNotice && launchList.backend);
}

export function preferencePollReady(): boolean {
  return Boolean(preferencePoll.backend);
}

export function contactInboxReady(): boolean {
  return Boolean(contactInbox.backend);
}
