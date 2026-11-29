import { translationJobRepository, type OfficeRow } from "../../db/repositories/officeRepositories";
import { runTextTask } from "../ai/orchestrator";
import { createTextDocument } from "./documentService";
import { extractDocumentText } from "./documentChatService";

export type TranslationResult = {
  jobId: string;
  translationId: string;
  text: string;
  documentId: string | null;
  job: OfficeRow;
};

/** Uses the selected local model; the target language is part of the explicit request. */
export const translateText = async (input: {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
  documentId?: string | null;
  title?: string;
}): Promise<TranslationResult> => {
  const text = input.text.trim();
  if (!text) throw new Error("There is no text to translate");
  if (!input.targetLanguage.trim()) throw new Error("Choose a target language");

  const translationId = translationJobRepository.create({
    documentId: input.documentId ?? null,
    sourceLanguage: input.sourceLanguage ?? null,
    targetLanguage: input.targetLanguage.trim(),
  });
  try {
    translationJobRepository.update(translationId, { status: "running", progress: 10 });
    const prompt = `Target language: ${input.targetLanguage.trim()}\nSource language: ${input.sourceLanguage?.trim() || "detect from the text"}\n\n${text}`;
    const result = await runTextTask("translate", prompt, {
      sourceKind: "office_translation",
      sourceId: input.documentId ?? null,
      onProgress: (progress) => translationJobRepository.update(translationId, { progress: Math.round(10 + progress * 0.8) }),
    });
    const documentId = await createTextDocument({
      title: input.title ?? `Translation — ${input.targetLanguage.trim()}`,
      content: result.output,
      extension: "txt",
      kind: "ai_generated",
      sourceKind: "translation",
      sourceId: input.documentId ?? undefined,
    });
    translationJobRepository.update(translationId, {
      status: "completed",
      progress: 100,
      output_ref: documentId,
    });
    return {
      jobId: result.jobId,
      translationId,
      text: result.output,
      documentId,
      job: { id: translationId, status: "completed", target_language: input.targetLanguage.trim() },
    };
  } catch (error) {
    translationJobRepository.update(translationId, {
      status: "failed",
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
};

/** Extracts supported local text first; extracted text is never replaced by a guess. */
export const translateOfficeDocument = async (input: {
  documentId: string;
  targetLanguage: string;
  sourceLanguage?: string;
}): Promise<TranslationResult> => {
  const pages = await extractDocumentText(input.documentId);
  const text = pages.map((page) => page.text).filter(Boolean).join("\n\n");
  return translateText({ ...input, text, title: `Translation — ${input.targetLanguage}` });
};

export const listTranslationJobs = (documentId?: string, limit = 30): OfficeRow[] =>
  translationJobRepository.list(documentId, limit);
