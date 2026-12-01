/*
 * MyLifeOS — Centralized AI orchestration
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import RNFS from "react-native-fs";
import { uuidv4 } from "../../security/uuid";
import {
  aiJobRepository,
  aiModelRepository,
  aiSummaryRepository,
  documentPageRepository,
  documentRepository,
  flashcardRepository,
  generatedPdfRepository,
  modelPreferenceRepository,
  recordingRepository,
  recordingSegmentRepository,
  studyMaterialRepository,
  transcriptRepository,
  transcriptSegmentRepository,
  type AiRow,
} from "../../db/repositories/aiRepositories";
import { officeDocumentRepository } from "../../db/repositories/officeRepositories";
import {
  configuredCloudProvider,
  litertLanguageModel,
  mlKitOcr,
  nativePdfProvider,
  nativeSpeechRecorder,
  whisperSpeechRecognizer,
} from "./nativeBridge";
import { getAiMode, getDefaultModel, listModels } from "./modelManager";
import { assertAiWorkAllowed, waitForForeground } from "./aiPerformance";
import { planAiTask } from "./modelRouter";
import { supportsBundledTask, generateBundled } from "./bundledLiteEngine";
import { getCatalogEntry } from "./modelCatalog";
import { getResourceMode, getResourceSnapshot } from "./resourceManager";
import {
  createBackendCloudProvider,
  getConsentedProvider,
  probeCloudConnectivity,
} from "./cloudProviders";
import { AiTaskQueuedError, enqueueAiTask } from "./aiTaskQueue";
import type {
  AiRouterDecision,
  AiRouterInput,
  AiTaskId,
} from "@shared/entities/AiModel";
import {
  AiUnavailableError,
  type AiMode,
  type AiTaskKind,
  type GenerationOptions,
  type PdfBlock,
  type TranscriptionResult,
  type TranscriptionSegment,
} from "./types";

const CHUNK_SIZE = 6000;
const CHUNK_OVERVIEW = 240;
let loadedLlmModelId: string | null = null;

/** Loads the selected model once and releases it on request, never continuously. */
export const unloadLanguageModel = async (): Promise<void> => {
  await litertLanguageModel.unload();
  loadedLlmModelId = null;
};

/** Lazily loads the selected installed model and keeps it for one task batch. */
const ensureLanguageModelLoaded = async (requestedId?: string): Promise<void> => {
  const model = requestedId
    ? aiModelRepository.get(requestedId)
    : getDefaultModel("llm");
  if (!model?.local_path) {
    throw new AiUnavailableError(
      "model",
      "Install and select a local language model before using AI writing tools",
    );
  }
  const path = String(model.local_path);
  if (loadedLlmModelId === model.id) return;
  await litertLanguageModel.unload();
  const backend = modelPreferenceRepository.get("llm_backend", "CPU");
  await litertLanguageModel.load(model.id, path, backend.toUpperCase());
  loadedLlmModelId = model.id;
};

const INSTRUCTIONS: Record<AiTaskKind, string> = {
  summarize: "Summarize the following text accurately. Do not invent facts.",
  humanize: "Rewrite in natural, human language while preserving meaning.",
  rewrite: "Rewrite clearly while preserving meaning.",
  simplify: "Simplify the language without changing the facts.",
  expand: "Expand with detail that is supported by the source text only.",
  proofread: "Correct grammar and spelling. Do not change meaning.",
  explain: "Explain the following text in plain language.",
  outline: "Produce a structured outline of the following text.",
  study_notes: "Produce detailed study notes with concepts, definitions, examples and revision questions.",
  questions: "Generate revision questions from the following text only.",
  flashcards: "Generate flashcards as lines in the form 'Q: question' then 'A: answer'.",
  lecture_notes: "Produce detailed lecture notes, definitions, examples and practice questions from the transcript.",
  concepts: "List the main concepts in the source and explain each one using only the source text.",
  definitions: "Extract important definitions from the source. Mark anything the source does not define as undefined rather than guessing.",
  examples: "Extract examples given in the source. Do not invent examples.",
  practice_exam: "Produce a practice examination with questions and an answer key using only the source text.",
  document_analysis: "Analyse the following document text and report only what it states.",
  translate: "Translate the following text into the requested target language. Preserve meaning and do not add facts.",
  write: "Write a professional document from the following brief using only supplied information.",
  generate: "Generate structured, editable content from the following request. Return only the requested content.",
  spellcheck: "List spelling and grammar issues as line edits. Preserve the author's meaning and do not invent facts.",
  presentation: "Turn the following material into an outline of genuinely editable slides with a title and short bullets for each slide.",
  insights: "Explain the following local spreadsheet statistics. Use only the supplied numbers; do not infer unsupported causes.",
};

/** Splits long input with overlap so no section is silently discarded. */
export const chunkText = (text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERVIEW): string[] => {
  if (text.length <= size) return [text];
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + size, text.length);
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
};

const message = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const timestamp = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
};

const activeMode = (requested?: AiMode): AiMode => requested ?? getAiMode();

