import { contactInboxReady, preferencePollReady, retailerInboxReady } from "@/config/features";

export type EngagementResult = {
  ok: false;
  status: "invalid" | "not-configured";
  message: string;
};

const NOT_SAVED = "Nothing was saved.";

export function isPlausibleEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function submitFlavorPicks(): EngagementResult {
  if (!preferencePollReady()) {
    return {
      ok: false,
      status: "not-configured",
      message: "Flavor picks are not being collected yet. This selection stays in this browser and was not sent.",
    };
  }
  return {
    ok: false,
    status: "not-configured",
    message: "Flavor picks are not being collected yet. This selection stays in this browser and was not sent.",
  };
}

export function submitRetailInquiry(email: string, message: string): EngagementResult {
  return submitNote(email, message, retailerInboxReady(), "Retail inquiries are not being collected yet.");
}

export function submitContact(email: string, message: string): EngagementResult {
  return submitNote(email, message, contactInboxReady(), "Contact messages are not being collected yet.");
}

function submitNote(email: string, message: string, ready: boolean, closed: string): EngagementResult {
  if (!isPlausibleEmail(email.trim())) {
    return { ok: false, status: "invalid", message: "Enter an email address." };
  }
  if (message.trim().length < 2) {
    return { ok: false, status: "invalid", message: "Enter a short message." };
  }
  if (!ready) {
    return { ok: false, status: "not-configured", message: `${closed} ${NOT_SAVED}` };
  }
  return { ok: false, status: "not-configured", message: `${closed} ${NOT_SAVED}` };
}
