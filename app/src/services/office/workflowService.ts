import { aiDocumentJobRepository, officeDocumentRepository, type OfficeRow } from "../../db/repositories/officeRepositories";
import { mlKitOcr } from "../ai/nativeBridge";
import { runTextTask } from "../ai/orchestrator";
import { chatWithDocument, extractDocumentText } from "./documentChatService";
import { createDocxDocument, createTextDocument } from "./documentService";
import { importExternalFile } from "./officeDocumentService";
import { parseSections, type StructuredSection } from "./officeText";
import { createPresentationFromOutline } from "./presentationService";
import { describeWorkbookInsights, readWorkbookDocument } from "./spreadsheetService";
import type { DocumentSource } from "./documentChatService";

export type WorkflowName =
  | "lecture"
  | "scan"
  | "pdf_research"
  | "professional_document"
  | "presentation"
  | "spreadsheet_insights"
  | "structured_document"
  | "spellcheck";

const formatMs = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
};

const updateJob = (jobId: string, patch: Record<string, string | number | null>): void =>
  aiDocumentJobRepository.update(jobId, patch);

const track = async <T>(
  input: { kind: string; documentId?: string | null; prompt: string },
  work: (jobId: string) => Promise<T>,
): Promise<T> => {
  const jobId = aiDocumentJobRepository.create({ ...input, mode: "local" });
  try {
    updateJob(jobId, { status: "running", progress: 5 });
    const result = await work(jobId);
    updateJob(jobId, { status: "completed", progress: 100 });
    return result;
  } catch (error) {
    updateJob(jobId, { status: "failed", error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
};

export type LectureSegmentInput = { startMs: number; endMs: number; text: string; speaker?: string };

/** Workflow A — preserves the original/timestamped transcript and never invents facts. */
export const runLectureWorkflow = async (input: {
  transcript: string;
  title: string;
  segments?: LectureSegmentInput[];
}): Promise<{ originalId: string; timestampedId?: string; outputs: Array<{ label: string; documentId: string; text: string }> }> => {
  if (!input.transcript.trim()) throw new Error("There is no transcript to process");
  return track({ kind: "summarize", documentId: null, prompt: input.transcript }, async (jobId) => {
    const originalId = await createTextDocument({
      title: `${input.title} — transcript`,
      content: input.transcript,
      extension: "txt",
      kind: "transcript",
      sourceKind: "workflow_A_lecture",
    });
    let timestampedId: string | undefined;
    if (input.segments?.length) {
      const lines = input.segments.map((segment) =>
        `[${formatMs(segment.startMs)}–${formatMs(segment.endMs)}]${segment.speaker ? ` ${segment.speaker}:` : ""} ${segment.text}`,
      );
      timestampedId = await createTextDocument({
        title: `${input.title} — timestamped transcript`,
        content: lines.join("\n"),
        extension: "txt",
        kind: "transcript",
        sourceKind: "workflow_A_lecture",
        sourceId: originalId,
      });
    }

    const tasks: Array<{ task: Parameters<typeof runTextTask>[0]; label: string }> = [
      { task: "summarize", label: "Executive summary" },
      { task: "study_notes", label: "Study notes" },
      { task: "concepts", label: "Concepts" },
      { task: "definitions", label: "Definitions" },
      { task: "examples", label: "Examples" },
      { task: "questions", label: "Revision questions" },
      { task: "flashcards", label: "Flashcards" },
      { task: "practice_exam", label: "Practice exam" },
    ];
    const outputs: Array<{ label: string; documentId: string; text: string }> = [];
    for (const [index, item] of tasks.entries()) {
      updateJob(jobId, { progress: Math.round(((index + 1) / tasks.length) * 90) });
      const result = await runTextTask(item.task, input.transcript, {
        sourceKind: "workflow_A_lecture",
        sourceId: originalId,
        onProgress: (value) => updateJob(jobId, { progress: Math.round(((index + value / 100) / tasks.length) * 90) }),
      });
      const documentId = await createTextDocument({
        title: `${input.title} — ${item.label}`,
        content: result.output,
        extension: "txt",
        kind: "ai_generated",
        sourceKind: "workflow_A_lecture",
        sourceId: originalId,
      });
      outputs.push({ label: item.label, documentId, text: result.output });
    }
    return { originalId, timestampedId, outputs };
  });
};

/** Workflow B — real ML Kit OCR text becomes a new editable document. */
export const runScanToDocumentWorkflow = async (input: {
  sourcePath: string;
  name: string;
}): Promise<{ scanId: string; textDocumentId: string; editableDocumentId: string; text: string }> => {
  const capability = await mlKitOcr.availability();
  if (!capability.available) throw new Error(capability.reason ?? "ML Kit OCR is unavailable");
  return track({ kind: "generate", prompt: input.name }, async () => {
    const scanId = await importExternalFile({ sourcePath: input.sourcePath, name: input.name });
    const row = officeDocumentRepository.get(scanId);
    if (!row) throw new Error("Scanned image could not be saved");
    const text = (await mlKitOcr.recognize(String(row.path))).trim();
    if (!text) throw new Error("No text was recognized. The document was kept as a scan without an invented transcript.");
    const textDocumentId = await createTextDocument({
      title: `${input.name.replace(/\.[^.]+$/, "")} — OCR text`,
      content: text,
      extension: "txt",
      kind: "document",
      sourceKind: "workflow_B_scan",
      sourceId: scanId,
    });
    const editableDocumentId = await createDocxDocument({
      title: `${input.name.replace(/\.[^.]+$/, "")} — editable`,
      sections: [{ heading: "Recognized text", body: text }],
      sourceKind: "workflow_B_scan",
      sourceId: scanId,
    });
    return { scanId, textDocumentId, editableDocumentId, text };
  });
};

/** Workflow C — grounded document chat with explicit source references. */
export const runPdfResearchWorkflow = async (
  documentId: string,
  question: string,
): Promise<{ answer: string; sources: DocumentSource[]; jobId: string }> => {
  if (!question.trim()) throw new Error("Enter a research question");
  await extractDocumentText(documentId);
  return chatWithDocument(documentId, question);
};

/** Workflow D — AI draft is saved as a real DOCX and kept editable before export. */
export const runTextToDocumentWorkflow = async (input: {
  brief: string;
  title: string;
}): Promise<{ documentId: string; text: string }> => {
  if (!input.brief.trim()) throw new Error("There is no brief to write from");
  return track({ kind: "write", prompt: input.brief }, async () => {
    const result = await runTextTask("write", input.brief, { sourceKind: "workflow_D_text_to_document" });
    const documentId = await createDocxDocument({
      title: input.title,
      sections: parseSections(result.output),
      sourceKind: "workflow_D_text_to_document",
    });
    return { documentId, text: result.output };
  });
};

/** Workflow E — outline becomes genuinely editable PPTX slides. */
export const runDocumentToPresentationWorkflow = async (input: {
  title: string;
  documentId?: string;
  text?: string;
}): Promise<{ presentationId: string; outline: string }> => {
  const source = input.documentId
    ? (await extractDocumentText(input.documentId)).map((page) => page.text).join("\n\n")
    : input.text ?? "";
  if (!source.trim()) throw new Error("There is no source text for this presentation");
  return track({ kind: "presentation", documentId: input.documentId ?? null, prompt: source }, async () => {
    const result = await runTextTask("presentation", source, {
      sourceKind: "workflow_E_document_to_presentation",
      sourceId: input.documentId ?? null,
    });
    const presentationId = await createPresentationFromOutline({
      title: input.title,
      outline: result.output,
      sourceKind: "workflow_E_document_to_presentation",
      sourceId: input.documentId ?? undefined,
    });
    return { presentationId, outline: result.output };
  });
};

/** Workflow F — deterministic statistics first, optional AI explanation second. */
export const runSpreadsheetInsightsWorkflow = async (input: {
  documentId: string;
  explain: boolean;
}): Promise<{ insightId: string; stats: string; explanation?: string }> => {
  const { document, sheets } = await readWorkbookDocument(input.documentId);
  const insights = describeWorkbookInsights(sheets);
  if (insights.length === 0) throw new Error("The workbook has no numeric data to summarise");
  const stats = insights.map((item) => `${item.label}: ${item.value}`).join("\n");
  return track({ kind: "insights", documentId: input.documentId, prompt: stats }, async () => {
    const content = input.explain
      ? `${(await runTextTask("insights", stats, {
          sourceKind: "workflow_F_spreadsheet_insights",
          sourceId: input.documentId,
        })).output}\n\n--- Local statistics ---\n${stats}`
      : stats;
    const insightId = await createTextDocument({
      title: `${String(document.title)} — insights`,
      content,
      extension: "txt",
      kind: "ai_generated",
      sourceKind: "workflow_F_spreadsheet_insights",
      sourceId: input.documentId,
    });
    return { insightId, stats, explanation: input.explain ? content : undefined };
  });
};

export { parseSections, type StructuredSection } from "./officeText";

/** Shared local generator with schema-like section headings and editable DOCX output. */
export const generateStructuredDocument = async (input: {
  brief: string;
  title: string;
}): Promise<{ documentId: string; sections: StructuredSection[]; raw: string }> => {
  if (!input.brief.trim()) throw new Error("There is no brief to generate from");
  return track({ kind: "generate", prompt: input.brief }, async () => {
    const result = await runTextTask(
      "generate",
      `Produce a structured document with clear ## headings and short paragraphs or bullets.\n\n${input.brief}`,
      { sourceKind: "structured_generator" },
    );
    const sections = parseSections(result.output);
    const documentId = await createDocxDocument({
      title: input.title,
      sections,
      sourceKind: "structured_generator",
    });
    return { documentId, sections, raw: result.output };
  });
};

/** Spellcheck/grammar output is saved as an editable review document. */
export const spellcheckText = async (input: { text: string; title: string }): Promise<{ documentId: string; suggestions: string }> => {
  if (!input.text.trim()) throw new Error("There is no text to check");
  return track({ kind: "spellcheck", prompt: input.text }, async () => {
    const result = await runTextTask("spellcheck", input.text, { sourceKind: "spellcheck" });
    const documentId = await createDocxDocument({
      title: input.title,
      sections: [
        { heading: "Original", body: input.text },
        { heading: "Suggested edits", body: result.output },
      ],
      sourceKind: "spellcheck",
    });
    return { documentId, suggestions: result.output };
  });
};

export const listOfficeJobs = (documentId?: string, limit = 30): OfficeRow[] =>
  aiDocumentJobRepository.list(documentId, limit);
