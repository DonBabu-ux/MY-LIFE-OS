/*
 * MyLifeOS — Native AI bridge adapters
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { DeviceEventEmitter, NativeModules } from "react-native";
import { uuidv4 } from "../../security/uuid";
import {
  AiUnavailableError,
  type AiAvailability,
  type AiCapabilities,
  type CloudAiProvider,
  type DocumentScannerProvider,
  type GenerationOptions,
  type LanguageModelProvider,
  type OcrProvider,
  type PdfProvider,
  type SpeechRecorderProvider,
  type SpeechRecognizerProvider,
  type AiDeviceStatus,
  type StorageInfo,
  type TranscriptionResult,
} from "./types";

interface NativeCapability {
  available?: boolean;
  reason?: string;
  runtimeVersion?: string;
}

interface NativeCapabilities {
  llm?: NativeCapability;
  asr?: NativeCapability;
  recorder?: NativeCapability;
  liveAsr?: NativeCapability;
  ocr?: NativeCapability;
  scanner?: NativeCapability;
  pdf?: NativeCapability;
  cloud?: NativeCapability;
}

interface NativeAiModule {
  getCapabilities(): Promise<NativeCapabilities>;
  getStorageInfo(): Promise<{ availableBytes?: number; totalBytes?: number }>;
  getDeviceStatus?(): Promise<Partial<AiDeviceStatus>>;
  downloadModel(
    jobId: string,
    modelId: string,
    sourceUrl: string,
    targetPath: string,
    expectedSha256: string,
    expectedSize: number,
  ): Promise<{ path?: string; size?: number; checksum?: string }>;
  deleteModel(path: string): Promise<boolean>;
  setAllowMobileDownloads(allowed: boolean): Promise<boolean>;
  getAllowMobileDownloads(): Promise<boolean>;
  loadModel(modelId: string, path: string, backend?: string): Promise<boolean>;
  unloadModel(): Promise<void>;
  generateText(jobId: string, prompt: string, options: Record<string, unknown>): Promise<string>;
  transcribe(jobId: string, path: string, options: Record<string, unknown>): Promise<TranscriptionResult>;
  cancel(jobId: string): Promise<void>;
  startRecording(recordingId: string, title: string, subject: string, quality: string): Promise<void>;
  pauseRecording(): Promise<void>;
  resumeRecording(): Promise<void>;
  stopRecording(): Promise<{ path?: string; durationMs?: number; sizeBytes?: number }>;
  addRecordingMarker(label: string): Promise<void>;
  scanDocument(options: Record<string, unknown>): Promise<{ pages?: Array<{ path: string }>; pdfPath?: string }>;
  recognizeText(path: string): Promise<string>;
  generatePdf(options: Record<string, unknown>): Promise<{ path?: string; pageCount?: number; sizeBytes?: number }>;
  mergePdfs(paths: string[], outputPath: string): Promise<string>;
  splitPdf(path: string, ranges: number[][]): Promise<string[]>;
  compressPdf(path: string, outputPath: string): Promise<string>;
  extractPdfText(path: string): Promise<string[]>;
  stampPdf(
    path: string,
    outputPath: string,
    stamps: Array<{ page: number; x: number; y: number; width: number; height: number; text: string; fontSize?: number }>,
  ): Promise<string>;
  getPdfPageCount(path: string): Promise<number>;
  reorderPdfPages(path: string, outputPath: string, order: number[]): Promise<string>;
  deletePdfPages(path: string, outputPath: string, pages: number[]): Promise<string>;
  rotatePdfPages(path: string, outputPath: string, pages: number[], degrees: number): Promise<string>;
  makeSearchablePdf(path: string, outputPath: string, ocrPages: string[]): Promise<number>;
  editImage(path: string, outputPath: string, options: Record<string, unknown>): Promise<string>;
  playRecording(path: string): Promise<void>;
  stopPlayback(): Promise<void>;
}

const nativeModule = NativeModules.AiModule as NativeAiModule | undefined;

const unavailable = (reason: string): AiAvailability => ({ available: false, reason });

const normalize = (value: NativeCapability | undefined, fallback: string): AiAvailability => ({
  available: value?.available === true,
  reason: value?.available === true ? undefined : value?.reason ?? fallback,
  runtimeVersion: value?.runtimeVersion,
});

let cachedCapabilities: Promise<AiCapabilities> | null = null;

export const isNativeAiModulePresent = (): boolean => Boolean(nativeModule?.getCapabilities);

export const callNative = async <T>(
  name: keyof NativeAiModule,
  ...args: unknown[]
): Promise<T> => {
  if (!nativeModule) {
    throw new AiUnavailableError("model", "Native AI module is unavailable in this build");
  }
  const fn = nativeModule[name] as unknown as (...params: unknown[]) => Promise<T>;
  if (typeof fn !== "function") {
    throw new AiUnavailableError("model", `Native AI method ${String(name)} is unavailable`);
  }
  return fn.apply(nativeModule, args);
};

/** Reads capabilities from the real native binary; never assumes support. */
export const getAiCapabilities = (): Promise<AiCapabilities> => {
  if (!nativeModule?.getCapabilities) {
    cachedCapabilities = Promise.resolve({
      llm: unavailable("LiteRT-LM native module is not present"),
      asr: unavailable("whisper.cpp native module is not present"),
      recorder: unavailable("Native foreground recording service is not present"),
      liveAsr: unavailable("sherpa-onnx was not benchmarked or installed"),
      ocr: unavailable("ML Kit Text Recognition is not present"),
      scanner: unavailable("ML Kit Document Scanner is not present"),
      pdf: unavailable("Native PDF engine is not present"),
      cloud: unavailable("No cloud provider is configured"),
    });
    return cachedCapabilities;
  }
  if (!cachedCapabilities) {
    cachedCapabilities = nativeModule.getCapabilities().then((raw) => ({
      llm: normalize(raw.llm, "LiteRT-LM runtime is unavailable"),
      asr: normalize(raw.asr, "whisper.cpp runtime is unavailable"),
      recorder: normalize(raw.recorder, "Native foreground recorder is unavailable"),
      liveAsr: normalize(raw.liveAsr, "Streaming ASR is not enabled"),
      ocr: normalize(raw.ocr, "ML Kit OCR is unavailable"),
      scanner: normalize(raw.scanner, "ML Kit scanner is unavailable"),
      pdf: normalize(raw.pdf, "PDF engine is unavailable"),
      cloud: normalize(raw.cloud, "Cloud AI is not authorized"),
    }));
  }
  return cachedCapabilities;
};

