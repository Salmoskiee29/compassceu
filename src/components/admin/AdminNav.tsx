"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/launch", label: "Launch checklist" },
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/instructors", label: "Instructors" },
  { href: "/admin/offers", label: "Offers" },
  { href: "/admin/learners", label: "Learners" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/enrollments", label: "Enrollments" },
  { href: "/admin/certificates", label: "Certificates" },
  { href: "/admin/evaluations", label: "Evaluations" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map((item) => {
        const active =
          item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
              active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface hover:text-foreground"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
