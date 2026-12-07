"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/retailers/fields";
import { messageFor, useJsonAction } from "@/components/retailers/use-json-action";
import { LEAD_STAGES, LIMITS, RESOURCE_KINDS, SUPPORT_STATUSES, type Option } from "@/lib/retail/constants";

const admin = (action: string) => `/api/admin/retailers/${action}`;

function Status({ message }: { message: { tone: "ok" | "error"; text: string } | null }) {
  return (
    <p role="status" className={message?.tone === "error" ? "bf-error" : "font-bold"}>
      {message?.text ?? ""}
    </p>
  );
}

function Submit({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="btn-ink disabled:opacity-60" disabled={pending}>
      {pending ? "Saving…" : children}
    </button>
  );
}

export function InquiryStageForm({ id, stage, nextAction }: { id: string; stage: string; nextAction: string | null }) {
  const [values, setValues] = useState({
    stage: stage === "approved" ? "" : stage,
    nextAction: nextAction ?? "",
    contacted: false,
  });
  const action = useJsonAction(admin("inquiry.update"));
  const stages = LEAD_STAGES.filter((item) => item.id !== "approved");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await action.submit(
      {
        id,
        ...(values.stage ? { stage: values.stage } : {}),
        nextAction: values.nextAction,
        ...(values.contacted ? { lastContacted: "now" } : {}),
      },
      { successMessage: "Saved." },
    );
    if (saved) setValues((current) => ({ ...current, contacted: false }));
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4" aria-busy={action.pending}>
      <SelectField
        id="stage"
        label="Stage"
        options={stages}
        placeholder={stage === "approved" ? "Approved" : "Choose a stage"}
        value={values.stage}
        onChange={(event) => setValues({ ...values, stage: event.target.value })}
        error={action.errors.stage}
        disabled={action.pending}
        hint="Use Approve below to approve and create the business."
      />
      <TextField
        id="nextAction"
        label="Next action"
        maxLength={LIMITS.title}
        value={values.nextAction}
        onChange={(event) => setValues({ ...values, nextAction: event.target.value })}
        error={action.errors.nextAction}
        disabled={action.pending}
        optional
      />
      <Checkbox
        id="contacted"
        label="Mark as contacted today"
        checked={values.contacted}
        onChange={(contacted) => setValues({ ...values, contacted })}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Save</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

export function NoteForm({ subjectType, subjectId }: { subjectType: "inquiry" | "business"; subjectId: string }) {
  const [body, setBody] = useState("");
  const action = useJsonAction(admin("note.create"));
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await action.submit({ subjectType, subjectId, body }, { successMessage: "Note added." })) setBody("");
  }
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4" aria-busy={action.pending}>
      <TextArea
        id={`note-${subjectId}`}
        label="Internal note"
        hint="Only admins can see notes."
        maxLength={LIMITS.notes}
        rows={3}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        error={action.errors.body}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Add note</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

type ApproveFormProps = {
  id: string;
  email: string;
  firstName: string;
  linkedBusinessId: string | null;
  candidates: Option[];
};