/** Force a re-read after installing a runtime or model. */
export const refreshAiCapabilities = (): Promise<AiCapabilities> => {
  cachedCapabilities = null;
  return getAiCapabilities();
};

export const getAiStorageInfo = async (): Promise<StorageInfo> => {
  const info = await callNative<{ availableBytes?: number; totalBytes?: number }>("getStorageInfo");
  return {
    availableBytes: Number(info.availableBytes ?? 0),
    totalBytes: Number(info.totalBytes ?? 0),
  };
};

/** Battery, thermal and storage readings used to defer expensive AI work. */
export const getAiDeviceStatus = async (): Promise<AiDeviceStatus> => {
  const fallback: AiDeviceStatus = {
    availableBytes: null,
    totalBytes: null,
    batteryLevel: null,
    isCharging: null,
    lowPowerMode: null,
    thermalStatus: null,
  };
  try {
    const raw = await callNative<Partial<AiDeviceStatus>>("getDeviceStatus");
    return {
      availableBytes: typeof raw.availableBytes === "number" ? raw.availableBytes : null,
      totalBytes: typeof raw.totalBytes === "number" ? raw.totalBytes : null,
      batteryLevel: typeof raw.batteryLevel === "number" ? raw.batteryLevel : null,
      isCharging: typeof raw.isCharging === "boolean" ? raw.isCharging : null,
      lowPowerMode: typeof raw.lowPowerMode === "boolean" ? raw.lowPowerMode : null,
      thermalStatus: typeof raw.thermalStatus === "number" ? raw.thermalStatus : null,
    };
  } catch {
    try {
      const storage = await getAiStorageInfo();
      return { ...fallback, availableBytes: storage.availableBytes, totalBytes: storage.totalBytes };
    } catch {
      return fallback;
    }
  }
};

export const downloadAiModel = (
  jobId: string,
  modelId: string,
  sourceUrl: string,
  targetPath: string,
  expectedSha256: string,
  expectedSize: number,
): Promise<{ path: string; size: number; checksum: string }> =>
  callNative<{ path?: string; size?: number; checksum?: string }>(
    "downloadModel",
    jobId,
    modelId,
    sourceUrl,
    targetPath,
    expectedSha256,
    expectedSize,
  ).then((result) => ({
    path: result.path ?? targetPath,
    size: Number(result.size ?? 0),
    checksum: result.checksum ?? "",
  }));