/** Maps the concrete text task to the user-facing task family used by routing. */
const KIND_TO_TASK: Record<AiTaskKind, AiTaskId> = {
  summarize: "summarizer",
  humanize: "humanizer",
  rewrite: "writer",
  simplify: "writer",
  expand: "writer",
  proofread: "grammar",
  explain: "complex_reasoning",
  outline: "writer",
  study_notes: "study_assistant",
  questions: "study_assistant",
  flashcards: "study_assistant",
  lecture_notes: "study_assistant",
  concepts: "study_assistant",
  definitions: "study_assistant",
  examples: "study_assistant",
  practice_exam: "study_assistant",
  document_analysis: "document_summary",
  translate: "translator",
  write: "office_writer",
  generate: "writer",
  spellcheck: "grammar",
  presentation: "slides_builder",
  insights: "sheets_insights",
};

const rowToCandidate = (row: AiRow): AiRouterInput["candidates"][number] => {
  const entry = getCatalogEntry(String(row.id));
  const runtimeId = (entry?.runtimeId ??
    (String(row.provider) === "whisper.cpp" ? "whisper-cpp" : "litert-lm")) as AiRouterInput["candidates"][number]["runtimeId"];
  return {
    id: String(row.id),
    runtimeId,
    kind: "llm",
    minRamMb: entry?.minRamMb ?? 2048,
    qualityTier: entry?.qualityTier ?? 3,
    speedTier: entry?.speedTier ?? 3,
    offlineCapable: true,
  };
};

const cloudGenerate = async (
  prompt: string,
  options: GenerationOptions,
): Promise<string> => {
  const provider = getConsentedProvider();
  if (provider) {
    return createBackendCloudProvider(provider).generate(prompt, options);
  }
  return configuredCloudProvider.generate(prompt, options);
};

/**
 * Chooses local, bundled, cloud or queue for one text task. The decision is
 * made once per task, not once per chunk, so a long document cannot flip tiers
 * halfway through.
 */
const planForTextTask = async (
  task: AiTaskKind,
  mode: AiMode,
  options: TextTaskOptions,
): Promise<AiRouterDecision> => {
  const installed = listModels().filter(
    (row) => String(row.status) === "ready" && String(row.kind) === "llm" && row.local_path,
  );
  const candidates = installed.map(rowToCandidate);
  const selected = getDefaultModel("llm");
  if (selected?.local_path && !candidates.some((candidate) => candidate.id === selected.id)) {
    candidates.push(rowToCandidate(selected));
  }

  const [snapshot, resourceMode, provider] = await Promise.all([
    getResourceSnapshot(),
    Promise.resolve(getResourceMode()),
    Promise.resolve(getConsentedProvider()),
  ]);
  const cloudConfigured = Boolean(provider);
  const cloudConsent = options.allowCloudFallback === true;
  const shouldProbe = cloudConfigured && mode !== "local" && cloudConsent;
  const networkAvailable = shouldProbe ? await probeCloudConnectivity() : null;

  const runtimes: Record<string, boolean> = { bundled: true };
  for (const candidate of candidates) {
    runtimes[candidate.runtimeId] = true; // verified when installed and selected as default
  }

  return planAiTask({
    task: KIND_TO_TASK[task],
    capability: "llm",
    mode,
    candidates,
    runtimes,
    resources: snapshot,
    resourceMode,
    networkAvailable,
    cloudConfigured,
    cloudConsent,
    bundledAvailable: supportsBundledTask(task),
    queueWhenOffline: options.queueWhenOffline === true,
    taskNeedsModel: !supportsBundledTask(task),
  });
};

const executeTextPlan = async (
  plan: AiRouterDecision,
  task: AiTaskKind,
  prompt: string,
  rawInput: string,
  options: GenerationOptions,
): Promise<string> => {
  if (plan.tier === "blocked") {
    throw new AiUnavailableError(
      "model",
      plan.reason,
    );
  }
  if (plan.tier === "queued") {
    throw new AiUnavailableError("model", plan.reason);
  }
  if (plan.tier === "cloud") {
    return cloudGenerate(prompt, options);
  }
  if (plan.tier === "bundled") {
    return generateBundled(task, rawInput);
  }
  await ensureLanguageModelLoaded(plan.modelId ?? options.modelId);
  return litertLanguageModel.stream(prompt, options);
};

const persistResult = (
  task: AiTaskKind,
  jobId: string,
  sourceKind: string,
  sourceId: string | null,
  output: string,
  modelId?: string,
): string => {
  if (task === "summarize") {
    return aiSummaryRepository.create(sourceKind, sourceId, output, modelId);
  }
  if (task === "flashcards") {
    const materialId = studyMaterialRepository.create(sourceKind, sourceId, "flashcards", output, modelId);
    const lines = output.split("\n");
    for (let index = 0; index < lines.length - 1; index += 1) {
      const front = lines[index].trim().replace(/^Q:\s*/i, "");
      const back = lines[index + 1].trim().replace(/^A:\s*/i, "");
      if (/^Q:/i.test(lines[index]) && /^A:/i.test(lines[index + 1]) && front && back) {
        flashcardRepository.create(materialId, front, back);
      }
    }
    return materialId;
  }
  if (["study_notes", "questions", "outline", "lecture_notes", "concepts", "definitions", "examples", "practice_exam"].includes(task)) {
    return studyMaterialRepository.create(sourceKind, sourceId, task, output, modelId);
  }
  return aiSummaryRepository.create(sourceKind, sourceId, output, modelId);
};

