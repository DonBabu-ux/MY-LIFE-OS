export type AiMode = "local" | "online" | "automatic";

export type AiTaskKind =
  | "summarize"
  | "humanize"
  | "rewrite"
  | "simplify"
  | "expand"
  | "proofread"
  | "explain"
  | "outline"
  | "study_notes"
  | "questions"
  | "flashcards"
  | "lecture_notes"
  | "concepts"
  | "definitions"
  | "examples"
  | "practice_exam"
  | "document_analysis"
  | "translate"
  | "write"
  | "generate"
  | "spellcheck"
  | "presentation"
  | "insights";

export interface PdfBlockInput {
  text: string;
  heading?: boolean;
  pageBreak?: boolean;
}

export interface TranscriptionSegmentInput {
  startMs: number;
  endMs: number;
  speaker?: string;
  text: string;
  confidence?: number;
}
