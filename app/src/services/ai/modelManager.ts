/*
 * MyLifeOS — On-demand model manager
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import RNFS from "react-native-fs";
import {
  aiJobRepository,
  aiModelRepository,
  modelPreferenceRepository,
  type AiRow,
} from "../../db/repositories/aiRepositories";
import {
  callNative,
  cancelAiModelDownload,
  deleteAiModel,
  downloadAiModel,
  getAiStorageInfo,
  refreshAiCapabilities,
  subscribeToAiProgress,
} from "./nativeBridge";
import { AiUnavailableError, type StorageInfo } from "./types";
import {
  assertSafeFileName,
  assertSafeModelId,
  assertSafeVersion,
} from "./modelManifest";

const HF_LITERT = "https://huggingface.co/litert-community";
const HF_WHISPER = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main";

export const KNOWN_MODELS = [
  {
    id: "gemma-4-E2B-it-litertlm",
    name: "Gemma 4 E2B IT",
    provider: "litert-lm",
    kind: "llm",
    version: "1",
    sizeBytes: 2_588_147_712,
    checksumSha256: "181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c",
    sourceUrl: `${HF_LITERT}/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm`,
    runtime: "LiteRT-LM / CPU+GPU",
    recommended: true,
  },
  {
    id: "gemma-4-E4B-it-litertlm",
    name: "Gemma 4 E4B IT (optional)",
    provider: "litert-lm",
    kind: "llm",
    version: "1",
    sizeBytes: 3_659_530_240,
    checksumSha256: "0b2a8980ce155fd97673d8e820b4d29d9c7d99b8fa6806f425d969b145bd52e0",
    sourceUrl: `${HF_LITERT}/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it.litertlm`,
    runtime: "LiteRT-LM / GPU recommended",
    recommended: false,
  },
  {
    id: "whisper-base",
    name: "Whisper Base multilingual",
    provider: "whisper.cpp",
    kind: "asr",
    version: "1",
    sizeBytes: 147_951_465,
    checksumSha256: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
    sourceUrl: `${HF_WHISPER}/ggml-base.bin`,
    runtime: "whisper.cpp / CPU",
    recommended: true,
  },
  {
    id: "whisper-tiny",
    name: "Whisper Tiny (optional)",
    provider: "whisper.cpp",
    kind: "asr",
    version: "1",
    sizeBytes: 77_691_713,
    checksumSha256: "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
    sourceUrl: `${HF_WHISPER}/ggml-tiny.bin`,
    runtime: "whisper.cpp / CPU",
    recommended: false,
  },
  {
    id: "whisper-small",
    name: "Whisper Small (optional)",
    provider: "whisper.cpp",
    kind: "asr",
    version: "1",
    sizeBytes: 487_601_967,
    checksumSha256: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
    sourceUrl: `${HF_WHISPER}/ggml-small.bin`,
    runtime: "whisper.cpp / CPU",
    recommended: false,
  },
] as const;

export type KnownModel = (typeof KNOWN_MODELS)[number];

const activeDownloads = new Map<string, string>();
const cancelledDownloads = new Set<string>();

const modelDirectory = async (id: string, version = "1"): Promise<string> => {
  const path = `${RNFS.DocumentDirectoryPath}/ai/models/${assertSafeModelId(id)}/${assertSafeVersion(version)}`;
  await RNFS.mkdir(path);
  return path;
};

/** Preserves every stored field while changing only the caller's patch. */
const patchModel = (model: AiRow, patch: Partial<AiRow>): void => {
  aiModelRepository.upsert({
    ...model,
    id: model.id,
    model_id: model.model_id ?? model.id,
    name: model.name ?? model.id,
    kind: model.kind ?? "llm",
    ...patch,
  });
};

/** Seeds metadata only. Existing records and user choices are never replaced. */
export const seedKnownModels = (): void => {
  for (const model of KNOWN_MODELS) {
    if (aiModelRepository.get(model.id)) continue;
    aiModelRepository.upsert({
      id: model.id,
      model_id: model.id,
      name: model.name,
      provider: model.provider,
      kind: model.kind,
      version: model.version,
      size_bytes: model.sizeBytes,
      checksum_sha256: model.checksumSha256,
      source_url: model.sourceUrl,
      status: "not_installed",
      runtime_compatibility: model.runtime,
      is_default: model.recommended ? 1 : 0,
    });
  }
};

export const listModels = (): AiRow[] => {
  seedKnownModels();
  return aiModelRepository.list();
};

export const getStorage = async (): Promise<StorageInfo> => {
  try {
    return await getAiStorageInfo();
  } catch {
    return { availableBytes: 0, totalBytes: 0 };
  }
};

/** Wi-Fi is the default. Mobile downloads require this explicit, persisted opt-in. */
export const setAllowMobileDownloads = (allowed: boolean): Promise<boolean> =>
  callNative<boolean>("setAllowMobileDownloads", allowed);

export const getAllowMobileDownloads = async (): Promise<boolean> => {
  try {
    return Boolean(await callNative<boolean>("getAllowMobileDownloads"));
  } catch {
    return false;
  }
};

/**
 * Downloads one explicitly requested model into app-private storage. Progress
 * events come from the native module; checksum verification is performed there
 * before the record is marked ready.
 */