export interface TextTaskOptions {
  jobId?: string;
  mode?: AiMode;
  modelId?: string;
  sourceKind?: string;
  sourceId?: string | null;
  allowCloudFallback?: boolean;
  /** Queue the task locally instead of failing when offline and no model fits. */
  queueWhenOffline?: boolean;
  signal?: { cancelled: boolean };
  onToken?: (token: string) => void;
  onProgress?: (progress: number) => void;
}

/** Runs a real model task, records its job, and persists real output only. */
export const runTextTask = async (
  task: AiTaskKind,
  input: string,
  options: TextTaskOptions = {},
): Promise<{ jobId: string; output: string; savedRef: string }> => {
  if (!input.trim()) throw new AiUnavailableError("model", "There is no text to process");

  const mode = activeMode(options.mode);
  const jobId = options.jobId ?? uuidv4();
  aiJobRepository.create(task, mode, options.sourceKind ?? "text", options.modelId, jobId);
  const model = options.modelId ? null : getDefaultModel("llm");

  try {
    aiJobRepository.update(jobId, { status: "running", model_id: model?.id ?? options.modelId ?? null });
    const plan = await planForTextTask(task, mode, options);
    if (plan.tier === "local") {
      await assertAiWorkAllowed("llm");
    }

    if (plan.tier === "queued" && options.queueWhenOffline === true) {
      const queuedId = enqueueAiTask({
        task: KIND_TO_TASK[task],
        mode,
        text: input,
        inputRef: options.sourceId ?? null,
        reason: plan.reason,
        id: jobId,
      });
      aiJobRepository.update(jobId, {
        status: "queued",
        model_id: null,
        error: plan.reason,
      });
      throw new AiTaskQueuedError(queuedId, plan.reason);
    }

    const generatePiece = async (prompt: string, source: string): Promise<string> => {
      try {
        return await executeTextPlan(plan, task, prompt, source, {
          jobId,
          modelId: options.modelId ?? plan.modelId ?? model?.id,
          signal: options.signal,
          onToken: options.onToken,
        });
      } catch (error) {
        // Automatic mode may use the cloud after a genuine local failure, but
        // only when the caller recorded explicit per-request consent.
        if (plan.tier === "local" && mode === "automatic" && options.allowCloudFallback === true) {
          return cloudGenerate(prompt, {
            jobId,
            modelId: options.modelId ?? plan.modelId ?? model?.id,
            signal: options.signal,
            onToken: options.onToken,
          });
        }
        throw error;
      }
    };

    const chunks = chunkText(input);
    const pieces: string[] = [];

    for (let index = 0; index < chunks.length; index += 1) {
      await waitForForeground(options.signal);
      if (options.signal?.cancelled) throw new AiUnavailableError("model", "Task was cancelled");
      const prompt = `${INSTRUCTIONS[task]}\n\n--- SOURCE ${index + 1}/${chunks.length} ---\n${chunks[index]}`;
      const piece = await generatePiece(prompt, chunks[index]);
      pieces.push(piece);
      options.onProgress?.(Math.round(((index + 1) / chunks.length) * 100));
    }

    let output = pieces.length === 1
      ? pieces[0]
      : pieces.map((piece, index) => `## Part ${index + 1}\n${piece}`).join("\n\n");

    if (
      plan.tier !== "bundled" &&
      pieces.length > 1 &&
      ["summarize", "lecture_notes", "study_notes"].includes(task)
    ) {
      const combined = await generatePiece(
        `${INSTRUCTIONS[task]}\n\nThe following section summaries cover the entire source. Merge them without inventing facts.\n\n${output}`,
        output,
      );
      output = `${combined}\n\n--- Section details ---\n${output}`;
    }

    const savedRef = persistResult(
      task,
      jobId,
      options.sourceKind ?? "text",
      options.sourceId ?? null,
      output,
      options.modelId ?? plan.modelId ?? model?.id,
    );
    aiJobRepository.update(jobId, {
      status: "completed",
      progress: 100,
      output_ref: savedRef,
    });
    return { jobId, output, savedRef };
  } catch (error) {
    aiJobRepository.update(jobId, {
      status: error instanceof AiTaskQueuedError ? "queued" : "failed",
      error: message(error),
    });
    throw error;
  }
};

/** Transcribes with Whisper, keeping the original independent of any AI output. */
export const transcribeAudio = async (
  filePath: string,
  recordingId?: string,
  language?: string,
  options: { signal?: { cancelled: boolean }; onProgress?: (value: number) => void; modelPath?: string } = {},
): Promise<{ jobId: string; result: TranscriptionResult; transcriptId: string }> => {
  const jobId = aiJobRepository.create("transcribe", "local", recordingId ?? filePath);
  const model = getDefaultModel("asr");
  try {
    aiJobRepository.update(jobId, { status: "running", model_id: model?.id ?? null });
    await assertAiWorkAllowed("asr");
    await waitForForeground(options.signal);
    const result = await whisperSpeechRecognizer.transcribe(filePath, {
      jobId,
      modelPath: options.modelPath ?? (model?.local_path ? String(model.local_path) : undefined),
      language,
      signal: options.signal,
      onProgress: options.onProgress,
    });
    const transcriptId = transcriptRepository.create({
      recordingId,
      kind: "original",
      language: result.language,
      text: result.text,
      source: result.engine,
      modelId: model?.id,
    });
    if (result.segments.length > 0) {
      transcriptSegmentRepository.insertAll(
        transcriptId,
        result.segments.map((segment) => ({
          start_ms: segment.startMs,
          end_ms: segment.endMs,
          text: segment.text,
          speaker: segment.speaker ?? null,
          confidence: segment.confidence ?? null,
        })),
      );
      const timestamped = result.segments
        .map((segment) => `[${timestamp(segment.startMs)}–${timestamp(segment.endMs)}] ${segment.text}`)
        .join("\n");
      transcriptRepository.create({
        recordingId,
        kind: "timestamped",
        language: result.language,
        text: timestamped,
        source: result.engine,
        modelId: model?.id,
      });
    }
    aiJobRepository.update(jobId, { status: "completed", progress: 100, output_ref: transcriptId });
    return { jobId, result, transcriptId };
  } catch (error) {
    aiJobRepository.update(jobId, { status: "failed", error: message(error) });
    throw error;
  }
};