export function ApproveForm({ id, email, firstName, linkedBusinessId, candidates }: ApproveFormProps) {
  const [values, setValues] = useState({ send: true, email, firstName, businessId: "" });
  const action = useJsonAction(admin("inquiry.approve"));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = linkedBusinessId
      ? "the linked business"
      : values.businessId
        ? "the selected existing business"
        : "a new business";
    if (
      !window.confirm(
        `Approve and attach to ${target}${values.send ? `, then email an invitation to ${values.email}` : ""}?`,
      )
    )
      return;
    await action.submit(
      {
        id,
        send: values.send,
        ...(values.businessId && !linkedBusinessId ? { businessId: values.businessId } : {}),
        ...(values.send ? { email: values.email, firstName: values.firstName } : {}),
      },
      { successMessage: values.send ? "Approved. Invitation queued — check Notifications for delivery." : "Approved." },
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4" aria-busy={action.pending}>
      {linkedBusinessId ? (
        <p className="text-[16px] leading-[22px]">
          Linked to an existing business. Approving won&apos;t create another.
        </p>
      ) : candidates.length ? (
        <SelectField
          id="approve-business"
          label="Attach to existing business"
          options={candidates}
          placeholder="No — create a new business"
          value={values.businessId}
          onChange={(event) => setValues({ ...values, businessId: event.target.value })}
          disabled={action.pending}
          hint="Possible matches by email or name. Pick one to avoid a duplicate business."
          optional
        />
      ) : null}
      <Checkbox
        id="approve-send"
        label="Send a portal invitation"
        checked={values.send}
        onChange={(send) => setValues({ ...values, send })}
        disabled={action.pending}
      />
      {values.send ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="approve-firstName"
            label="First name"
            value={values.firstName}
            onChange={(event) => setValues({ ...values, firstName: event.target.value })}
            error={action.errors.firstName}
            disabled={action.pending}
          />
          <TextField
            id="approve-email"
            label="Invite email"
            type="email"
            value={values.email}
            onChange={(event) => setValues({ ...values, email: event.target.value })}
            error={action.errors.email}
            disabled={action.pending}
          />
        </div>
      ) : null}
      <p className="text-[14px] leading-5">
        Approval never means the business stocks Berry Fuse. Mark stockists on the business page after verified stock.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Approve</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

export function LinkBusinessForm({ id, candidates }: { id: string; candidates: Option[] }) {
  const [businessId, setBusinessId] = useState("");
  const action = useJsonAction(admin("inquiry.link"));
  if (!candidates.length) return null;
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void action.submit({ id, businessId }, { successMessage: "Linked." });
      }}
    >
      <SelectField
        id="link-business"
        label="Link to an existing business"
        options={candidates}
        value={businessId}
        onChange={(event) => setBusinessId(event.target.value)}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Link</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

export function InvitationForm({
  businessId,
  email = "",
  firstName = "",
}: {
  businessId: string;
  email?: string;
  firstName?: string;
}) {
  const [values, setValues] = useState({ email, firstName });
  const action = useJsonAction(admin("invitation.send"));
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !window.confirm(
        `Email a new invitation to ${values.email}? Any earlier pending invitation for this address stops working.`,
      )
    )
      return;
    await action.submit(
      { businessId, ...values },
      { successMessage: "Invitation queued. Check Notifications for delivery." },
    );
  }
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4" aria-busy={action.pending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="invite-firstName"
          label="First name"
          value={values.firstName}
          onChange={(event) => setValues({ ...values, firstName: event.target.value })}
          error={action.errors.firstName}
          disabled={action.pending}
        />
        <TextField
          id="invite-email"
          label="Email"
          type="email"
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
          error={action.errors.email}
          disabled={action.pending}
        />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Send invitation</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

export function BusinessStatusForm({
  id,
  status,
  stockistStatus,
}: {
  id: string;
  status: string;
  stockistStatus: string;
}) {
  const [values, setValues] = useState({ status, stockistStatus });
  const action = useJsonAction(admin("business.update"));
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      values.status !== status &&
      !window.confirm(`Change business status to ${values.status}? Partners lose access unless it's active.`)
    )
      return;
    await action.submit({ id, ...values }, { successMessage: "Saved." });
  }
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" aria-busy={action.pending}>
      <SelectField
        id="business-status"
        label="Account status"
        options={[
          { id: "active", label: "Active" },
          { id: "suspended", label: "Suspended" },
          { id: "archived", label: "Archived" },
        ]}
        value={values.status}
        onChange={(event) => setValues({ ...values, status: event.target.value })}
        disabled={action.pending}
      />
      <SelectField
        id="business-stockist"
        label="Stockist"
        options={[
          { id: "none", label: "Not a stockist" },
          { id: "active", label: "Verified stockist" },
        ]}
        value={values.stockistStatus}
        onChange={(event) => setValues({ ...values, stockistStatus: event.target.value })}
        disabled={action.pending}
        hint="Only after verified stock. Nothing is published."
      />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <Submit pending={action.pending}>Save</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

