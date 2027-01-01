// Course types and small helpers. Safe to import from Client Components.
// The data itself lives in Supabase (see src/lib/catalog.ts).

// Home health aides (HHA) are left out on purpose: the CDPH renewal form (CDPH 283C)
// says HHAs may not complete CEUs online.
export type Category = "RN" | "LVN" | "CNA";

export const categories: Category[] = ["RN", "LVN", "CNA"];

export const categoryNames: Record<Category, string> = {
  RN: "Registered Nurses",
  LVN: "Licensed Vocational Nurses",
  CNA: "Certified Nursing Assistants",
};

export const topics = [
  "California Essentials",
  "Infection Control",
  "Patient Safety",
  "Pharmacology",
  "Pain Management",
  "Mental Health",
  "Geriatrics & Dementia",
  "Wound & Skin Care",
  "Critical & Acute Care",
  "Professional Practice",
] as const;
export type Topic = (typeof topics)[number];

export const levels = ["Beginner", "Intermediate", "Advanced"] as const;
export type Level = (typeof levels)[number];

export type Course = {
  /** Short catalog number shown in the course list. */
  code: string;
  slug: string;
  topic: Topic;
  isNew?: boolean;
  /** Other professions this course also counts for (besides `category`). */
  alsoFor?: Category[];
  title: string;
  category: Category;
  /** Contact hours. */
  units: number;
  level: Level;
  /** Price in US dollars. 0 = free. */
  price: number;
  instructor: string;
  summary: string;
  outcomes: string[];
  /** Lesson titles. */
  modules: string[];
  version: number;
  status: "published" | "archived" | "draft";
};

export type Lesson = {
  id: string;
  title: string;
  /** Markdown. */
  body: string;
  /** Minimum reading time before the lesson can be completed. 0 = none. */
  minMinutes: number;
};
export type QuizQuestion = { id: string; prompt: string; options: string[]; answer: number };
export type PublicQuizQuestion = Omit<QuizQuestion, "answer">;

/** One published version, including lessons and quiz answers. Server only. */
export type CourseContent = Course & {
  lessons: Lesson[];
  quiz: QuizQuestion[];
  passPercent: number;
  references: string;
  hoursMethod: string;
  instructorCredentials: string;
  instructorBio: string;
};

export const countsFor = (c: Pick<Course, "category" | "alsoFor">, p: Category) =>
  c.category === p || Boolean(c.alsoFor?.includes(p));

export const hoursLabel = (n: number) => `${n} contact hour${n === 1 ? "" : "s"}`;

/** Correct answers needed to pass a quiz with `total` questions. */
export const requiredCorrect = (total: number, passPercent: number) => Math.ceil((total * passPercent) / 100);

export function formatPrice(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