/** Generates a real PDF with the native engine and records only its metadata. */
export const generateAiPdf = async (input: {
  title: string;
  blocks: PdfBlock[];
  sourceKind?: string;
  sourceId?: string | null;
  template?: string;
  header?: string;
  footer?: string;
  watermark?: string;
}): Promise<{ id: string; path: string; pageCount: number; sizeBytes: number }> => {
  const result = await nativePdfProvider.generate({
    title: input.title,
    blocks: input.blocks,
    template: input.template ?? "standard",
    header: input.header,
    footer: input.footer,
    watermark: input.watermark,
  });
  const id = generatedPdfRepository.create(
    input.title,
    input.sourceKind ?? "text",
    input.sourceId ?? null,
    result.path,
    result.pageCount,
  );
  generatedPdfRepository.update(id, {
    template: input.template ?? "standard",
    size_bytes: result.sizeBytes,
    metadata: JSON.stringify({ header: input.header ?? null, footer: input.footer ?? null }),
  });
  try {
    officeDocumentRepository.create({
      title: input.title,
      kind: "pdf",
      mime: "application/pdf",
      path: result.path,
      extension: "pdf",
      size_bytes: result.sizeBytes,
      page_count: result.pageCount,
      source_kind: input.sourceKind ?? "ai_pdf",
      source_id: input.sourceId ?? null,
      metadata: { engine: "native-pdf", template: input.template ?? "standard" },
    });
  } catch {
    // Existing AI PDF metadata remains the source of truth for AI flows.
  }
  return { id, path: result.path, pageCount: result.pageCount, sizeBytes: Number(result.sizeBytes ?? 0) };
};

/** Persists scanned pages, runs available OCR, and stores the scanner PDF. */
export const importScannedDocument = async (
  title: string,
  pages: Array<{ path: string }>,
  pdfPath?: string,
  onProgress?: (value: number) => void,
): Promise<string> => {
  if (pages.length === 0 && !pdfPath) {
    throw new AiUnavailableError("scanner", "The scanner returned no pages");
  }
  const documentId = documentRepository.create(
    title,
    "scanner",
    pdfPath ?? pages[0].path,
    pdfPath ? "application/pdf" : "image/jpeg",
    pages.length,
  );
  for (let index = 0; index < pages.length; index += 1) {
    let text = "";
    try {
      text = await mlKitOcr.recognize(pages[index].path);
    } catch {
      // OCR availability is reported separately; scanning must still save pages.
      text = "";
    }
    documentPageRepository.create(documentId, index + 1, pages[index].path, text);
    onProgress?.(Math.round(((index + 1) / pages.length) * 100));
  }
  try {
    officeDocumentRepository.create({
      title,
      kind: pdfPath ? "pdf" : "scan",
      mime: pdfPath ? "application/pdf" : "image/jpeg",
      path: pdfPath ?? pages[0].path,
      extension: pdfPath ? "pdf" : "jpg",
      page_count: pages.length,
      source_kind: "scanner",
      source_id: documentId,
      metadata: { scanner: true },
    });
  } catch {
    // Legacy scanner tables remain authoritative for existing AI flows.
  }
  return documentId;
};

/**
 * Transcribes every durable segment of a long recording. Offsets are rebuilt
 * from segment metadata, so a single failed segment does not discard the rest.
 */
