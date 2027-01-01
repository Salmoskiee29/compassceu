"use client";

import { useActionState, useEffect, useState } from "react";
import type { LessonState } from "@/app/actions/learning";
import { SubmitButton } from "./ui";

const BEAT = 30;

/** "Mark complete" button. Also reports reading time while the tab is visible. */
export function CompleteLesson({
  slug,
  lessonId,
  label,
  done,
  minSeconds,
  secondsSpent,
  action,
}: {
  slug: string;
  lessonId: string;
  label: string;
  done: boolean;
  minSeconds: number;
  secondsSpent: number;
  action: (prev: LessonState) => Promise<LessonState>;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const [spent, setSpent] = useState(secondsSpent);

  useEffect(() => {
    if (done) return;
    const beat = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/lesson-time", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, lesson: lessonId }),
        });
        if (res.ok) setSpent((await res.json()).seconds);
      } catch {
        // Offline for a moment: the next beat catches up.
      }
    };
    const timer = setInterval(beat, BEAT * 1000);
    return () => clearInterval(timer);
  }, [slug, lessonId, done]);

  const left = done ? 0 : Math.max(0, minSeconds - spent);
  return (
    <form action={formAction} className="text-right">
      <SubmitButton pendingLabel="Saving…">{label}</SubmitButton>
      {left > 0 && !state?.error && (
        <p className="mt-2 text-xs text-muted">
          Minimum reading time: about {Math.ceil(left / 60)} more minute{left > 60 ? "s" : ""}
        </p>
      )}
      {state?.error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