export const deleteAiModel = (path: string): Promise<boolean> =>
  callNative<boolean>("deleteModel", path);

/** Cancels one explicit download job without touching other downloads. */
export const cancelAiModelDownload = (jobId: string): Promise<void> =>
  callNative<void>("cancel", jobId);

export const subscribeToAiTokens = (
  jobId: string,
  onToken: (token: string) => void,
): (() => void) => {
  const subscription = DeviceEventEmitter.addListener(
    "AiTextToken",
    (event: { jobId?: string; token?: string }) => {
      if (event.jobId === jobId && typeof event.token === "string") {
        onToken(event.token);
      }
    },
  );
  return () => subscription.remove();
};

export const subscribeToAiProgress = (
  jobId: string,
  onProgress: (progress: number) => void,
): (() => void) => {
  const subscription = DeviceEventEmitter.addListener(
    "AiProgress",
    (event: { jobId?: string; progress?: number }) => {
      if (event.jobId === jobId && typeof event.progress === "number") {
        onProgress(event.progress);
      }
    },
  );
  return () => subscription.remove();
};

export const subscribeToRecordingLevels = (
  recordingId: string,
  onLevel: (amplitude: number) => void,
): (() => void) => {
  const subscription = DeviceEventEmitter.addListener(
    "AiRecordingLevel",
    (event: { recordingId?: string; amplitude?: number }) => {
      if (event.recordingId === recordingId && typeof event.amplitude === "number") {
        onLevel(event.amplitude);
      }
    },
  );
  return () => subscription.remove();
};

export const subscribeToRecordingStopped = (
  onStopped: (event: { recordingId?: string; path?: string; durationMs?: number; sizeBytes?: number; status?: string }) => void,
): (() => void) => {
  const subscription = DeviceEventEmitter.addListener("AiRecordingStopped", onStopped);
  return () => subscription.remove();
};

export const subscribeToPlaybackFinished = (onFinished: () => void): (() => void) => {
  const subscription = DeviceEventEmitter.addListener("AiPlaybackFinished", onFinished);
  return () => subscription.remove();
};

export const playAiRecording = (path: string): Promise<void> => callNative("playRecording", path);
export const stopAiPlayback = (): Promise<void> => callNative("stopPlayback");

export const litertLanguageModel: LanguageModelProvider = {
  id: "litert-lm",
  name: "LiteRT-LM",
  availability: async () => (await getAiCapabilities()).llm,

  load: async (modelId, path, backend) => {
    const ready = await callNative<boolean>("loadModel", modelId, path, backend ?? "CPU");
    if (!ready) throw new AiUnavailableError("llm", "The language model could not be loaded");
  },

  stream: async (prompt, options: GenerationOptions) => {
    const capability = (await getAiCapabilities()).llm;
    if (!capability.available) {
      throw new AiUnavailableError("llm", capability.reason ?? "LiteRT-LM is unavailable");
    }
    const jobId = options.jobId ?? uuidv4();
    const remove = options.onToken
      ? subscribeToAiTokens(jobId, options.onToken)
      : () => undefined;
    try {
      return await callNative<string>("generateText", jobId, prompt, {
        modelId: options.modelId,
        maxTokens: options.maxTokens,
        temperature: options.temperature,
      });
    } finally {
      remove();
    }
  },

  cancel: (jobId) => callNative("cancel", jobId),
  unload: () => callNative("unloadModel"),
};

export const whisperSpeechRecognizer: SpeechRecognizerProvider = {
  id: "whisper-cpp",
  name: "whisper.cpp",
  availability: async () => (await getAiCapabilities()).asr,

  transcribe: async (filePath, options) => {
    const capability = (await getAiCapabilities()).asr;
    if (!capability.available) {
      throw new AiUnavailableError("asr", capability.reason ?? "whisper.cpp is unavailable");
    }
    const jobId = options.jobId ?? uuidv4();
    const remove = options.onProgress
      ? subscribeToAiProgress(jobId, options.onProgress)
      : () => undefined;
    try {
      return await callNative<TranscriptionResult>("transcribe", jobId, filePath, {
        language: options.language,
        modelPath: options.modelPath,
      });
    } finally {
      remove();
    }
  },

  cancel: (jobId) => callNative("cancel", jobId),
};