export const transcribeRecordingSegments = async (
  recordingId: string,
  directory: string,
  language?: string,
  onProgress?: (value: number) => void,
  modelPath?: string,
): Promise<{ jobId: string; result: TranscriptionResult; transcriptId: string }> => {
  const jobId = aiJobRepository.create("transcribe", "local", recordingId);
  const model = getDefaultModel("asr");
  try {
    aiJobRepository.update(jobId, { status: "running", model_id: model?.id ?? null });
    await assertAiWorkAllowed("asr");
    await waitForForeground();
    let paths: string[] = [];
    let offsets: number[] = [];
    const metadataPath = `${directory.replace(/\/$/, "")}/metadata.json`;
    if (await RNFS.exists(metadataPath)) {
      const metadata = JSON.parse(await RNFS.readFile(metadataPath, "utf8")) as {
        segments?: Array<{ path?: string; durationMs?: number; status?: string }>;
      };
      const segments = (metadata.segments ?? []).filter(
        (segment) => segment.status !== "failed" && Boolean(segment.path),
      );
      let offset = 0;
      for (const segment of segments) {
        paths.push(String(segment.path));
        offsets.push(offset);
        offset += Number(segment.durationMs ?? 0);
      }
    }
    if (paths.length === 0) {
      const files = await RNFS.readDir(directory);
      paths = files
        .filter((file) => file.isFile() && file.name.endsWith(".m4a"))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((file) => file.path);
      offsets = paths.map(() => 0);
    }
    if (paths.length === 0) {
      throw new AiUnavailableError("asr", "This recording has no audio segments to transcribe");
    }

    const textParts: string[] = [];
    const allSegments: TranscriptionSegment[] = [];
    let engine = "whisper.cpp";
    let detectedLanguage = language ?? "auto";
    for (let index = 0; index < paths.length; index += 1) {
      const result = await whisperSpeechRecognizer.transcribe(paths[index], {
        jobId,
        modelPath: modelPath ?? (model?.local_path ? String(model.local_path) : undefined),
        language,
        onProgress: (value) =>
          onProgress?.(Math.round(((index + value / 100) / paths.length) * 100)),
      });
      textParts.push(result.text.trim());
      engine = result.engine;
      detectedLanguage = result.language;
      result.segments.forEach((segment) => {
        allSegments.push({
          ...segment,
          startMs: segment.startMs + offsets[index],
          endMs: segment.endMs + offsets[index],
        });
      });
      aiJobRepository.update(jobId, {
        progress: Math.round(((index + 1) / paths.length) * 100),
      });
    }

    const text = textParts.filter(Boolean).join("\n\n");
    const result: TranscriptionResult = {
      text,
      segments: allSegments,
      language: detectedLanguage,
      engine,
    };
    const transcriptId = transcriptRepository.create({
      recordingId,
      kind: "original",
      language: result.language,
      text: result.text,
      source: result.engine,
      modelId: model?.id,
    });
    if (result.segments.length > 0) {
      transcriptSegmentRepository.insertAll(
        transcriptId,
        result.segments.map((segment) => ({
          start_ms: segment.startMs,
          end_ms: segment.endMs,
          text: segment.text,
          speaker: segment.speaker ?? null,
          confidence: segment.confidence ?? null,
        })),
      );
      transcriptRepository.create({
        recordingId,
        kind: "timestamped",
        language: result.language,
        text: result.segments
          .map((segment) => `[${timestamp(segment.startMs)}–${timestamp(segment.endMs)}] ${segment.text}`)
          .join("\n"),
        source: result.engine,
        modelId: model?.id,
      });
    }
    aiJobRepository.update(jobId, { status: "completed", progress: 100, output_ref: transcriptId });
    return { jobId, result, transcriptId };
  } catch (error) {
    aiJobRepository.update(jobId, { status: "failed", error: message(error) });
    throw error;
  }
};

/**
 * Full lecture pipeline. `audioPath` is the recording directory returned by
 * the native recorder. The original transcript is written first and never
 * overwritten; all later material is marked as AI-generated and source-bound.
 */
export const processLectureRecording = async (input: {
  recordingId: string;
  audioPath: string;
  title: string;
  language?: string;
  onProgress?: (stage: string, value: number) => void;
  modelPath?: string;
}): Promise<{ transcriptId: string; outputs: Array<{ task: AiTaskKind; ref: string; text: string }>; pdfId?: string }> => {
  const report = (stage: string, value: number): void => input.onProgress?.(stage, value);
  report("Transcribing", 0);
  const transcription = await transcribeRecordingSegments(
    input.recordingId,
    input.audioPath,
    input.language,
    (value) => report("Transcribing", value),
    input.modelPath,
  );
  const source = transcription.result.text;
  if (!source.trim()) {
    throw new AiUnavailableError("asr", "The recording produced an empty transcript");
  }

  const tasks: AiTaskKind[] = [
    "lecture_notes",
    "summarize",
    "concepts",
    "definitions",
    "examples",
    "study_notes",
    "questions",
    "flashcards",
    "practice_exam",
    "document_analysis",
  ];
  const outputs: Array<{ task: AiTaskKind; ref: string; text: string }> = [];
  for (let index = 0; index < tasks.length; index += 1) {
    const task = tasks[index];
    report(`Generating ${task.replace(/_/g, " ")}`, Math.round((index / tasks.length) * 85));
    const result = await runTextTask(task, source, {
      sourceKind: "recording",
      sourceId: input.recordingId,
    });
    outputs.push({ task, ref: result.savedRef, text: result.output });
  }

  report("Building PDF", 95);
  const blocks: PdfBlock[] = [
    { text: input.title, heading: true },
    { text: "Original transcript", heading: true },
    { text: source },
  ];
  for (const output of outputs) {
    blocks.push({ text: output.task.replace(/_/g, " ").toUpperCase(), heading: true, pageBreak: true });
    blocks.push({ text: output.text });
  }
  const pdf = await generateAiPdf({
    title: `${input.title} — lecture pack`,
    blocks,
    sourceKind: "recording",
    sourceId: input.recordingId,
    template: "professional",
    header: "MyLifeOS Study Pack",
    footer: "Generated on device from the original transcript",
  });
  report("Done", 100);
  return { transcriptId: transcription.transcriptId, outputs, pdfId: pdf.id };
};

