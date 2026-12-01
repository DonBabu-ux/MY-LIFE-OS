/*
 * MyLifeOS — Runtime abstraction
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Features talk to this interface, never to a runtime directly. Runtimes are
 * compiled into the APK; the app never downloads or executes native code.
 * llama.cpp and ONNX adapters are wired to a documented native bridge contract
 * and report themselves unavailable when that bridge is not part of the build.
 */

import { NativeModules } from "react-native";
import type {
  AiModelDescriptor,
  AiRuntimeId,
  AiRuntimeStatus,
} from "@shared/entities/AiModel";
import { getAiCapabilities } from "./nativeBridge";
import { RUNTIME_LABELS } from "./modelCatalog";

interface LlamaNativeBridge {
  loadModel(path: string, params: Record<string, unknown>): Promise<number>;
  generateText(contextId: number, prompt: string, params: Record<string, unknown>): Promise<string>;
  unloadModel(contextId: number): Promise<void>;
  cancel(contextId: number): Promise<void>;
  version?: string;
}

interface OnnxNativeBridge {
  createSession(path: string): Promise<number>;
  runEmbedding(sessionId: number, text: string): Promise<number[]>;
  releaseSession(sessionId: number): Promise<void>;
  version?: string;
}

const llamaBridge = (NativeModules as Record<string, unknown>).LlamaRuntime as
  | LlamaNativeBridge
  | undefined;

const onnxBridge = (NativeModules as Record<string, unknown>).OnnxRuntime as
  | OnnxNativeBridge
  | undefined;

const hasFunctions = (value: unknown, names: string[]): boolean =>
  typeof value === "object" &&
  value !== null &&
  names.every((name) => typeof (value as Record<string, unknown>)[name] === "function");

let cachedStatuses: AiRuntimeStatus[] | null = null;

export const probeRuntimes = async (): Promise<AiRuntimeStatus[]> => {
  let capabilities;
  try {
    capabilities = await getAiCapabilities();
  } catch {
    capabilities = null;
  }

  const statuses: AiRuntimeStatus[] = [
    {
      id: "bundled",
      label: RUNTIME_LABELS.bundled,
      available: true,
      version: "1.0.0",
      kinds: ["llm", "classifier"],
    },
    {
      id: "litert-lm",
      label: RUNTIME_LABELS["litert-lm"],
      available: capabilities?.llm.available === true,
      reason: capabilities?.llm.available ? undefined : capabilities?.llm.reason ?? "LiteRT-LM is not present",
      version: capabilities?.llm.runtimeVersion,
      kinds: ["llm"],
    },
    {
      id: "whisper-cpp",
      label: RUNTIME_LABELS["whisper-cpp"],
      available: capabilities?.asr.available === true,
      reason: capabilities?.asr.available ? undefined : capabilities?.asr.reason ?? "whisper.cpp is not present",
      version: capabilities?.asr.runtimeVersion,
      kinds: ["asr"],
    },
    {
      id: "mlkit",
      label: RUNTIME_LABELS.mlkit,
      available: capabilities?.ocr.available === true,
      reason: capabilities?.ocr.available ? undefined : capabilities?.ocr.reason ?? "ML Kit OCR is not present",
      version: capabilities?.ocr.runtimeVersion,
      kinds: ["ocr"],
    },
    {
      id: "llama-cpp",
      label: RUNTIME_LABELS["llama-cpp"],
      available: hasFunctions(llamaBridge, ["loadModel", "generateText", "unloadModel"]),
      reason: hasFunctions(llamaBridge, ["loadModel", "generateText", "unloadModel"])
        ? undefined
        : "GGUF runtime is not included in this build",
      version: llamaBridge?.version,
      kinds: ["llm"],
    },
    {
      id: "onnx",
      label: RUNTIME_LABELS.onnx,
      available: hasFunctions(onnxBridge, ["createSession", "runEmbedding"]),
      reason: hasFunctions(onnxBridge, ["createSession", "runEmbedding"])
        ? undefined
        : "ONNX Runtime is not included in this build",
      version: onnxBridge?.version,
      kinds: ["embedding", "classifier"],
    },
  ];

  cachedStatuses = statuses;
  return statuses;
};

export const getCachedRuntimeStatuses = (): AiRuntimeStatus[] | null => cachedStatuses;

