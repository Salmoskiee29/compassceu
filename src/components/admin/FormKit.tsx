"use client";

import { startTransition, useActionState } from "react";
import type { AdminResult } from "@/app/actions/admin";
import { SubmitButton } from "@/components/ui";

/** Labelled input for admin forms. */
export function AdminField({
  label,
  name,
  defaultValue,
  type = "text",
  hint,
  rows,
  ...rest
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  hint?: string;
  rows?: number;
  step?: string;
  min?: number;
  required?: boolean;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      {rows ? (
        <textarea name={name} rows={rows} defaultValue={defaultValue ?? ""} className="input" />
      ) : (
        <input name={name} type={type} defaultValue={defaultValue ?? ""} className="input" {...rest} />
      )}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function AdminCheck({ label, name, defaultChecked, value }: { label: React.ReactNode; name: string; defaultChecked?: boolean; value?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="mt-1" />
      <span>{label}</span>
    </label>
  );
}

/** Form that shows the action's success or error message. Values stay as typed. */
export function AdminForm({
  action,
  children,
  submit = "Save",
  className = "space-y-4",
}: {
  action: (prev: AdminResult, formData: FormData) => Promise<AdminResult>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form
      className={className}
      onSubmit={(e) => {
        // Submitting this way (instead of action=) keeps the fields filled in after an error.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Saving…" className="!px-5 !py-2.5 text-sm">
          {pending ? "Saving…" : submit}
        </SubmitButton>
        {state?.error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.error}
          </p>
        )}
        {state?.ok && !pending && (
          <p role="status" className="text-sm font-medium text-green-700 dark:text-green-400">
            ✓ {state.ok}
          </p>
        )}
      </div>
    </form>
  );
}
