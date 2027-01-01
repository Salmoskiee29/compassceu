"use client";

import { revokeCertificate } from "@/app/actions/admin";

export function CertificateAction({ id }: { id: string }) {
  return (
    <form
      action={async (formData) => {
        const reason = window.prompt("Why is this certificate being revoked? This can't be undone here.");
        if (!reason?.trim()) return;
        formData.set("reason", reason);
        await revokeCertificate(id, formData);
      }}
    >
      <button type="submit" className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950">
        Revoke
      </button>
    </form>
  );
}