export function SampleTransitionForm({ id, allowed }: { id: string; allowed: Option[] }) {
  const [values, setValues] = useState({
    status: "",
    note: "",
    handoff: "",
    carrier: "",
    trackingNumber: "",
    trackingUrl: "",
  });
  const action = useJsonAction(admin("sample.transition"));
  if (!allowed.length) return <p className="text-[14px] leading-5">No further changes.</p>;
  const set = (name: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues({ ...values, [name]: event.target.value });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: Record<string, string> = { id, status: values.status };
    for (const key of ["note", "handoff", "carrier", "trackingNumber", "trackingUrl"] as const)
      if (values[key]) payload[key] = values[key];
    if (await action.submit(payload, { successMessage: "Updated." }))
      setValues({ status: "", note: "", handoff: "", carrier: "", trackingNumber: "", trackingUrl: "" });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-3" aria-busy={action.pending}>
      <SelectField
        id={`sample-${id}-status`}
        label="Move to"
        options={allowed}
        value={values.status}
        onChange={set("status")}
        error={action.errors.status}
        disabled={action.pending}
      />
      {values.status === "shipped" ? (
        <>
          <SelectField
            id={`sample-${id}-handoff`}
            label="How"
            options={[
              { id: "carrier", label: "Carrier" },
              { id: "local", label: "Local hand-off" },
            ]}
            value={values.handoff}
            onChange={set("handoff")}
            error={action.errors.handoff}
            disabled={action.pending}
          />
          {values.handoff === "carrier" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField
                id={`sample-${id}-carrier`}
                label="Carrier"
                value={values.carrier}
                onChange={set("carrier")}
                error={action.errors.carrier}
                disabled={action.pending}
                optional
              />
              <TextField
                id={`sample-${id}-trackingNumber`}
                label="Tracking number"
                value={values.trackingNumber}
                onChange={set("trackingNumber")}
                error={action.errors.trackingNumber}
                disabled={action.pending}
                optional
              />
              <TextField
                id={`sample-${id}-trackingUrl`}
                label="Tracking link"
                type="url"
                value={values.trackingUrl}
                onChange={set("trackingUrl")}
                error={action.errors.trackingUrl}
                disabled={action.pending}
                optional
              />
            </div>
          ) : null}
        </>
      ) : null}
      <TextField
        id={`sample-${id}-note`}
        label="Note for history"
        value={values.note}
        onChange={set("note")}
        error={action.errors.note}
        disabled={action.pending}
        optional
      />
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Update</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

export function SupportStatusForm({ id, status }: { id: string; status: string }) {
  const [value, setValue] = useState(status);
  const action = useJsonAction(admin("support.update"));
  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void action.submit({ id, status: value }, { successMessage: "Saved." });
      }}
    >
      <SelectField
        id={`support-${id}`}
        label="Status"
        options={SUPPORT_STATUSES}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={action.pending}
      />
      <Submit pending={action.pending}>Save</Submit>
      <Status message={action.message} />
    </form>
  );
}

type AnnouncementFormProps = { id?: string; title?: string; body?: string };

export function AnnouncementForm({ id, title = "", body = "" }: AnnouncementFormProps) {
  const [values, setValues] = useState({ title, body });
  const action = useJsonAction(admin(id ? "announcement.update" : "announcement.create"));
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await action.submit(
      { ...(id ? { id } : {}), ...values },
      { successMessage: id ? "Saved." : "Draft created. Publish it when ready." },
    );
    if (saved && !id) setValues({ title: "", body: "" });
  }
  const prefix = id ? `ann-${id}` : "ann-new";
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4" aria-busy={action.pending}>
      <TextField
        id={`${prefix}-title`}
        label="Title"
        maxLength={LIMITS.title}
        value={values.title}
        onChange={(event) => setValues({ ...values, title: event.target.value })}
        error={action.errors.title}
        disabled={action.pending}
      />
      <TextArea
        id={`${prefix}-body`}
        label="Announcement"
        hint="Plain text. Leave a blank line between paragraphs. Avoid promising dates, pricing or availability."
        maxLength={LIMITS.announcement}
        rows={8}
        value={values.body}
        onChange={(event) => setValues({ ...values, body: event.target.value })}
        error={action.errors.body}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>{id ? "Save changes" : "Save draft"}</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}

type ResourceValues = { title: string; description: string; kind: string; usage: string; isConcept: boolean };

