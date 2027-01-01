/** Course evaluation shown after the quiz. Answers are 1 (strongly disagree) to 5 (strongly agree). */
export const evaluationQuestions = [
  { id: "objectives", label: "The course met its learning objectives." },
  { id: "relevant", label: "The content is relevant to my practice." },
  { id: "current", label: "The content is accurate and up to date." },
  { id: "clear", label: "The lessons were clear and easy to follow." },
  { id: "instructor", label: "The author showed good knowledge of the subject." },
  { id: "unbiased", label: "The course was free of commercial bias." },
] as const;