type RecordingMetadata = {
  id?: string;
  title?: string;
  subject?: string;
  quality?: string;
  status?: string;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
  segments?: Array<{
    sequence?: number;
    path?: string;
    durationMs?: number;
    sizeBytes?: number;
    status?: string;
  }>;
  markers?: Array<{ label?: string; atMs?: number }>;
};

const recordingRoot = (): string =>
  `${RNFS.DocumentDirectoryPath.replace(/\/$/, "")}/recordings`;

const readRecordingMetadata = async (directory: string): Promise<RecordingMetadata | null> => {
  const path = `${directory.replace(/\/$/, "")}/metadata.json`;
  if (!(await RNFS.exists(path))) return null;
  try {
    return JSON.parse(await RNFS.readFile(path, "utf8")) as RecordingMetadata;
  } catch {
    return null;
  }
};

/** Rebuilds SQLite metadata from the native recorder's durable metadata file. */
const persistRecordingMetadata = async (
  recordingId: string,
  directory: string,
  fallback: { durationMs?: number; sizeBytes?: number } = {},
): Promise<RecordingMetadata | null> => {
  const metadata = await readRecordingMetadata(directory);
  const segments = metadata?.segments ?? [];
  recordingSegmentRepository.sync(
    recordingId,
    segments.map((segment) => ({
      sequence: segment.sequence ?? 0,
      path: segment.path ?? "",
      durationMs: segment.durationMs ?? 0,
      sizeBytes: segment.sizeBytes ?? 0,
      status: segment.status ?? "complete",
    })),
  );
  const sizeBytes = segments.reduce(
    (total, segment) => total + Number(segment.sizeBytes ?? 0),
    fallback.sizeBytes ?? 0,
  );
  const patch: Record<string, string | number | null> = {
    status: metadata?.status ?? "stopped",
    storage_path: directory,
    duration_ms: metadata?.durationMs ?? fallback.durationMs ?? 0,
    size_bytes: sizeBytes,
    important_moments: JSON.stringify(metadata?.markers ?? []),
  };
  if (metadata?.startedAt && Number.isFinite(metadata.startedAt)) {
    patch.started_at = new Date(metadata.startedAt).toISOString();
  }
  if (metadata?.endedAt && Number.isFinite(metadata.endedAt)) {
    patch.ended_at = new Date(metadata.endedAt).toISOString();
  }
  recordingRepository.update(recordingId, patch);
  return metadata;
};

/** Starts a native foreground recording and records its metadata in SQLite. */
export const startLectureRecording = async (input: {
  title: string;
  subject?: string;
  quality?: string;
}): Promise<string> => {
  const recordingId = recordingRepository.create(
    input.title,
    input.subject,
    input.quality ?? "medium",
  );
  await nativeSpeechRecorder.start(
    recordingId,
    input.title,
    input.subject ?? "",
    input.quality ?? "medium",
  );
  return recordingId;
};

/** Stops the foreground service and persists every durable segment. */
export const finishLectureRecording = async (
  recordingId: string,
): Promise<{ path: string; durationMs: number; sizeBytes: number }> => {
  const result = await nativeSpeechRecorder.stop();
  const stored = recordingRepository.get(recordingId);
  const directory = result.path || String(stored?.storage_path ?? `${recordingRoot()}/${recordingId}`);
  await persistRecordingMetadata(recordingId, directory, {
    durationMs: result.durationMs,
    sizeBytes: result.sizeBytes,
  });
  return result;
};

export const addRecordingMarker = async (label: string): Promise<void> =>
  nativeSpeechRecorder.addMarker(label);

/**
 * Rebuilds SQLite state from native metadata after a process death, restart or
 * foreground-service interruption. No recording file is deleted or rewritten.
 */
export const recoverInterruptedRecordings = async (): Promise<number> => {
  if (!(await RNFS.exists(recordingRoot()))) return 0;
  let recovered = 0;
  const directories = await RNFS.readDir(recordingRoot());
  for (const entry of directories) {
    if (!entry.isDirectory()) continue;
    const metadata = await readRecordingMetadata(entry.path);
    if (!metadata?.id) continue;
    const stored = recordingRepository.get(metadata.id);
    if (!stored) {
      recordingRepository.create(
        metadata.title ?? "Recovered lecture",
        metadata.subject,
        metadata.quality ?? "medium",
        metadata.id,
      );
    }
    await persistRecordingMetadata(metadata.id, entry.path);
    recovered += 1;
  }
  return recovered;
};

export const pauseLectureRecording = async (): Promise<void> =>
  nativeSpeechRecorder.pause();

export const resumeLectureRecording = async (): Promise<void> =>
  nativeSpeechRecorder.resume();

/** Rebuilds SQLite state when the native service stops outside the UI. */
export const syncLectureRecording = async (
  recordingId: string,
  directory?: string,
): Promise<void> => {
  const stored = recordingRepository.get(recordingId);
  const target = directory || String(stored?.storage_path ?? `${recordingRoot()}/${recordingId}`);
  await persistRecordingMetadata(recordingId, target);
};

export const listLectureRecordings = (limit = 50): AiRow[] => recordingRepository.list(limit);
export const listRecordingSegments = (recordingId: string): AiRow[] =>
  recordingSegmentRepository.list(recordingId);