function ResourceMetaFields({
  prefix,
  values,
  onChange,
  errors,
  disabled,
}: {
  prefix: string;
  values: ResourceValues;
  onChange: (next: ResourceValues) => void;
  errors: Record<string, string>;
  disabled: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        id={`${prefix}-title`}
        label="Title"
        maxLength={LIMITS.title}
        value={values.title}
        onChange={(event) => onChange({ ...values, title: event.target.value })}
        error={errors.title}
        disabled={disabled}
      />
      <SelectField
        id={`${prefix}-kind`}
        label="Type"
        options={RESOURCE_KINDS}
        value={values.kind}
        onChange={(event) => onChange({ ...values, kind: event.target.value })}
        error={errors.kind}
        disabled={disabled}
      />
      <TextArea
        id={`${prefix}-description`}
        label="Description"
        rows={2}
        maxLength={LIMITS.notes}
        value={values.description}
        onChange={(event) => onChange({ ...values, description: event.target.value })}
        error={errors.description}
        disabled={disabled}
        optional
        className="sm:col-span-2"
      />
      <TextArea
        id={`${prefix}-usage`}
        label="Usage terms"
        hint="How partners may use this file."
        rows={3}
        maxLength={LIMITS.notes}
        value={values.usage}
        onChange={(event) => onChange({ ...values, usage: event.target.value })}
        error={errors.usage}
        disabled={disabled}
        className="sm:col-span-2"
      />
      <Checkbox
        id={`${prefix}-isConcept`}
        label="Shows a concept product (adds a Concept label)"
        checked={values.isConcept}
        onChange={(isConcept) => onChange({ ...values, isConcept })}
        disabled={disabled}
        className="sm:col-span-2"
      />
    </div>
  );
}

const EMPTY_RESOURCE: ResourceValues = {
  title: "",
  description: "",
  kind: "product-imagery",
  usage: "",
  isConcept: true,
};

/** Multipart upload. The server checks the bytes, not the file name or browser type. */
export function ResourceUploadForm({ replaceId, initial }: { replaceId?: string; initial?: ResourceValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ResourceValues>(initial ?? EMPTY_RESOURCE);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const prefix = replaceId ? `res-${replaceId}` : "res-new";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setErrors({ file: "Choose a PNG, JPEG, WebP or PDF file." });
      return;
    }
    const form = new FormData();
    form.set("title", values.title);
    form.set("description", values.description);
    form.set("kind", values.kind);
    form.set("usage", values.usage);
    form.set("isConcept", values.isConcept ? "true" : "false");
    if (replaceId) form.set("replaceId", replaceId);
    form.set("file", file);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/retailers/resources/upload", {
        method: "POST",
        body: form,
        credentials: "same-origin",
      });
      const body = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        errors?: Record<string, string>;
        message?: string;
        version?: number;
      };
      if (body.ok) {
        setErrors({});
        setMessage({
          tone: "ok",
          text: replaceId ? `Replaced. Now version ${body.version}.` : "Uploaded as a draft. Publish it when ready.",
        });
        if (!replaceId) setValues(EMPTY_RESOURCE);
        if (fileRef.current) fileRef.current.value = "";
        router.refresh();
      } else {
        setErrors(body.errors ?? {});
        setMessage({ tone: "error", text: messageFor({ status: response.status, body }) });
      }
    } catch {
      setMessage({ tone: "error", text: "Upload failed. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4" aria-busy={pending}>
      <ResourceMetaFields prefix={prefix} values={values} onChange={setValues} errors={errors} disabled={pending} />
      <div>
        <label htmlFor={`${prefix}-file`} className="block text-[16px] leading-[22px] font-bold">
          {replaceId ? "Replacement file" : "File"}
        </label>
        <p id={`${prefix}-file-hint`} className="mt-1 text-[14px] leading-5">
          PNG, JPEG, WebP or PDF up to 15 MB. SVG, HTML and PDFs with scripts are rejected.
        </p>
        <input
          ref={fileRef}
          id={`${prefix}-file`}
          name="file"
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          aria-describedby={`${prefix}-file-hint${errors.file ? ` ${prefix}-file-error` : ""}`}
          aria-invalid={errors.file ? true : undefined}
          disabled={pending}
          className="mt-2 block min-h-11 text-[16px]"
        />
        {errors.file ? (
          <p id={`${prefix}-file-error`} className="bf-error mt-2">
            {errors.file}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-ink disabled:opacity-60" disabled={pending}>
          {pending ? "Uploading…" : replaceId ? "Replace file" : "Upload draft"}
        </button>
        <Status message={message} />
      </div>
    </form>
  );
}

export function ResourceEditForm({ id, initial }: { id: string; initial: ResourceValues }) {
  const [values, setValues] = useState(initial);
  const action = useJsonAction(admin("resource.update"));
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void action.submit({ id, ...values }, { successMessage: "Saved." });
      }}
    >
      <ResourceMetaFields
        prefix={`edit-${id}`}
        values={values}
        onChange={setValues}
        errors={action.errors}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Submit pending={action.pending}>Save details</Submit>
        <Status message={action.message} />
      </div>
    </form>
  );
}