export const nativeSpeechRecorder: SpeechRecorderProvider = {
  id: "android-foreground-recorder",
  availability: async () => (await getAiCapabilities()).recorder,
  start: (recordingId, title, subject, quality) =>
    callNative("startRecording", recordingId, title, subject, quality),
  pause: () => callNative("pauseRecording"),
  resume: () => callNative("resumeRecording"),
  stop: async () => {
    const result = await callNative<{ path?: string; durationMs?: number; sizeBytes?: number }>("stopRecording");
    return {
      path: result.path ?? "",
      durationMs: Number(result.durationMs ?? 0),
      sizeBytes: Number(result.sizeBytes ?? 0),
    };
  },
  addMarker: (label) => callNative("addRecordingMarker", label),
};

export const mlKitOcr: OcrProvider = {
  id: "mlkit-text-v2",
  availability: async () => (await getAiCapabilities()).ocr,
  recognize: async (imagePath) => {
    const capability = (await getAiCapabilities()).ocr;
    if (!capability.available) {
      throw new AiUnavailableError("ocr", capability.reason ?? "ML Kit OCR is unavailable");
    }
    return callNative<string>("recognizeText", imagePath);
  },
};

export const mlKitScanner: DocumentScannerProvider = {
  id: "mlkit-document-scanner",
  availability: async () => (await getAiCapabilities()).scanner,
  scan: async (options) => {
    const capability = (await getAiCapabilities()).scanner;
    if (!capability.available) {
      throw new AiUnavailableError("scanner", capability.reason ?? "ML Kit scanner is unavailable");
    }
    const result = await callNative<{ pages?: Array<{ path: string }>; pdfPath?: string }>(
      "scanDocument",
      options,
    );
    return { pages: result.pages ?? [], pdfPath: result.pdfPath };
  },
};

export const nativePdfProvider: PdfProvider = {
  id: "native-pdf",
  availability: async () => (await getAiCapabilities()).pdf,
  generate: async (input) => {
    const capability = (await getAiCapabilities()).pdf;
    if (!capability.available) {
      throw new AiUnavailableError("pdf", capability.reason ?? "PDF engine is unavailable");
    }
    const result = await callNative<{ path?: string; pageCount?: number; sizeBytes?: number }>(
      "generatePdf",
      input,
    );
    return {
      path: result.path ?? "",
      pageCount: Number(result.pageCount ?? 0),
      sizeBytes: Number(result.sizeBytes ?? 0),
    };
  },
  merge: (paths, outputPath) => callNative("mergePdfs", paths, outputPath),
  split: (path, ranges) => callNative("splitPdf", path, ranges),
  compress: (path, outputPath) => callNative("compressPdf", path, outputPath),
  extractText: (path) => callNative<string[]>("extractPdfText", path),
  stamp: (path, outputPath, stamps) => callNative<string>("stampPdf", path, outputPath, stamps),
  pageCount: (path) => callNative<number>("getPdfPageCount", path),
  reorder: (path, outputPath, order) => callNative<string>("reorderPdfPages", path, outputPath, order),
  deletePages: (path, outputPath, pages) => callNative<string>("deletePdfPages", path, outputPath, pages),
  rotatePages: (path, outputPath, pages, degrees) => callNative<string>("rotatePdfPages", path, outputPath, pages, degrees),
  makeSearchable: (path, outputPath, ocrPages) => callNative<number>("makeSearchablePdf", path, outputPath, ocrPages),
};

/** Deterministic bitmap editing from the native build; no model is involved. */
export const nativeImageProvider = {
  id: "native-image",
  availability: async (): Promise<AiAvailability> =>
    typeof nativeModule?.editImage === "function"
      ? { available: true }
      : unavailable("This build has no native image editor"),
  edit: (
    path: string,
    outputPath: string,
    options: Record<string, unknown>,
  ): Promise<string> => callNative<string>("editImage", path, outputPath, options),
};

export const configuredCloudProvider: CloudAiProvider = {
  id: "user-configured-cloud",
  availability: async () => (await getAiCapabilities()).cloud,
  generate: async (prompt, options) => {
    const capability = (await getAiCapabilities()).cloud;
    if (!capability.available) {
      throw new AiUnavailableError("cloud", capability.reason ?? "No cloud provider is authorized");
    }
    return callNative<string>("generateText", uuidv4(), prompt, {
      provider: "cloud",
      modelId: options.modelId,
    });
  },
};
