"use client";

import { useFormStatus } from "react-dom";

/** Submit button for admin action forms, with an optional "Are you sure?" prompt. */
export function ConfirmSubmit({
  children,
  confirmText,
  tone = "default",
}: {
  children: React.ReactNode;
  confirmText?: string;
  tone?: "default" | "danger";
}) {
  const { pending } = useFormStatus();
  const color =
    tone === "danger"
      ? "border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
      : "border-line text-foreground hover:bg-surface";
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
      className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${color}`}
    >
      {pending ? "Saving…" : children}
    </button>
  );
}
