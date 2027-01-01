import type { Metadata } from "next";
import { signOut } from "@/app/actions/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { adminLoginRequired } from "@/lib/admin-access";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin | CompassCEU" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:flex lg:gap-8">
      <aside className="mb-6 shrink-0 lg:mb-0 lg:w-52">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted">CompassCEU Admin</p>
        <AdminNav />
        {adminLoginRequired && (
          <form action={signOut} className="mt-4 border-t border-line pt-3">
            <button type="submit" className="px-3 text-sm text-muted hover:text-foreground">
              Sign out
            </button>
          </form>
        )}
      </aside>

      <div className="min-w-0 flex-1">
        {!adminLoginRequired && (
          <p className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            Admin is open without login (development mode). Production still requires an admin sign-in.
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
