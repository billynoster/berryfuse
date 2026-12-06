import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { HonestForm } from "@/components/honest-form";
import { SwirlMark } from "@/components/swirl";
import { getProduct, slugs } from "@/lib/catalog";
import { readLaunchSignupResult, validateLaunchEmail } from "@/lib/launch-signup";
import { cardTitle, mixUrl, SHARE_TEXT, type ShareSize } from "@/lib/pick-share";
import { draftFromOrder, modalHeadline, type SelectionMethod } from "@/lib/picks";
import {
  EMAIL_REQUIRED_FOR_WAITLIST,
  PICKS_NOT_SAVED_MESSAGE,
  postPreferenceSubmission,
  WAITLIST_RETRY_MESSAGE,
  type PreferenceRequest,
} from "@/lib/preference-submission";

type PicksModalProps = {
  open: boolean;
  order: string[];
  method: SelectionMethod;
  usedPreset: boolean;
  idempotencyKey: string;
  referralSource: string | null;
  utmCampaign: string | null;
  onClose: () => void;
  onAnother: () => void;
};

const DOWNLOADS: { size: ShareSize; label: string }[] = [
  { size: "portrait", label: "Instagram post — 4:5 (1080×1350)" },
  { size: "story", label: "Instagram Story — 9:16 (1080×1920)" },
  { size: "wide", label: "Landscape — 16:9 (1920×1080)" },
];

type Phase = "review" | "submitting" | "saved";
type WaitlistState = "skipped" | "saved" | "failed";

