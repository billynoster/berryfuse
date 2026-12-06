"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { BuildFlavorCard } from "@/components/build-flavor-card";
import { HonestForm } from "@/components/honest-form";
import { SixPreview } from "@/components/six-preview";
import { SwirlMark } from "@/components/swirl";
import { submitFlavorPicks } from "@/lib/engagement";
import { getProduct, packSize, products, slugs } from "@/lib/catalog";
import { draftTotal, emptyDraft, increment, isExact, oneOfEach, type Draft } from "@/lib/pack";
import {
  addPick,
  getPicksSnapshot,
  getServerPicksSnapshot,
  orderFromCounts,
  padSlots,
  parsePickOrder,
  parsePicks,
  removePick,
  removePickAt,
  selectionCount,
  selectionLabel,
  subscribePicks,
  writePicks,
} from "@/lib/picks";

let focusIntroOnMount = false;

function describe(next: Draft, verb: string): string {
  const total = draftTotal(next);
  return `${verb} ${selectionCount(total, packSize)}. ${selectionLabel(total, packSize)}`;
}

export function PreferenceBuilder() {
  const searchParams = useSearchParams();
  const flavor = searchParams.get("flavor") ?? "";
  return <PreferenceForm key={flavor} flavor={flavor} />;
}

function PreferenceForm({ flavor }: { flavor: string }) {
  const router = useRouter();
  const raw = useSyncExternalStore(subscribePicks, getPicksSnapshot, getServerPicksSnapshot);
  const stored = parsePicks(raw, slugs, packSize);
  const storedOrder = parsePickOrder(raw, stored, slugs, packSize);
  const [decision, setDecision] = useState<"idle" | "keep">("idle");
  const [status, setStatus] = useState("");
  const [live, setLive] = useState("");
  const [phase, setPhase] = useState<"edit" | "done">("edit");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [fullPulse, setFullPulse] = useState(0);
  const submitted = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewRef = useRef<HTMLButtonElement>(null);
  const introRef = useRef<HTMLHeadingElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const sheetTitleId = useId();

  const known = slugs.includes(flavor);
  const storedTotal = draftTotal(stored);
  const asking = known && storedTotal > 0 && decision === "idle";
  const usingStored = asking || decision === "keep" || !known || storedTotal > 0;
  const draft = usingStored ? stored : increment(emptyDraft(slugs), flavor, packSize);
  const order = usingStored ? storedOrder : orderFromCounts(draft, slugs);
  const slots = padSlots(order, packSize);
  const total = draftTotal(draft);
  const ready = isExact(draft, packSize);
  const incoming = known ? getProduct(flavor) : undefined;

  useEffect(() => {
    if (phase === "done") {
      doneRef.current?.focus();
      return;
    }
    if (focusIntroOnMount) {
      focusIntroOnMount = false;
      introRef.current?.focus();
    }
  }, [phase]);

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

  function persist(next: Draft, nextOrder: string[], message: string) {
    const nextTotal = draftTotal(next);
    if (total !== packSize && nextTotal === packSize) setFullPulse((value) => value + 1);
    writePicks(next, nextOrder);
    setStatus("");
    setDecision("keep");
    setLive(message);
  }

  function add(slug: string) {
    if (asking) return;
    const next = addPick(draft, order, slug, packSize);
    if (next.draft === draft) return;
    const name = getProduct(slug)?.name ?? "can";
    persist(next.draft, next.order, describe(next.draft, `Added one ${name}.`));
  }

  function remove(slug: string) {
    if (asking) return;
    const next = removePick(draft, order, slug);
    if (next.draft === draft) return;
    const name = getProduct(slug)?.name ?? "can";
    persist(next.draft, next.order, describe(next.draft, `Removed one ${name}.`));
  }

  function removeSlot(index: number) {
    if (asking) return;
    const slug = order[index];
    if (!slug) return;
    const next = removePickAt(draft, order, index);
    if (next.draft === draft) return;
    const name = getProduct(slug)?.name ?? "can";
    persist(next.draft, next.order, describe(next.draft, `Removed one ${name}.`));
  }

  function chooseEach() {
    const next = oneOfEach(slugs, packSize);
    persist(next, orderFromCounts(next, slugs), describe(next, "One of each."));
  }

  function startOver() {
    if (total === 0) return;
    focusIntroOnMount = false;
    writePicks(emptyDraft(slugs));
    setDecision("keep");
    setStatus("");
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
    persist(next, [flavor], describe(next, `Started with ${name}.`));
  }

  function share() {
    if (submitted.current || !ready || asking) return;
    submitted.current = true;
    writePicks(draft, order);
    const result = submitFlavorPicks();
    dialogRef.current?.close();
    setStatus(result.message);
    setLive(result.message);
    setSheetOpen(false);
    setPhase("done");
  }

  function buildAnother() {
    submitted.current = false;
    focusIntroOnMount = true;
    writePicks(emptyDraft(slugs));
    setDecision("keep");
    setStatus("");
    setLive(`Cleared. ${selectionCount(0, packSize)}. ${selectionLabel(0, packSize)}`);
    setSheetOpen(false);
    setPhase("edit");
    router.replace("/build");
  }

  const replaceChoices =
    asking && incoming ? (
      <ReplaceChoices name={incoming.name} berry={incoming.berry} onKeep={keepPicks} onStart={startWithFlavor} />
    ) : null;

  if (phase === "done") {
    return (
      <BuildComplete
        headingRef={doneRef}
        slots={order.filter((slug): slug is string => Boolean(slug))}
        status={status}
        onAnother={buildAnother}
      />
    );
  }

  return (
    <div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {live}
      </p>
      <header className="build-intro">
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">MAKE IT YOURS</p>
        <h1 ref={introRef} tabIndex={-1} className="mt-2 outline-none">
          Build your six
        </h1>
        <p className="mt-3 max-w-xl">Mix, match, double up. Which six would you put in your fridge?</p>
      </header>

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
            {total} of {packSize}
            <span className="sr-only"> selected</span>
          </p>
          <button ref={viewRef} type="button" className="btn-ink shrink-0 px-3 text-[14px] sm:px-5 sm:text-[16px]" onClick={() => setSheetOpen(true)}>
            View my six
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
            <button type="button" className="inline-flex min-h-11 items-center px-1 font-bold" onClick={() => setSheetOpen(false)}>
              Close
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
          Your six
        </h2>
        <SwirlMark key={fullPulse} className={`h-9 w-9 ${fullPulse > 0 ? "build-swirl-spin" : ""}`} />
      </div>
      <p className="mt-3 font-bold tabular-nums">{selectionCount(total, packSize)}</p>
      <p className="mt-1">{selectionLabel(total, packSize)}</p>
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
        className="btn-ink mt-4 w-full disabled:bg-transparent disabled:text-ink disabled:outline disabled:outline-2 disabled:outline-ink"
        disabled={!ready || asking}
        aria-describedby={noteId}
        onClick={onShare}
      >
        Share my picks
      </button>
      <p id={noteId} className="mt-3">
        Help us shape our first release. No purchase or reservation required.
      </p>
    </div>
  );
}

