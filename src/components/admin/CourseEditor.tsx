"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { createUpload, publishCourse, saveCourse, type AdminResult } from "@/app/actions/admin";
import type { CourseDraft } from "@/lib/course-draft";
import { categories, categoryNames, levels, topics, type Lesson, type QuizQuestion } from "@/lib/courses";

const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
const small = "rounded-md border border-line px-2.5 py-1 text-xs font-medium hover:bg-surface disabled:opacity-40";
const MAX_MB = 50;

export function CourseEditor({
  slug,
  code: initialCode,
  initial,
  updatedAt,
  version,
  instructors,
}: {
  slug: string;
  code: string;
  initial: CourseDraft;
  updatedAt: string;
  version: number | null;
  instructors: { id: string; name: string; credentials: string }[];
}) {
  const [d, setDraft] = useState(initial);
  const [code, setCode] = useState(initialCode);
  const [stamp, setStamp] = useState(updatedAt);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<AdminResult>();
  const [pending, start] = useTransition();

  const set = (patch: Partial<CourseDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const setLesson = (i: number, patch: Partial<Lesson>) => set({ lessons: d.lessons.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const setQuestion = (i: number, patch: Partial<QuizQuestion>) => set({ quiz: d.quiz.map((q, j) => (j === i ? { ...q, ...patch } : q)) });

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    const r = await saveCourse(slug, code, { ...d, outcomes: d.outcomes.filter((o) => o.trim()) }, stamp);
    setResult(r);
    if (r?.updatedAt) {
      setStamp(r.updatedAt);
      setDirty(false);
    }
    return Boolean(r?.ok);
  }

  const onSave = () => start(async () => void (await save()));
  const onPublish = () => {
    if (!window.confirm(version ? "Publish this as a new version? Current learners stay on the version they enrolled in." : "Publish this course and put it on sale?")) return;
    start(async () => {
      if (!(await save())) return;
      const r = await publishCourse(slug);
      setResult(r);
      if (r?.updatedAt) setStamp(r.updatedAt);
    });
  };

  return (
    <div className="mt-6 space-y-8 pb-28">
      <Section title="Details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Text label="Title" value={d.title} onChange={(title) => set({ title })} />
          <Text
            label="Course number"
            value={code}
            onChange={(v) => {
              setCode(v);
              setDirty(true);
            }}
          />
          <Select label="Main profession" value={d.category} options={categories.map((c) => [c, categoryNames[c]])} onChange={(v) => set({ category: v as CourseDraft["category"], alsoFor: d.alsoFor.filter((c) => c !== v) })} />
          <fieldset className="text-sm">
            <legend className="mb-1 font-medium">Also counts for</legend>
            <div className="flex gap-4 py-2.5">
              {categories
                .filter((c) => c !== d.category)
                .map((c) => (
                  <label key={c} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={d.alsoFor.includes(c)}
                      onChange={(e) => set({ alsoFor: e.target.checked ? [...d.alsoFor, c] : d.alsoFor.filter((x) => x !== c) })}
                    />
                    {c}
                  </label>
                ))}
            </div>
          </fieldset>
          <Select label="Topic" value={d.topic} options={topics.map((t) => [t, t])} onChange={(v) => set({ topic: v as CourseDraft["topic"] })} />
          <Select label="Level" value={d.level} options={levels.map((l) => [l, l])} onChange={(v) => set({ level: v as CourseDraft["level"] })} />
          <Num label="Contact hours" value={d.units} step={0.25} onChange={(units) => set({ units })} />
          <Num label="Price (USD, 0 = free)" value={d.price} step={0.01} onChange={(price) => set({ price })} />
          <Select
            label="Instructor / author"
            value={d.instructorId}
            options={[["", instructors.length ? "Choose…" : "Add one in Instructors first"], ...instructors.map((i): [string, string] => [i.id, [i.name, i.credentials].filter(Boolean).join(", ")])]}
            onChange={(instructorId) => set({ instructorId })}
          />
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input type="checkbox" checked={d.isNew} onChange={(e) => set({ isNew: e.target.checked })} />
            Show a NEW label
          </label>
        </div>
        <Area label="Summary" value={d.summary} rows={2} onChange={(summary) => set({ summary })} />
        <Area
          label="Learning objectives (one per line)"
          value={d.outcomes.join("\n")}
          rows={4}
          onChange={(v) => set({ outcomes: v.split("\n") })}
        />
        <Area
          label="How the contact hours were computed"
          hint="The BRN asks independent-study providers to describe this. Not shown to learners."
          value={d.hoursMethod}
          rows={2}
          onChange={(hoursMethod) => set({ hoursMethod })}
        />
      </Section>

      <Section title={`Lessons (${d.lessons.length})`}>
        <p className="text-sm text-muted">
          Formatting: <code>## Heading</code>, <code>**bold**</code>, <code>- list</code>, <code>[link text](https://…)</code>. A YouTube,
          Vimeo or uploaded MP4 link plays inside the lesson.
        </p>
        {d.lessons.map((l, i) => (
          <LessonCard
            key={l.id}
            lesson={l}
            index={i}
            count={d.lessons.length}
            onChange={(patch) => setLesson(i, patch)}
            onMove={(by) => set({ lessons: move(d.lessons, i, by) })}
            onRemove={() => window.confirm("Remove this lesson?") && set({ lessons: d.lessons.filter((_, j) => j !== i) })}
          />
        ))}
        <button type="button" className={small} onClick={() => set({ lessons: [...d.lessons, { id: newId("lesson"), title: "", body: "", minMinutes: 0 }] })}>
          + Add lesson
        </button>
      </Section>

      <Section title={`Quiz (${d.quiz.length} questions)`}>
        <div className="max-w-40">
          <Num label="Passing score (%)" value={d.passPercent} step={1} onChange={(passPercent) => set({ passPercent })} />
        </div>
        {d.quiz.map((q, i) => (
          <div key={q.id} className="space-y-3 rounded-xl border border-line p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Question {i + 1}</p>
              <button type="button" className={small} onClick={() => set({ quiz: d.quiz.filter((_, j) => j !== i) })}>
                Remove
              </button>
            </div>
            <input aria-label={`Question ${i + 1} text`} className="input" value={q.prompt} onChange={(e) => setQuestion(i, { prompt: e.target.value })} />
            <p className="text-xs text-muted">Select the circle beside the correct answer.</p>
            {q.options.map((o, j) => (
              <div key={j} className="flex items-center gap-2">
                <input type="radio" name={`answer-${q.id}`} aria-label={`Choice ${j + 1} is correct`} checked={q.answer === j} onChange={() => setQuestion(i, { answer: j })} />
                <input
                  aria-label={`Question ${i + 1} choice ${j + 1}`}
                  className="input"
                  value={o}
                  onChange={(e) => setQuestion(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })}
                />
                <button
                  type="button"
                  className={small}
                  disabled={q.options.length <= 2}
                  aria-label={`Remove choice ${j + 1}`}
                  onClick={() =>
                    setQuestion(i, {
                      options: q.options.filter((_, k) => k !== j),
                      answer: q.answer === j ? 0 : q.answer > j ? q.answer - 1 : q.answer,
                    })
                  }
                >
                  ×
                </button>
              </div>
            ))}
            {q.options.length < 8 && (
              <button type="button" className={small} onClick={() => setQuestion(i, { options: [...q.options, ""] })}>
                + Add choice
              </button>
            )}
          </div>
        ))}
        <button type="button" className={small} onClick={() => set({ quiz: [...d.quiz, { id: newId("q"), prompt: "", options: ["", "", "", ""], answer: 0 }] })}>
          + Add question
        </button>
      </Section>

      <Section title="References">
        <Area label="Sources used in this course" value={d.references} rows={6} onChange={(references) => set({ references })} />
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <button type="button" disabled={pending} onClick={onSave} className="rounded-lg border border-navy px-5 py-2 text-sm font-semibold text-navy disabled:opacity-50">
            {pending ? "Working…" : "Save draft"}
          </button>
          <button type="button" disabled={pending} onClick={onPublish} className="rounded-lg bg-navy-solid px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {version ? "Save and publish update" : "Save and publish"}
          </button>
          <Link href={`/admin/courses/${slug}/preview`} target="_blank" className="text-sm font-medium text-brand hover:underline">
            Preview saved draft
          </Link>
          <div className="text-sm" role="status">
            {result?.error ? (
              <div className="text-red-700 dark:text-red-400">
                {result.error}
                {result.problems && (
                  <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5">
                    {result.problems.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            ) : dirty ? (
              <span className="text-muted">Unsaved changes</span>
            ) : (
              result?.ok && <span className="font-medium text-green-700 dark:text-green-400">✓ {result.ok}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function move<T>(list: T[], i: number, by: number) {
  const out = [...list];
  const [item] = out.splice(i, 1);
  out.splice(i + by, 0, item);
  return out;
}

function LessonCard({
  lesson: l,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  lesson: Lesson;
  index: number;
  count: number;
  onChange: (patch: Partial<Lesson>) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(l.body);
  const [upload, setUpload] = useState("");

  useEffect(() => {
    latest.current = l.body;
  }, [l.body]);

  async function onFile(file: File) {
    if (file.size > MAX_MB * 1024 * 1024) return setUpload(`That file is over ${MAX_MB} MB. For long videos, use a YouTube or Vimeo link.`);
    setUpload("Uploading…");
    try {
      const target = await createUpload(file.type);
      if ("error" in target) return setUpload(target.error);
      const res = await fetch(target.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!res.ok) return setUpload("The upload failed. Please try again.");
      const name = file.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "");
      const md = `${file.type.startsWith("image/") ? "!" : ""}[${name}](${target.publicUrl})`;
      const at = box.current?.selectionStart ?? latest.current.length;
      onChange({ body: `${latest.current.slice(0, at)}\n\n${md}\n\n${latest.current.slice(at)}` });
      setUpload(file.type.startsWith("image/") ? "Added. Replace the text in [brackets] with a description of the image." : "Added.");
    } catch {
      setUpload("The upload failed. Please try again.");
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Lesson {index + 1}</p>
        <div className="flex gap-2">
          <button type="button" className={small} disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up">
            ↑
          </button>
          <button type="button" className={small} disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move down">
            ↓
          </button>
          <button type="button" className={small} onClick={onRemove}>
            Remove
          </button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Text label="Title" value={l.title} onChange={(title) => onChange({ title })} />
        <Num label="Minimum minutes" value={l.minMinutes} step={1} onChange={(minMinutes) => onChange({ minMinutes })} />
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Text</span>
        <textarea ref={box} className="input font-mono" rows={12} value={l.body} onChange={(e) => onChange({ body: e.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className={`${small} cursor-pointer`}>
          + Image, PDF or video
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,video/mp4"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void onFile(f);
            }}
          />
        </label>
        {upload && <span role="status" className="text-muted">{upload}</span>}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="border-b border-line pb-2 font-display text-lg font-bold text-navy">{title}</h2>
      {children}
    </section>
  );
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Keeps the raw text while typing, so "1." or an empty box isn't rewritten mid-edit. */
function Num({ label, value, step, onChange }: { label: string; value: number; step: number; onChange: (v: number) => void }) {
  const [raw, setRaw] = useState(String(value));
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input
        className="input"
        type="number"
        min={0}
        step={step}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          onChange(Number(e.target.value) || 0);
        }}
      />
    </label>
  );
}

function Area({ label, hint, value, rows, onChange }: { label: string; hint?: string; value: string; rows: number; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}
