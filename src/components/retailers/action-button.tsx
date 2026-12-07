"use client";

import { useJsonAction } from "@/components/retailers/use-json-action";

type ActionButtonProps = {
  url: string;
  payload: Record<string, unknown>;
  label: string;
  pendingLabel?: string;
  /** Asks before destructive or partner-visible changes. */
  confirm?: string;
  successMessage?: string;
  variant?: "ink" | "line" | "link";
};

const variants = {
  ink: "btn-ink",
  line: "btn-line",
  link: "inline-flex min-h-11 items-center font-bold underline",
};

export function ActionButton({
  url,
  payload,
  label,
  pendingLabel = "Saving…",
  confirm,
  successMessage,
  variant = "line",
}: ActionButtonProps) {
  const { pending, message, submit } = useJsonAction(url);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={`${variants[variant]} disabled:opacity-60`}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          void submit(payload, { successMessage });
        }}
      >
        {pending ? pendingLabel : label}
      </button>
      <span role="status" className={message?.tone === "error" ? "bf-error" : "text-[14px] leading-5 font-bold"}>
        {message?.text ?? ""}
      </span>
    </span>
  );
}

export function SignOutButton({
  className = "inline-flex min-h-11 items-center font-bold underline",
}: {
  className?: string;
}) {
  const { pending, message, submit } = useJsonAction("/api/retailers/auth/sign-out");
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        className={`${className} disabled:opacity-60`}
        disabled={pending}
        onClick={() => void submit({}, { refresh: false })}
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {message ? (
        <span role="status" className="bf-error">
          {message.text}
        </span>
      ) : null}
    </span>
  );
}
