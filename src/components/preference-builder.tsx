"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BuildFlavorCard } from "@/components/build-flavor-card";
import { BuildIntro } from "@/components/build-intro";
import { PicksModal } from "@/components/picks-modal";
import { SixPreview } from "@/components/six-preview";
import { SwirlMark } from "@/components/swirl";
import { getProduct, packSize, products, slugs } from "@/lib/catalog";
import { cleanCampaignValue } from "@/lib/preference-submission";
import { parseMix } from "@/lib/pick-share";
import { draftTotal, emptyDraft, increment, oneOfEach, type Draft } from "@/lib/pack";
import {
  addPick,
  canSharePicks,
  draftFromOrder,
  emptyPickMeta,
  getPicksSnapshot,
  getServerPicksSnapshot,
  orderFromCounts,
  padSlots,
  parsePickMeta,
  parsePickOrder,
  parsePicks,
  removePick,
  removePickAt,
  resolveSelectionMethod,
  selectionCount,
  selectionLabel,
  subscribePicks,
  touchPickMeta,
  usedOneOfEach,
  writePicks,
  type PickMeta,
} from "@/lib/picks";

let focusIntroOnMount = false;

function describe(next: Draft, verb: string): string {
  const total = draftTotal(next);
  return `${verb} ${selectionCount(total)}. ${selectionLabel(total, packSize)}`;
}

function campaignParam(value: string | null): string | null {
  const cleaned = cleanCampaignValue(value);
  return cleaned === "invalid" ? null : cleaned;
}

export function PreferenceBuilder() {
  const searchParams = useSearchParams();
  const flavor = searchParams.get("flavor") ?? "";
  const mix = searchParams.get("mix") ?? "";
  const referralSource = campaignParam(searchParams.get("utm_source") ?? searchParams.get("ref"));
  const utmCampaign = campaignParam(searchParams.get("utm_campaign"));
  return (
    <PreferenceForm
      key={`${flavor}|${mix}`}
      flavor={flavor}
      mix={mix}
      referralSource={referralSource}
      utmCampaign={utmCampaign}
    />
  );
}

