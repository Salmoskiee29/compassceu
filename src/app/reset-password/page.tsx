import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/AuthForms";
import { AuthShell } from "@/components/AuthShell";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password" };

// Reached from the emailed link (which signs the learner in) or from Account.
export default async function ResetPasswordPage() {
  const user = await requireUser("/reset-password");
  return (
    <AuthShell title="Choose a new password" subtitle={`For ${user.email}`}>
      <NewPasswordForm />
    </AuthShell>
  );
}
