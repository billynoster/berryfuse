/**
 * Public switches for the pre-launch site.
 * Ecommerce modules stay in the repo and render only when `commerceEnabled` is true.
 * Email, flavor votes, and retailer inquiries stay closed until a real backend is set.
 * Do not put provider secrets in this file.
 */
export const commerceEnabled = false;

export const launchList = {
  provider: null as string | null,
  /** A collection privacy notice must exist before any address is stored. */
  privacyNotice: null as string | null,
  backend: null as string | null,
};

export const preferencePoll = {
  backend: null as string | null,
};

export const retailerInbox = {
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

export function retailerInboxReady(): boolean {
  return Boolean(retailerInbox.backend);
}

export function contactInboxReady(): boolean {
  return Boolean(contactInbox.backend);
}