function PreferenceForm({
  flavor,
  mix,
  referralSource,
  utmCampaign,
}: {
  flavor: string;
  mix: string;
  referralSource: string | null;
  utmCampaign: string | null;
}) {
  const router = useRouter();
  const raw = useSyncExternalStore(subscribePicks, getPicksSnapshot, getServerPicksSnapshot);
  const stored = parsePicks(raw, slugs, packSize);
  const storedOrder = parsePickOrder(raw, stored, slugs, packSize);
  const storedMeta = parsePickMeta(raw);
  const [decision, setDecision] = useState<"idle" | "keep">("idle");
  const [live, setLive] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareSession, setShareSession] = useState(0);
  const [fullPulse, setFullPulse] = useState(0);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewRef = useRef<HTMLButtonElement>(null);
  const introRef = useRef<HTMLHeadingElement>(null);
  const sheetTitleId = useId();

  const mixOrder = parseMix(mix);
  const known = slugs.includes(flavor);
  const storedTotal = draftTotal(stored);
  const asking = known && storedTotal > 0 && decision === "idle";
  const showMix = Boolean(mixOrder) && storedTotal === 0 && decision === "idle";
  const usingFlavor = !showMix && known && storedTotal === 0 && decision === "idle";
  const draft = showMix ? draftFromOrder(mixOrder ?? [], slugs) : usingFlavor ? increment(emptyDraft(slugs), flavor, packSize) : stored;
  const order = showMix ? (mixOrder ?? []) : usingFlavor ? [flavor] : storedOrder;
  const meta: PickMeta = showMix ? { origin: "shared", edited: false } : storedMeta;
  const slots = padSlots(order, packSize);
  const total = draftTotal(draft);
  const ready = canSharePicks(total, packSize);
  const incoming = known ? getProduct(flavor) : undefined;
  const selectionSignature = `${order.join("|")}|${resolveSelectionMethod(meta)}|${usedOneOfEach(meta)}`;
  const [signedSelection, setSignedSelection] = useState(selectionSignature);
  if (signedSelection !== selectionSignature) {
    setSignedSelection(selectionSignature);
    setIdempotencyKey(crypto.randomUUID());
  }

  useEffect(() => {
    if (focusIntroOnMount) {
      focusIntroOnMount = false;
      introRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingTop;
    function update() {
      const header = document.querySelector("[data-sticky-header]");
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      const top = Math.ceil(headerHeight + 12);
      root.style.scrollPaddingTop = `${top}px`;
      document.querySelectorAll(".pack-control").forEach((element) => {
        if (element instanceof HTMLElement) element.style.scrollMarginTop = `${top}px`;
      });
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
      root.style.scrollPaddingTop = previous;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (sheetOpen && !dialog.open) dialog.showModal();
    if (!sheetOpen && dialog.open) dialog.close();
  }, [sheetOpen]);

  useEffect(() => {
    function onResize() {
      if (window.innerWidth >= 1024) setSheetOpen(false);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function persist(next: Draft, nextOrder: string[], message: string, nextMeta: PickMeta) {
    const nextTotal = draftTotal(next);
    if (total !== packSize && nextTotal === packSize) setFullPulse((value) => value + 1);
    writePicks(next, nextOrder, nextMeta);
    setDecision("keep");
    setLive(message);
  }

  function add(slug: string) {
    if (asking) return;
    const next = addPick(draft, order, slug, packSize);
    if (next.draft === draft) return;
    const name = getProduct(slug)?.name ?? "can";
    persist(next.draft, next.order, describe(next.draft, `Added one ${name}.`), touchPickMeta(meta));
  }

  function remove(slug: string) {
    if (asking) return;
    const next = removePick(draft, order, slug);
    if (next.draft === draft) return;
    const name = getProduct(slug)?.name ?? "can";
    persist(next.draft, next.order, describe(next.draft, `Removed one ${name}.`), touchPickMeta(meta));
  }

  function removeSlot(index: number) {
    if (asking) return;
    const slug = order[index];
    if (!slug) return;
    const next = removePickAt(draft, order, index);
    if (next.draft === draft) return;
    const name = getProduct(slug)?.name ?? "can";
    persist(next.draft, next.order, describe(next.draft, `Removed one ${name}.`), touchPickMeta(meta));
  }

  function chooseEach() {
    const next = oneOfEach(slugs, packSize);
    persist(next, orderFromCounts(next, slugs), describe(next, "One of each."), { origin: "preset", edited: false });
  }

  function startOver() {
    if (total === 0) return;
    focusIntroOnMount = false;
    writePicks(emptyDraft(slugs), [], emptyPickMeta());
    setDecision("keep");
    setLive(describe(emptyDraft(slugs), "Cleared."));
    setSheetOpen(false);
    router.replace("/build");
  }

  function keepPicks() {
    setDecision("keep");
  }

  function startWithFlavor() {
    if (!known) return;
    const next = increment(emptyDraft(slugs), flavor, packSize);
    const name = incoming?.berry ?? "this flavor";
    persist(next, [flavor], describe(next, `Started with ${name}.`), emptyPickMeta());
  }

  function share() {
    if (!ready || asking) return;
    setShareSession((value) => value + 1);
    setSheetOpen(false);
    setShareOpen(true);
  }

  function buildAnother() {
    focusIntroOnMount = true;
    writePicks(emptyDraft(slugs), [], emptyPickMeta());
    setDecision("keep");
    setLive(`Cleared. ${selectionCount(0)}. ${selectionLabel(0, packSize)}`);
    setSheetOpen(false);
    setShareOpen(false);
    router.replace("/build");
  }

  const replaceChoices =
    asking && incoming ? (
      <ReplaceChoices name={incoming.name} berry={incoming.berry} onKeep={keepPicks} onStart={startWithFlavor} />
    ) : null;

  return (
    <div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {live}
      </p>
      <BuildIntro headingRef={introRef} />

      {asking && incoming ? (
        <div className="mt-6 lg:hidden">
          <ReplaceChoices name={incoming.name} berry={incoming.berry} onKeep={keepPicks} onStart={startWithFlavor} />
        </div>
      ) : null}

      <div className="mt-8 grid items-start lg:mt-10 lg:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)] lg:gap-10">
        <ol className="grid list-none grid-cols-2 gap-4 p-0 sm:gap-6 lg:grid-cols-3">
          {products.map((product, index) => (
            <BuildFlavorCard
              key={product.slug}
              product={product}
              index={index}
              count={draft[product.slug] ?? 0}
              total={total}
              packSize={packSize}
              locked={asking}
              onAdd={() => add(product.slug)}
              onRemove={() => remove(product.slug)}
            />
          ))}
        </ol>

        <aside data-pack-summary className="build-summary sticky top-24 z-20 hidden bg-ivory lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain">
          <BuildSummary
            total={total}
            slots={slots}
            ready={ready}
            asking={asking}
            fullPulse={fullPulse}
            choices={replaceChoices}
            onRemove={removeSlot}
            onEach={chooseEach}
            onReset={startOver}
            onShare={share}
          />
        </aside>
      </div>

      <div data-build-bar className="build-bar lg:hidden">
        <div className="mx-auto flex w-full max-w-[1440px] items-center gap-3 px-4 py-2">
          <div className="w-[7.5rem] shrink-0">
            <SixPreview slots={slots} size="bar" />
          </div>
          <p className="min-w-0 flex-1 text-[15px] leading-5 font-bold tabular-nums">
            {selectionCount(total)}
          </p>
          <button ref={viewRef} type="button" className="btn-ink shrink-0 px-3 text-[14px] sm:px-5 sm:text-[16px]" onClick={() => setSheetOpen(true)}>
            View my picks
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="build-sheet"
        aria-labelledby={sheetTitleId}
        onClose={() => {
          setSheetOpen(false);
          if (window.innerWidth < 1024) viewRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSheetOpen(false);
        }}
      >
        <div className="build-sheet-panel">
          <div className="flex justify-end">
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-[32px] leading-none"
              aria-label="Close"
              onClick={() => setSheetOpen(false)}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <BuildSummary
            headingId={sheetTitleId}
            total={total}
            slots={slots}
            ready={ready}
            asking={asking}
            fullPulse={fullPulse}
            choices={
              asking && incoming ? (
                <ReplaceChoices name={incoming.name} berry={incoming.berry} onKeep={keepPicks} onStart={startWithFlavor} />
              ) : null
            }
            onRemove={removeSlot}
            onEach={chooseEach}
            onReset={startOver}
            onShare={share}
          />
        </div>
      </dialog>

      <PicksModal
        key={shareSession}
        open={shareOpen}
        order={order}
        method={resolveSelectionMethod(meta)}
        usedPreset={usedOneOfEach(meta)}
        idempotencyKey={idempotencyKey}
        referralSource={referralSource}
        utmCampaign={utmCampaign}
        onClose={() => setShareOpen(false)}
        onAnother={buildAnother}
      />
    </div>
  );
}

function ReplaceChoices({
  name,
  berry,
  onKeep,
  onStart,
}: {
  name: string;
  berry: string;
  onKeep: () => void;
  onStart: () => void;
}) {
  return (
    <div>
      <p>You already have picks in this browser. Replace them with one {name}?</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="btn-ink" onClick={onKeep}>
          Keep my picks
        </button>
        <button type="button" className="inline-flex min-h-11 items-center font-bold underline" onClick={onStart}>
          Start with {berry}
        </button>
      </div>
    </div>
  );
}

function BuildSummary({
  headingId,
  total,
  slots,
  ready,
  asking,
  fullPulse,
  choices,
  onRemove,
  onEach,
  onReset,
  onShare,
}: {
  headingId?: string;
  total: number;
  slots: Array<string | null>;
  ready: boolean;
  asking: boolean;
  fullPulse: number;
  choices: ReactNode;
  onRemove: (index: number) => void;
  onEach: () => void;
  onReset: () => void;
  onShare: () => void;
}) {
  const noteId = useId();
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="text-[40px]">
          Your picks
        </h2>
        <SwirlMark key={fullPulse} className={`h-9 w-9 ${fullPulse > 0 ? "build-swirl-spin" : ""}`} />
      </div>
      {total > 0 ? <p className="mt-3 font-bold tabular-nums">{selectionCount(total)}</p> : null}
      <p className={total > 0 ? "mt-1" : "mt-3"}>{selectionLabel(total, packSize)}</p>
      {choices ? <div className="mt-4">{choices}</div> : null}
      <div className="mt-4">
        <SixPreview slots={slots} onRemove={asking ? undefined : onRemove} />
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6">
        <button type="button" className="inline-flex min-h-11 items-center font-bold underline" onClick={onEach}>
          One of each
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center font-bold underline disabled:no-underline disabled:opacity-40"
          disabled={total === 0}
          onClick={onReset}
        >
          Start over
        </button>
      </div>
      <button
        type="button"
        className="btn-ink build-share mx-1 mt-4 w-[calc(100%-0.5rem)]"
        disabled={!ready || asking}
        aria-describedby={noteId}
        onClick={onShare}
      >
        Share my picks
      </button>
      <p id={noteId} className="mt-3">
        Help us decide which flavors to make first.
      </p>
    </div>
  );
}