export const listTranscriptsForRecording = (recordingId: string): AiRow[] =>
  transcriptRepository.listForRecording(recordingId);

export const listDocuments = (limit = 50): AiRow[] => documentRepository.list(limit);
export const listDocumentPages = (documentId: string): AiRow[] =>
  documentPageRepository.list(documentId);
export const listGeneratedPdfs = (limit = 50): AiRow[] => generatedPdfRepository.list(limit);
export const listStudyMaterials = (kind?: string, limit = 50): AiRow[] =>
  studyMaterialRepository.list(kind, limit);
export const listFlashcards = (studyMaterialId: string): AiRow[] =>
  flashcardRepository.listForMaterial(studyMaterialId);

const pdfOutputDirectory = async (): Promise<string> => {
  const directory = `${RNFS.DocumentDirectoryPath.replace(/\/$/, "")}/ai/pdfs`;
  await RNFS.mkdir(directory);
  return directory;
};

/** Mirrors any derived PDF into the shared office library, never duplicating AI metadata. */
const mirrorPdfToOffice = async (
  title: string,
  path: string,
  sourceKind: string,
  sourceId: string | null,
  pageCount = 0,
  metadata: Record<string, unknown> = {},
): Promise<{ id: string; sizeBytes: number }> => {
  let sizeBytes = 0;
  try {
    const stat = await RNFS.stat(path);
    sizeBytes = Number(stat.size ?? 0);
  } catch {
    sizeBytes = 0;
  }
  const id = officeDocumentRepository.create({
    title,
    kind: "pdf",
    mime: "application/pdf",
    path,
    extension: "pdf",
    size_bytes: sizeBytes,
    page_count: pageCount,
    source_kind: sourceKind,
    source_id: sourceId,
    metadata: { engine: "pdfbox-android", ...metadata },
  });
  return { id, sizeBytes };
};

export const mergeGeneratedPdfs = async (
  paths: string[],
  title = "Merged document",
): Promise<{ id: string; path: string }> => {
  if (paths.length < 2) throw new AiUnavailableError("pdf", "Select at least two PDFs to merge");
  const directory = await pdfOutputDirectory();
  const path = await nativePdfProvider.merge(paths, `${directory}/merged-${uuidv4()}.pdf`);
  const id = generatedPdfRepository.create(title, "merge", null, path, 0);
  await mirrorPdfToOffice(title, path, "pdf_merge", null, 0, { sourceCount: paths.length });
  return { id, path };
};

export const splitGeneratedPdf = async (
  sourceId: string,
  sourcePath: string,
  ranges: Array<[number, number]>,
): Promise<Array<{ id: string; path: string }>> => {
  if (ranges.length === 0) throw new AiUnavailableError("pdf", "Enter at least one page range");
  const paths = await nativePdfProvider.split(sourcePath, ranges);
  const results: Array<{ id: string; path: string }> = [];
  for (let index = 0; index < paths.length; index += 1) {
    const title = `Split pages ${ranges[index][0]}–${ranges[index][1]}`;
    const id = generatedPdfRepository.create(title, "split", sourceId, paths[index], 0);
    await mirrorPdfToOffice(title, paths[index], "pdf_split", sourceId, ranges[index][1] - ranges[index][0] + 1);
    results.push({ id, path: paths[index] });
  }
  return results;
};

export const compressGeneratedPdf = async (
  sourceId: string,
  sourcePath: string,
): Promise<{ id: string; path: string }> => {
  const directory = await pdfOutputDirectory();
  const path = await nativePdfProvider.compress(sourcePath, `${directory}/compressed-${uuidv4()}.pdf`);
  const id = generatedPdfRepository.create("Compressed PDF", "compress", sourceId, path, 0);
  await mirrorPdfToOffice("Compressed PDF", path, "pdf_compress", sourceId);
  return { id, path };
};

/** Reads real PDF text page-by-page using the native PDFBox-based engine. */
export const extractPdfPages = async (path: string): Promise<string[]> => {
  if (!nativePdfProvider.extractText) {
    throw new AiUnavailableError("pdf", "This native build cannot extract PDF text");
  }
  const pages = await nativePdfProvider.extractText(path);
  return pages.map((page) => String(page ?? ""));
};

export type PdfTextStamp = {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize?: number;
};

/** Records a derived PDF in the same office library as scans and exports. */
const recordPdfOutput = async (input: {
  title: string;
  path: string;
  sourceKind: string;
  sourceId?: string | null;
  pageCount?: number;
  metadata?: Record<string, unknown>;
}): Promise<{ id: string; path: string; sizeBytes: number }> => {
  const { id, sizeBytes } = await mirrorPdfToOffice(
    input.title,
    input.path,
    input.sourceKind,
    input.sourceId ?? null,
    input.pageCount ?? 0,
    input.metadata,
  );
  return { id, path: input.path, sizeBytes };
};