export const downloadModel = async (
  modelId: string,
  onProgress?: (progress: number) => void,
  options: { version?: string; fileName?: string; jobId?: string } = {},
): Promise<string> => {
  seedKnownModels();
  const model = aiModelRepository.get(modelId);
  if (!model?.source_url) {
    throw new AiUnavailableError("model", "This model has no verified download source");
  }

  cancelledDownloads.delete(modelId);
  const jobId = aiJobRepository.create("model_download", "local", modelId, modelId, options.jobId);
  activeDownloads.set(modelId, jobId);
  const version = options.version ?? String(model.version ?? "1");
  const removeListener = onProgress
    ? subscribeToAiProgress(jobId, onProgress)
    : () => undefined;

  try {
    aiJobRepository.update(jobId, { status: "running", progress: 0 });
    patchModel(model, { status: "downloading" });
    const directory = await modelDirectory(modelId, version);
    const fileName = assertSafeFileName(
      options.fileName ?? String(model.source_url).split("/").pop() ?? `${modelId}.bin`,
    );
    const targetPath = `${directory}/${fileName}`;
    const result = await downloadAiModel(
      jobId,
      modelId,
      String(model.source_url),
      targetPath,
      String(model.checksum_sha256 ?? ""),
      Number(model.size_bytes ?? 0),
    );
    if (cancelledDownloads.has(modelId)) {
      throw new AiUnavailableError("model", "Model download was cancelled");
    }

    const checksum = result.checksum.trim().toLowerCase();
    const expectedChecksum = String(model.checksum_sha256 ?? "").trim().toLowerCase();
    const verified =
      expectedChecksum.length > 0 &&
      checksum === expectedChecksum &&
      /^[a-f0-9]{64}$/.test(checksum);
    patchModel(model, {
      status: verified ? "ready" : "verification_failed",
      local_path: result.path,
      version,
      size_bytes: result.size || Number(model.size_bytes || 0),
      checksum_sha256: verified ? checksum : model.checksum_sha256,
    });
    aiJobRepository.update(jobId, {
      status: verified ? "completed" : "failed",
      progress: 100,
      output_ref: result.path,
      error: verified ? null : "Model checksum could not be verified",
    });
    await refreshAiCapabilities();
    if (!verified) {
      throw new AiUnavailableError("model", "Model checksum could not be verified");
    }
    return result.path;
  } catch (error) {
    const cancelled = cancelledDownloads.has(modelId);
    aiJobRepository.update(jobId, {
      status: cancelled ? "cancelled" : "failed",
      error: cancelled ? null : error instanceof Error ? error.message : String(error),
    });
    patchModel(model, { status: cancelled ? "not_installed" : "error" });
    throw error;
  } finally {
    activeDownloads.delete(modelId);
    cancelledDownloads.delete(modelId);
    removeListener();
  }
};

export const isModelDownloading = (modelId: string): boolean =>
  activeDownloads.has(modelId);

export const cancelModelDownload = async (modelId: string): Promise<void> => {
  const jobId = activeDownloads.get(modelId);
  if (!jobId) return;
  cancelledDownloads.add(modelId);
  aiJobRepository.update(jobId, { status: "cancelled" });
  try {
    await cancelAiModelDownload(jobId);
  } catch (error) {
    cancelledDownloads.delete(modelId);
    throw error;
  }
};

export const getLlmBackend = (): string =>
  modelPreferenceRepository.get("llm_backend", "CPU").toUpperCase();

export const setLlmBackend = (backend: "CPU" | "GPU"): void => {
  modelPreferenceRepository.set("llm_backend", backend);
};

export const deleteModel = async (modelId: string): Promise<void> => {
  const model = aiModelRepository.get(modelId);
  if (!model) return;
  if (model.local_path) {
    try {
      await deleteAiModel(String(model.local_path));
    } catch {
      // Keep metadata so the user can retry; do not pretend deletion succeeded.
      throw new AiUnavailableError("model", "The model file could not be removed");
    }
  }
  // Keep the published checksum so a later reinstall is verified again.
  patchModel(model, {
    status: "not_installed",
    local_path: null,
  });
  await refreshAiCapabilities();
};

export const setDefaultModel = (modelId: string): void => {
  aiModelRepository.setDefault(modelId);
  modelPreferenceRepository.set("default_model", modelId);
};

export const getDefaultModel = (kind: "llm" | "asr"): AiRow | null => {
  const preferred = aiModelRepository.get(
    modelPreferenceRepository.get(`default_${kind}_model`, ""),
  );
  if (preferred && preferred.kind === kind && preferred.status === "ready") return preferred;
  const models = listModels().filter(
    (model) => model.kind === kind && model.status === "ready",
  );
  return models.find((model) => model.is_default === 1) ?? models[0] ?? null;
};

export const setAiMode = (mode: "local" | "online" | "automatic"): void => {
  modelPreferenceRepository.set("mode", mode);
};

export const getAiMode = (): "local" | "online" | "automatic" => {
  const mode = modelPreferenceRepository.get("mode", "local");
  return mode === "online" || mode === "automatic" ? mode : "local";
};
