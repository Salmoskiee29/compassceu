import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { requireUser } from "@/lib/auth";
import { courseTitles } from "@/lib/catalog";
import { hoursLabel } from "@/lib/courses";
import { CERT_COLUMNS, type Certificate, formatDate } from "@/lib/learning";
import { siteOrigin } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Certificate" };

export default async function CertificatePage(props: PageProps<"/certificates/[id]">) {
  const { id } = await props.params;
  await requireUser(`/certificates/${id}`);

  // RLS: learners can only load their own certificates.
  const supabase = await createClient();
  const { data } = await supabase
    .from("certificates")
    .select(CERT_COLUMNS)
    .eq("id", id.toUpperCase())
    .maybeSingle();
  const cert = data as Certificate | null;
  if (!cert) notFound();

  const courseTitle = cert.course_title ?? (await courseTitles())(cert.course_slug);

  if (cert.revoked_at) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-navy">This certificate is no longer valid</h1>
        <p className="mt-3 text-muted">
          {cert.id} for {courseTitle} was revoked on {formatDate(cert.revoked_at)}.
        </p>
        <Link href="/contact" className="mt-6 inline-block font-medium text-brand hover:underline">
          Contact support
        </Link>
      </div>
    );
  }

  const verifyAt = `${(await siteOrigin()).replace(/^https?:\/\//, "")}/verify`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 print:max-w-none print:p-0">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link href="/dashboard" className="text-sm font-medium text-brand hover:underline">
          ← My Courses
        </Link>
        <PrintButton />
      </div>

      <div className="theme-light rounded-2xl border-8 border-double border-[#c9973f]/60 bg-white p-8 text-center shadow-lg sm:p-14 print:rounded-none print:shadow-none">
        <Image
          src="/images/compassceu-logo.png"
          alt="CompassCEU Continuing Education"
          width={900}
          height={271}
          className="mx-auto h-16 w-auto sm:h-20"
        />
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.3em] text-[#1d4ed8]">Certificate of Completion</p>
        <p className="mt-6 text-sm text-[#5b6474]">This certifies that</p>
        <p className="mt-2 font-display text-3xl font-extrabold text-[#0b1a4a] sm:text-4xl">{cert.holder_name}</p>
        {cert.license_number && <p className="mt-1 text-sm text-[#5b6474]">License no. {cert.license_number}</p>}
        <p className="mt-6 text-sm text-[#5b6474]">has successfully completed</p>
        <p className="mt-2 font-display text-2xl font-bold text-[#a8742a]">{courseTitle}</p>
        <p className="mt-2 text-sm text-[#0f172a]">
          {hoursLabel(Number(cert.ceus))} · online self-study
        </p>

        <dl className="mx-auto mt-10 grid max-w-xl gap-4 border-t border-[#e3e7ee] pt-6 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-[#5b6474]">Date completed</dt>
            <dd className="font-medium text-[#0f172a]">{formatDate(cert.issued_at)}</dd>
          </div>
          <div>
            <dt className="text-[#5b6474]">Certificate ID</dt>
            <dd className="font-mono font-medium text-[#0f172a]">{cert.id}</dd>
          </div>
          <div>
            <dt className="text-[#5b6474]">Instructor</dt>
            <dd className="font-medium text-[#0f172a]">
              {cert.instructor_name || "—"}
            </dd>
          </div>
        </dl>
        {cert.provider_line ? (
          <p className="mx-auto mt-6 max-w-2xl text-sm font-medium text-[#0f172a]">
            {cert.provider_name}. {cert.provider_line}
          </p>
        ) : (
          <p className="mx-auto mt-6 max-w-xl rounded-lg border border-amber-500 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">
            Provider approval pending. Not valid for license or certificate renewal.
          </p>
        )}
        <p className="mt-4 text-xs text-[#5b6474]">
          Keep this document for at least 4 years after completing the course.
          <br />
          Verify it at {verifyAt} using the ID above.
        </p>
      </div>
    </div>
  );
}
