import type { EmailTemplateId } from "@/lib/retail/types";

export type RenderedEmail = { subject: string; html: string; text: string };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Strips characters that could break a header line. */
function subjectSafe(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").slice(0, 160);
}

export function formatDateTime(date: Date): string {
  return `${new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)} CT`;
}

type Block =
  | { kind: "p"; text: string }
  | { kind: "button"; label: string; url: string }
  | { kind: "rows"; rows: [string, string][] }
  | { kind: "sign" };

function renderHtml(heading: string, blocks: Block[]): string {
  const body = blocks
    .map((block) => {
      if (block.kind === "p") {
        return `<p style="margin:0 0 16px;font-size:16px;line-height:24px;">${escapeHtml(block.text)}</p>`;
      }
      if (block.kind === "button") {
        return `<p style="margin:24px 0;"><a href="${escapeHtml(block.url)}" style="display:inline-block;background:#490C32;color:#FFF6E7;border-radius:999px;padding:12px 22px;font-weight:700;font-size:16px;text-decoration:none;">${escapeHtml(block.label)}</a></p><p style="margin:0 0 16px;font-size:13px;line-height:20px;word-break:break-all;">If the button doesn't work, copy this link: ${escapeHtml(block.url)}</p>`;
      }
      if (block.kind === "rows") {
        const rows = block.rows
          .map(
            ([label, value]) =>
              `<tr><td style="padding:4px 12px 4px 0;font-weight:700;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:4px 0;vertical-align:top;">${escapeHtml(value)}</td></tr>`,
          )
          .join("");
        return `<table role="presentation" style="border-collapse:collapse;margin:0 0 16px;font-size:15px;line-height:22px;">${rows}</table>`;
      }
      return `<p style="margin:24px 0 0;font-size:16px;line-height:24px;">Billy No<br>Founder, Berry Fuse™</p>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading)}</title></head><body style="margin:0;background:#FFF6E7;color:#490C32;font-family:'DM Sans','Avenir Next','Segoe UI',Arial,sans-serif;"><div style="max-width:560px;margin:0 auto;padding:32px 24px;"><p style="margin:0 0 24px;font-weight:700;letter-spacing:0.18em;font-size:13px;">BERRY FUSE™</p><h1 style="margin:0 0 20px;font-size:26px;line-height:30px;letter-spacing:-0.02em;">${escapeHtml(heading)}</h1>${body}</div></body></html>`;
}

function renderText(heading: string, blocks: Block[]): string {
  const lines = [heading, ""];
  for (const block of blocks) {
    if (block.kind === "p") lines.push(block.text, "");
    else if (block.kind === "button") lines.push(`${block.label}: ${block.url}`, "");
    else if (block.kind === "rows") {
      for (const [label, value] of block.rows) lines.push(`${label}: ${value}`);
      lines.push("");
    } else lines.push("Billy No", "Founder, Berry Fuse™");
  }
  return lines.join("\n").trim() + "\n";
}

function compose(subject: string, heading: string, blocks: Block[]): RenderedEmail {
  return { subject: subjectSafe(subject), html: renderHtml(heading, blocks), text: renderText(heading, blocks) };
}

export type TemplateInput = {
  data: Record<string, string>;
  rows?: [string, string][];
};

export function renderEmail(template: EmailTemplateId, { data, rows = [] }: TemplateInput): RenderedEmail {
  const d = (key: string) => data[key] ?? "";
  switch (template) {
    case "inquiry-receipt":
      return compose("Thanks for your interest in Berry Fuse™!", "Thanks for your interest in Berry Fuse™!", [
        {
          kind: "p",
          text: `Hi ${d("firstName")}, thanks for telling us about ${d("businessName")}. We've received your retail inquiry. We'll be in touch as we finalize our first flavors and retail plans. In the meantime, meet the lineup at berryfuse.com.`,
        },
        { kind: "sign" },
      ]);
    case "founder-inquiry":
      return compose(`New retail inquiry — ${d("businessName")}, ${d("city")}, ${d("state")}`, "New retail inquiry", [
        { kind: "rows", rows },
        { kind: "button", label: "Open the full record", url: d("adminUrl") },
        { kind: "p", text: "Sign-in required. Contact details and notes stay in the admin workspace." },
      ]);
    case "invitation":
      return compose("Your Berry Fuse retail invitation", "Your Berry Fuse retail invitation", [
        {
          kind: "p",
          text: `Hi ${d("firstName")}, we'd love to welcome ${d("businessName")} to our retail partner portal. Accept your invitation to update your store details, explore flavors and request samples. This invitation expires ${d("expiry")}. Contact us if you need a new one.`,
        },
        { kind: "button", label: "Accept your invitation", url: d("url") },
        { kind: "sign" },
      ]);
    case "sign-in":
      return compose("Your Berry Fuse sign-in link", "Your Berry Fuse sign-in link", [
        {
          kind: "p",
          text: `Use this one-time link to sign in. It expires ${d("expiry")}. If you didn't request it, you can ignore this email.`,
        },
        { kind: "button", label: "Sign in to Berry Fuse", url: d("url") },
      ]);
    case "founder-sample":
      return compose(`New sample request — ${d("businessName")}`, "New sample request", [
        { kind: "rows", rows },
        { kind: "button", label: "Open the sample queue", url: d("adminUrl") },
      ]);
    case "sample-receipt":
      return compose("We received your Berry Fuse sample request", "We received your sample request", [
        {
          kind: "p",
          text: `Thanks for requesting samples for ${d("businessName")}. Samples depend on availability, so this request doesn't mean a shipment is scheduled. We'll update the request in your portal as plans take shape.`,
        },
        { kind: "button", label: "View your requests", url: d("portalUrl") },
        { kind: "sign" },
      ]);
    case "sample-status":
      return compose(`Your Berry Fuse sample request is ${d("statusLabel").toLowerCase()}`, "Sample request update", [
        {
          kind: "p",
          text: `The sample request for ${d("businessName")} is now ${d("statusLabel").toLowerCase()}. ${d("statusDetail")}`.trim(),
        },
        ...(rows.length ? [{ kind: "rows", rows } as Block] : []),
        { kind: "button", label: "View your requests", url: d("portalUrl") },
        { kind: "sign" },
      ]);
    case "founder-support":
      return compose(`New partner question — ${d("businessName")}`, "New partner question", [
        { kind: "rows", rows },
        { kind: "button", label: "Open support requests", url: d("adminUrl") },
      ]);
    case "support-receipt":
      return compose("We received your question", "We received your question", [
        { kind: "p", text: `Thanks for reaching out about "${d("subject")}". We'll reply by email.` },
        { kind: "button", label: "View your requests", url: d("portalUrl") },
        { kind: "sign" },
      ]);
  }
}