export function PicksModal({
  open,
  order,
  method,
  usedPreset,
  idempotencyKey,
  referralSource,
  utmCampaign,
  onClose,
  onAnother,
}: PicksModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const emailId = useId();
  const menuId = useId();
  const [phase, setPhase] = useState<Phase>("review");
  const [optIn, setOptIn] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [waitlist, setWaitlist] = useState<WaitlistState>("skipped");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState<null | "share" | "download" | "story" | "wide" | "copy" | "waitlist">(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);
  const submitLock = useRef(false);
  const savedEmail = useRef("");

  useEffect(() => {
    if (!downloadOpen) return;
    const root = downloadRef.current;
    root?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    function onPointer(event: PointerEvent) {
      if (!root?.contains(event.target as Node)) setDownloadOpen(false);
    }
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setDownloadOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [downloadOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (phase !== "saved") return;
    let cancelled = false;
    let url = "";
    void (async () => {
      try {
        const card = await import("@/lib/share-card");
        const blob = await card.renderPicksCard(order, "portrait");
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      } catch {
        if (!cancelled) setNote("The image could not be created.");
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [phase, order]);

  async function joinWaitlist(address: string): Promise<boolean> {
    try {
      const response = await fetch("/api/launch", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      return readLaunchSignupResult(payload, response.ok).ok;
    } catch {
      return false;
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || phase === "submitting" || order.length < 1) return;
    setError("");
    let address = "";
    if (optIn) {
      const validated = validateLaunchEmail(email);
      if (!validated.ok) {
        setError(validated.reason === "empty" ? EMAIL_REQUIRED_FOR_WAITLIST : "Enter a valid email address.");
        return;
      }
      address = validated.email;
    }

    const body: PreferenceRequest = {
      idempotencyKey,
      selectionOrder: order,
      flavorQuantities: draftFromOrder(order, slugs),
      selectionMethod: method,
      usedOneOfEach: usedPreset,
      waitlistOptIn: optIn,
      referralSource,
      utmCampaign,
    };
    if (optIn) body.email = address;

    submitLock.current = true;
    setPhase("submitting");
    const saved = await postPreferenceSubmission(body);
    if (!saved.ok) {
      submitLock.current = false;
      setPhase("review");
      setError(saved.message || PICKS_NOT_SAVED_MESSAGE);
      return;
    }

    if (!optIn) {
      setWaitlist("skipped");
      setPhase("saved");
      return;
    }

    savedEmail.current = address;
    const joined = await joinWaitlist(address);
    setWaitlist(joined ? "saved" : "failed");
    setPhase("saved");
  }

  async function retryWaitlist() {
    if (busy || !savedEmail.current) return;
    setBusy("waitlist");
    const joined = await joinWaitlist(savedEmail.current);
    setBusy(null);
    if (joined) setWaitlist("saved");
  }

  async function download(size: ShareSize) {
    if (busy) return;
    setDownloadOpen(false);
    setBusy(size === "portrait" ? "download" : size);
    setNote("");
    try {
      const card = await import("@/lib/share-card");
      await card.downloadPicksCard(order, size);
    } catch {
      setNote("The image could not be created.");
    } finally {
      setBusy(null);
    }
  }

  function onDownloadMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=menuitem]")];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown" ? index + 1 : index - 1;
      items[(next + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  async function shareNative() {
    if (busy) return;
    setBusy("share");
    setNote("");
    const url = mixUrl(order);
    try {
      if (typeof navigator.share !== "function") {
        setNote("Sharing isn't available in this browser.");
        return;
      }
      await navigator.share({ text: SHARE_TEXT, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setNote("Sharing isn't available in this browser.");
      }
    } finally {
      setBusy(null);
    }
  }

  function copyLink() {
    if (busy) return;
    const url = mixUrl(order);
    if (copyWithField(url)) {
      setNote("Link copied!");
      return;
    }
    setBusy("copy");
    void navigator.clipboard.writeText(url).then(
      () => {
        setNote("Link copied!");
        setBusy(null);
      },
      () => {
        setNote("The link could not be copied.");
        setBusy(null);
      },
    );
  }

  const headline = phase === "saved" ? "Thanks for sharing!" : modalHeadline(order.length);

  return (
    <dialog
      ref={dialogRef}
      className="picks-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="picks-dialog-panel">
        <div className="flex justify-end">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center text-[32px] leading-none"
            aria-label="Close"
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <h2 id={titleId} tabIndex={-1} className="text-[clamp(32px,4vw,44px)] outline-none">
          {headline}
        </h2>

        {phase === "saved" ? (
          <div>
            <p className="mt-3">
              You&apos;re helping us decide which Berry Fuse flavors to bring to life first.
            </p>
            <SwirlMark className="build-swirl-spin mx-auto mt-4 h-9 w-9" />
            {preview ? (
              <img
                src={preview}
                alt={cardTitle(order.length)}
                width={1080}
                height={1350}
                className="mx-auto mt-4 h-auto w-full max-w-[280px]"
              />
            ) : (
              <SelectedCans order={order} />
            )}
            {waitlist === "saved" ? (
              <p className="mt-4" role="status">
                You&apos;re on the list! We&apos;ll let you know when Berry Fuse launches.
              </p>
            ) : null}
            {waitlist === "failed" ? (
              <div className="mt-4" role="status">
                <p>{WAITLIST_RETRY_MESSAGE}</p>
                <button
                  type="button"
                  className="mt-3 inline-flex min-h-11 items-center font-bold underline"
                  disabled={busy !== null}
                  onClick={() => void retryWaitlist()}
                >
                  {busy === "waitlist" ? "Submitting...." : "Try again"}
                </button>
              </div>
            ) : null}
            {waitlist === "skipped" ? (
              <div className="mt-6 border-t-2 border-ink/20 pt-6">
                <HonestForm intent="launch" />
              </div>
            ) : null}
            <div className="mt-6 grid gap-3">
              <button type="button" className="btn-ink" disabled={busy !== null} onClick={() => void shareNative()}>
                {busy === "share" ? "Preparing…" : "Share with friends"}
              </button>
              <div ref={downloadRef}>
                <button
                  type="button"
                  className="btn-line w-full disabled:opacity-40"
                  aria-expanded={downloadOpen}
                  aria-haspopup="menu"
                  aria-controls={downloadOpen ? menuId : undefined}
                  disabled={busy !== null}
                  onClick={() => setDownloadOpen((value) => !value)}
                >
                  {busy === "download" || busy === "story" || busy === "wide" ? "Preparing…" : "Download image"}
                </button>
                {downloadOpen ? (
                  <div
                    id={menuId}
                    role="menu"
                    aria-label="Download image"
                    className="download-menu mt-2"
                    onKeyDown={onDownloadMenuKey}
                  >
                    {DOWNLOADS.map((item) => (
                      <button
                        key={item.size}
                        type="button"
                        role="menuitem"
                        className="flex min-h-11 w-full items-center px-3 text-left text-[16px] leading-6 font-bold"
                        onClick={() => void download(item.size)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-center font-bold underline disabled:opacity-40"
                disabled={busy !== null}
                onClick={() => void copyLink()}
              >
                Copy link
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-center font-bold underline"
                onClick={onAnother}
              >
                Make another selection
              </button>
            </div>
            <p className="mt-3" role="status">
              {note}
            </p>
          </div>
        ) : (
          <form onSubmit={(event) => void onSubmit(event)} noValidate>
            <p className="mt-3">Help us shape our first release by sharing your flavor preferences.</p>
            <SelectedCans order={order} />
            <div className="mt-6">
              <h3 className="text-[24px]">Want to know when we launch?</h3>
              <p className="mt-2">
                Join the Berry Fuse waitlist and be among the first to know when we&apos;re available.
              </p>
              <label className="mt-3 flex min-h-11 items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 accent-ink"
                  checked={optIn}
                  disabled={phase === "submitting"}
                  onChange={(event) => {
                    setOptIn(event.target.checked);
                    setError("");
                  }}
                />
                <span>Yes, keep me updated on the Berry Fuse launch.</span>
              </label>
              {optIn ? (
                <div className="mt-3">
                  <label htmlFor={emailId} className="text-[16px] leading-[22px] font-medium">
                    Email
                  </label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={email}
                    disabled={phase === "submitting"}
                    onChange={(event) => setEmail(event.target.value)}
                    aria-invalid={error.toLowerCase().includes("email") ? true : undefined}
                    className="mt-2 min-h-11 w-full border-2 border-ink bg-ivory px-3 text-[16px] text-ink"
                  />
                  <p className="mt-2 text-[14px] leading-5">
                    <Link href="/privacy">Privacy</Link>
                  </p>
                </div>
              ) : null}
            </div>
            {error ? (
              <p className="mt-4" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="btn-ink mt-4 w-full" disabled={phase === "submitting"}>
              {phase === "submitting" ? "Submitting...." : "Submit my picks"}
            </button>
            <button
              type="button"
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center font-bold underline"
              onClick={onClose}
            >
              Edit my picks
            </button>
            <p className="mt-3">
              No purchase or reservation required. Your picks help us plan our first release.
            </p>
          </form>
        )}
      </div>
    </dialog>
  );
}

function copyWithField(value: string): boolean {
  const field = document.createElement("textarea");
  field.value = value;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.top = "0";
  field.style.left = "0";
  field.style.opacity = "0";
  const parent = document.querySelector("dialog.picks-dialog[open]") ?? document.body;
  parent.appendChild(field);
  field.focus();
  field.select();
  field.setSelectionRange(0, value.length);
  const focused = document.activeElement === field;
  const selected = field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0) === value;
  const copied = focused && selected && document.execCommand("copy");
  field.remove();
  return copied;
}

function SelectedCans({ order }: { order: string[] }) {
  const rows = previewRows(order);
  const seen = new Map<string, number>();
  return (
    <div className="mt-4" aria-label="Your picks">
      {rows.map((row, rowIndex) => (
        <ol key={rowIndex} className="mt-2 flex list-none justify-center gap-3 p-0">
          {row.map((slug) => {
            const product = getProduct(slug);
            const occurrence = seen.get(slug) ?? 0;
            seen.set(slug, occurrence + 1);
            if (!product?.cutout) return null;
            return (
              <li key={`${slug}-${occurrence}`} className="min-w-0">
                <span className={`build-can ${order.length === 1 ? "build-can-done" : "build-can-summary"}`}>
                  <img
                    src={product.cutout.src}
                    alt={`Berry Fuse ${product.name} sparkling can.`}
                    width={product.cutout.width}
                    height={product.cutout.height}
                  />
                </span>
              </li>
            );
          })}
        </ol>
      ))}
    </div>
  );
}

function previewRows(order: readonly string[]): string[][] {
  if (order.length === 4) return [order.slice(0, 2), order.slice(2)];
  if (order.length === 5) return [order.slice(0, 3), order.slice(3)];
  if (order.length === 6) return [order.slice(0, 3), order.slice(3)];
  return [order.slice()];
}
