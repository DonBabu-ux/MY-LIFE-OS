import { z } from "zod";

export const aiModeSchema = z.enum(["local", "online", "automatic"]);

export const aiTaskKindSchema = z.enum([
  "summarize",
  "humanize",
  "rewrite",
  "simplify",
  "expand",
  "proofread",
  "explain",
  "outline",
  "study_notes",
  "questions",
  "flashcards",
  "lecture_notes",
  "concepts",
  "definitions",
  "examples",
  "practice_exam",
  "document_analysis",
]);

export const pdfBlockSchema = z.object({
  text: z.string(),
  heading: z.boolean().optional(),
  pageBreak: z.boolean().optional(),
});

export const textTaskInputSchema = z.object({
  task: aiTaskKindSchema,
  input: z.string().trim().min(1),
  sourceKind: z.string().optional(),
  sourceId: z.string().optional(),
  allowCloudFallback: z.boolean().optional(),
});
