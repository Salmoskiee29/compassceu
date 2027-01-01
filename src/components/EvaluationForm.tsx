"use client";

import { useActionState } from "react";
import type { EvaluationState } from "@/app/actions/learning";
import { evaluationQuestions } from "@/lib/evaluation";
import { SubmitButton } from "./ui";

export function EvaluationForm({ action }: { action: (prev: EvaluationState, formData: FormData) => Promise<EvaluationState> }) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-5">
      <p className="text-sm text-muted">1 = strongly disagree, 5 = strongly agree</p>
      {evaluationQuestions.map((q) => (
        <fieldset key={q.id} className="rounded-xl border border-line p-4 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <legend className="sr-only">{q.label}</legend>
          <p className="text-sm font-medium" aria-hidden="true">
            {q.label}
          </p>
          <div className="mt-3 flex gap-2 sm:mt-0">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-line text-sm font-semibold has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand has-focus-visible:ring-2 has-focus-visible:ring-brand"
              >
                <input type="radio" name={q.id} value={n} required className="sr-only" />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <label className="block text-sm font-medium">
        How many minutes did the course take you, including the quiz?
        <input type="number" name="minutes" min={1} max={6000} required className="input mt-1 !w-32 block" />
      </label>
      <label className="block text-sm font-medium">
        Comments (optional)
        <textarea name="comments" rows={4} maxLength={2000} className="input mt-1" />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-lg border border-red-600/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Saving…">Submit and get my certificate</SubmitButton>
    </form>
  );
}
