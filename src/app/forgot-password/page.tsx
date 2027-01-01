import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/AuthForms";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage(props: PageProps<"/forgot-password">) {
  const { error } = await props.searchParams;
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your account email and we'll send you a link."
      footer={
        <Link href="/sign-in" className="font-medium text-brand hover:underline">
          Back to sign in
        </Link>
      }
    >
      {error === "link" && (
        <p role="alert" className="mb-4 rounded-lg border border-red-600/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
          That link is invalid or has expired. Ask for a new one below.
        </p>
      )}
      <ForgotPasswordForm />
    </AuthShell>
  );
}
