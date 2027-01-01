// The editable form of a course. Shared by the admin editor (browser) and the
// server, which always re-parses what the browser sends.
import { categories, levels, topics, type Category, type Lesson, type Level, type QuizQuestion, type Topic } from "./courses";

export type CourseDraft = {
  title: string;
  category: Category;
  alsoFor: Category[];
  topic: Topic;
  units: number;
  level: Level;
  price: number;
  isNew: boolean;
  summary: string;
  outcomes: string[];
  instructorId: string;
  passPercent: number;
  hoursMethod: string;
  references: string;
  lessons: Lesson[];
  quiz: QuizQuestion[];
};

/** Marks lesson text that still has to be replaced. Checked before publishing. */
export const SAMPLE_MARKER = "[SAMPLE]";

export function emptyDraft(title = ""): CourseDraft {
  return {
    title,
    category: "RN",
    alsoFor: [],
    topic: topics[0],
    units: 1,
    level: "Beginner",
    price: 0,
    isNew: false,
    summary: "",
    outcomes: [],
    instructorId: "",
    passPercent: 70,
    hoursMethod: "",
    references: "",
    lessons: [],
    quiz: [],
  };
}

const str = (v: unknown, max = 500) => (typeof v === "string" ? v : "").slice(0, max);
const line = (v: unknown, max = 500) => str(v, max).replace(/\s+/g, " ").trim();
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "string" && v.trim() === "" ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const pick = <T extends string>(v: unknown, list: readonly T[]) => list.find((x) => x === v) ?? list[0];
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
const id = (v: unknown, fallback: string) => (/^[a-z0-9-]{1,40}$/.test(String(v)) ? String(v) : fallback);

export function parseDraft(input: unknown): CourseDraft {
  const d = obj(input);
  const category = pick(d.category, categories);
  return {
    title: line(d.title, 200),
    category,
    alsoFor: categories.filter((c) => c !== category && arr(d.alsoFor).includes(c)),
    topic: pick(d.topic, topics),
    units: Math.round(num(d.units, 0, 100, 0) * 100) / 100,
    level: pick(d.level, levels),
    price: Math.round(num(d.price, 0, 10000, 0) * 100) / 100,
    isNew: d.isNew === true,
    summary: line(d.summary, 1000),
    outcomes: arr(d.outcomes).map((o) => line(o, 300)).filter(Boolean).slice(0, 30),
    instructorId: str(d.instructorId, 40),
    passPercent: Math.round(num(d.passPercent, 1, 100, 70)),
    hoursMethod: str(d.hoursMethod, 2000).trim(),
    references: str(d.references, 30000).trim(),
    lessons: arr(d.lessons).slice(0, 100).map((l, i) => {
      const o = obj(l);
      return {
        id: id(o.id, `lesson-${i + 1}`),
        title: line(o.title, 200),
        body: str(o.body, 200000),
        minMinutes: num(o.minMinutes, 0, 600, 0),
      };
    }),
    quiz: arr(d.quiz).slice(0, 200).map((q, i) => {
      const o = obj(q);
      const options = arr(o.options).map((x) => line(x, 500)).slice(0, 8);
      return {
        id: id(o.id, `q${i + 1}`),
        prompt: line(o.prompt, 1000),
        options,
        answer: Math.round(num(o.answer, 0, Math.max(0, options.length - 1), 0)),
      };
    }),
  };
}

/** What still has to be fixed before this course can be published. */
export function publishProblems(d: CourseDraft, hasInstructor: boolean): string[] {
  const out: string[] = [];
  if (!d.title) out.push("Add a title.");
  if (!d.summary) out.push("Add a summary.");
  if (d.units <= 0) out.push("Contact hours must be more than 0.");
  if (!d.hoursMethod) out.push("Explain how the contact hours were computed.");
  if (d.outcomes.length === 0) out.push("Add at least one learning objective.");
  if (!hasInstructor) out.push("Choose an instructor.");
  if (!d.references) out.push("Add references.");
  if (d.lessons.length === 0) out.push("Add at least one lesson.");
  if (new Set(d.lessons.map((l) => l.id)).size !== d.lessons.length) out.push("Two lessons share the same ID. Remove and re-add one.");
  if (new Set(d.quiz.map((q) => q.id)).size !== d.quiz.length) out.push("Two questions share the same ID. Remove and re-add one.");
  d.lessons.forEach((l, i) => {
    if (!l.title || !l.body.trim()) out.push(`Lesson ${i + 1} needs a title and text.`);
    else if (l.body.includes(SAMPLE_MARKER)) out.push(`Lesson ${i + 1} still has sample text (${SAMPLE_MARKER}).`);
  });
  if (d.quiz.length === 0) out.push("Add at least one quiz question.");
  d.quiz.forEach((q, i) => {
    if (!q.prompt) out.push(`Question ${i + 1} has no text.`);
    if (q.options.length < 2 || q.options.some((o) => !o)) out.push(`Question ${i + 1} needs at least 2 filled-in choices.`);
    else if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) out.push(`Question ${i + 1} has duplicate choices.`);
  });
  return out;
}