/** Applies visible text stamps; signatures here are visual ink, not verified digital signatures. */
export const stampPdfWithText = async (
  sourcePath: string,
  stamps: PdfTextStamp[],
  options: { title?: string; sourceKind?: string; sourceId?: string | null } = {},
): Promise<{ id: string; path: string; sizeBytes: number }> => {
  if (!nativePdfProvider.stamp) {
    throw new AiUnavailableError("pdf", "This native build cannot stamp PDFs");
  }
  const directory = await pdfOutputDirectory();
  const path = await nativePdfProvider.stamp(sourcePath, `${directory}/stamped-${uuidv4()}.pdf`, stamps);
  return recordPdfOutput({
    title: options.title ?? "Annotated PDF",
    path,
    sourceKind: options.sourceKind ?? "pdf_studio",
    sourceId: options.sourceId ?? null,
    metadata: { visibleTextStamps: stamps.length, signature: "visual-only" },
  });
};

export const getPdfPageCount = async (path: string): Promise<number> => {
  if (!nativePdfProvider.pageCount) {
    throw new AiUnavailableError("pdf", "This native build cannot count PDF pages");
  }
  return Number(await nativePdfProvider.pageCount(path));
};

export const reorderPdfPages = async (
  path: string,
  order: number[],
  options: { title?: string; sourceId?: string | null } = {},
): Promise<{ id: string; path: string; sizeBytes: number }> => {
  if (!nativePdfProvider.reorder) throw new AiUnavailableError("pdf", "Page reordering is unavailable");
  const directory = await pdfOutputDirectory();
  const output = await nativePdfProvider.reorder(path, `${directory}/reordered-${uuidv4()}.pdf`, order);
  return recordPdfOutput({
    title: options.title ?? "Reordered PDF",
    path: output,
    sourceKind: "pdf_pages",
    sourceId: options.sourceId ?? null,
    pageCount: order.length,
  });
};

export const deletePdfPages = async (
  path: string,
  pages: number[],
  options: { title?: string; sourceId?: string | null } = {},
): Promise<{ id: string; path: string; sizeBytes: number }> => {
  if (!nativePdfProvider.deletePages) throw new AiUnavailableError("pdf", "Page deletion is unavailable");
  const directory = await pdfOutputDirectory();
  const output = await nativePdfProvider.deletePages(path, `${directory}/trimmed-${uuidv4()}.pdf`, pages);
  return recordPdfOutput({
    title: options.title ?? "Trimmed PDF",
    path: output,
    sourceKind: "pdf_pages",
    sourceId: options.sourceId ?? null,
  });
};

export const rotatePdfPages = async (
  path: string,
  pages: number[],
  degrees: number,
  options: { title?: string; sourceId?: string | null } = {},
): Promise<{ id: string; path: string; sizeBytes: number }> => {
  if (!nativePdfProvider.rotatePages) throw new AiUnavailableError("pdf", "Page rotation is unavailable");
  const directory = await pdfOutputDirectory();
  const output = await nativePdfProvider.rotatePages(path, `${directory}/rotated-${uuidv4()}.pdf`, pages, degrees);
  return recordPdfOutput({
    title: options.title ?? `Rotated PDF ${degrees}°`,
    path: output,
    sourceKind: "pdf_pages",
    sourceId: options.sourceId ?? null,
  });
};

/** Overlays OCR text as an invisible, searchable layer on image-only PDFs. */
export const makePdfSearchable = async (
  path: string,
  ocrPages: string[],
  options: { title?: string; sourceId?: string | null } = {},
): Promise<{ id: string; path: string; sizeBytes: number; pagesUpdated: number }> => {
  if (!nativePdfProvider.makeSearchable) {
    throw new AiUnavailableError("pdf", "Searchable PDF creation is unavailable");
  }
  const directory = await pdfOutputDirectory();
  const outputPath = `${directory}/searchable-${uuidv4()}.pdf`;
  const pagesUpdated = Number(await nativePdfProvider.makeSearchable(path, outputPath, ocrPages));
  const record = await recordPdfOutput({
    title: options.title ?? "Searchable PDF",
    path: outputPath,
    sourceKind: "pdf_searchable",
    sourceId: options.sourceId ?? null,
    metadata: { pagesUpdated, asciiOnlyTextLayer: true },
  });
  return { ...record, pagesUpdated };
};

export const listAiJobs = (limit = 30): AiRow[] => aiJobRepository.list(limit);

export const cancelAiJob = async (jobId: string): Promise<void> => {
  aiJobRepository.update(jobId, { status: "cancelled" });
  await litertLanguageModel.cancel(jobId);
  await whisperSpeechRecognizer.cancel(jobId);
};

/** Simple capability snapshot for UI. */
export const getAiCapabilities = () => ({
  llmAvailable: Boolean(getDefaultModel("llm")?.local_path),
  whisperAvailable: Boolean(getDefaultModel("asr")?.local_path),
  ocrAvailable: true,
  pdfAvailable: true,
  mode: getAiMode(),
  loadedLlmModelId,
});

/** Generic text AI task runner for office/assistant UIs. */
export const runAiTask = async (input: {
  task:
    | "summarize" | "rewrite" | "proofread" | "explain" | "simplify" | "expand" | "outline"
    | "translate" | "write" | "generate" | "spellcheck" | "presentation" | "insights"
    | "study_notes" | "questions" | "flashcards";
  text: string;
  modelId?: string;
}): Promise<{ text: string; ref: string }> => {
  const result = await runTextTask(input.task as AiTaskKind, input.text, { sourceKind: "office", modelId: input.modelId });
  return { text: result.output, ref: result.savedRef };
};