export const isRuntimeAvailable = async (runtimeId: AiRuntimeId): Promise<boolean> => {
  const statuses = cachedStatuses ?? (await probeRuntimes());
  return statuses.find((status) => status.id === runtimeId)?.available === true;
};

export const requireRuntime = async (entry: AiModelDescriptor): Promise<void> => {
  if (entry.bundled) return;
  const available = await isRuntimeAvailable(entry.runtimeId);
  if (!available) {
    throw new Error(
      `${entry.displayName} needs the ${RUNTIME_LABELS[entry.runtimeId] ?? entry.runtimeId} runtime, which is not part of this build`,
    );
  }
};

/* ------------------------------------------------------------------ */
/* Single-flight model loading                                         */
/* ------------------------------------------------------------------ */

let loadedKey: string | null = null;
let pendingLoad: Promise<void> | null = null;
let llamaContextId: number | null = null;

export const getLoadedModelKey = (): string | null => loadedKey;
export const getLlamaContextId = (): number | null => llamaContextId;

/**
 * Loading is serialised so two features cannot hold two large models at once.
 * A second call for the same model joins the in-flight load instead of
 * allocating another copy.
 */
export const loadLanguageModel = async (
  entry: AiModelDescriptor,
  path: string,
  backend: "CPU" | "GPU",
): Promise<void> => {
  const key = `${entry.id}@${entry.version}`;
  if (loadedKey === key) return;
  if (pendingLoad) await pendingLoad;
  if (loadedKey === key) return;

  pendingLoad = (async () => {
    await releaseLanguageModel();
    if (entry.runtimeId === "litert-lm") {
      const { litertLanguageModel } = await import("./nativeBridge");
      await litertLanguageModel.load(entry.id, path, backend);
    } else if (entry.runtimeId === "llama-cpp") {
      if (!llamaBridge) throw new Error("llama.cpp runtime is unavailable");
      llamaContextId = await llamaBridge.loadModel(path, { backend });
    } else {
      throw new Error(`${entry.runtimeId} cannot run language tasks`);
    }
    loadedKey = key;
  })();

  try {
    await pendingLoad;
  } finally {
    pendingLoad = null;
  }
};

export const releaseLanguageModel = async (): Promise<void> => {
  loadedKey = null;
  if (llamaContextId !== null && llamaBridge) {
    const context = llamaContextId;
    llamaContextId = null;
    try {
      await llamaBridge.unloadModel(context);
    } catch {
      // The context may already be gone after a process restart.
    }
  }
  try {
    const { litertLanguageModel } = await import("./nativeBridge");
    await litertLanguageModel.unload();
  } catch {
    // No engine was loaded, or the native module is absent.
  }
};

export const streamLanguageText = async (
  entry: AiModelDescriptor,
  prompt: string,
  options: { jobId?: string; maxTokens?: number; temperature?: number },
): Promise<string> => {
  if (entry.runtimeId === "litert-lm") {
    const { litertLanguageModel } = await import("./nativeBridge");
    return litertLanguageModel.stream(prompt, options);
  }
  if (entry.runtimeId === "llama-cpp") {
    if (!llamaBridge || llamaContextId === null) throw new Error("llama.cpp runtime is not loaded");
    return llamaBridge.generateText(llamaContextId, prompt, {
      maxTokens: options.maxTokens,
      temperature: options.temperature,
    });
  }
  throw new Error(`${entry.runtimeId} cannot run language tasks`);
};

export const cancelRuntimeJob = async (jobId: string): Promise<void> => {
  if (llamaContextId !== null && llamaBridge) {
    try {
      await llamaBridge.cancel(llamaContextId);
    } catch {
      // Cancellation is best effort.
    }
  }
  const { litertLanguageModel, whisperSpeechRecognizer } = await import("./nativeBridge");
  await litertLanguageModel.cancel(jobId).catch(() => undefined);
  await whisperSpeechRecognizer.cancel(jobId).catch(() => undefined);
};

/** Embedding helper for the optional ONNX runtime. */
export const embedText = async (
  entry: AiModelDescriptor,
  text: string,
): Promise<number[] | null> => {
  if (entry.runtimeId !== "onnx" || !onnxBridge) return null;
  const sessionId = await onnxBridge.createSession(entry.fileName);
  try {
    return await onnxBridge.runEmbedding(sessionId, text);
  } finally {
    await onnxBridge.releaseSession(sessionId).catch(() => undefined);
  }
};