function BuildComplete({
  slots,
  status,
  onAnother,
  headingRef,
}: {
  slots: string[];
  status: string;
  onAnother: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const emailTitleId = useId();
  return (
    <div className="build-intro max-w-3xl">
      <h1 ref={headingRef} tabIndex={-1} className="outline-none">
        {"That's your six!"}
      </h1>
      <p className="mt-4 max-w-xl">Thanks for helping us shape the Berry Fuse lineup.</p>
      <p className="mt-4 max-w-xl" role="status">
        {status}
      </p>
      <div className="mt-8 max-w-xl">
        <SixPreview slots={slots} size="done" label="Your six" />
      </div>
      <ShareActions slots={slots} />
      <button type="button" className="mt-4 inline-flex min-h-11 items-center font-bold underline" onClick={onAnother}>
        Build another
      </button>
      <section className="mt-10 border-t-2 border-ink/20 pt-8" aria-labelledby={emailTitleId}>
        <h2 id={emailTitleId} className="text-[clamp(32px,4vw,48px)]">
          Be first to get a taste.
        </h2>
        <p className="mt-3 max-w-xl">Launch notes are separate from these flavor picks.</p>
        <HonestForm intent="launch" />
      </section>
    </div>
  );
}

function ShareActions({ slots }: { slots: string[] }) {
  const [busy, setBusy] = useState<null | "download" | "share">(null);
  const [note, setNote] = useState("");

  async function run(kind: "download" | "share") {
    if (busy || slots.length !== packSize) return;
    setBusy(kind);
    setNote("");
    try {
      const card = await import("@/lib/share-card");
      if (kind === "download") await card.downloadSixCard(slots);
      else await card.shareSixCard(slots);
    } catch {
      setNote("The image could not be created.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="btn-ink"
          disabled={busy !== null}
          aria-busy={busy === "download" || undefined}
          onClick={() => void run("download")}
        >
          {busy === "download" ? "Preparing…" : "Download my six"}
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-ink px-5 text-[16px] font-bold disabled:opacity-40"
          disabled={busy !== null}
          aria-busy={busy === "share" || undefined}
          onClick={() => void run("share")}
        >
          {busy === "share" ? "Preparing…" : "Share"}
        </button>
      </div>
      <p className="mt-3" role="status">
        {note}
      </p>
    </div>
  );
}
