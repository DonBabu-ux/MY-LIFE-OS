/*
 * MyLifeOS — AI Model Hub service
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Single entry point for the Model Hub UI and for feature code that needs to
 * know what is installed. It owns catalogue seeding, compatibility checks,
 * verified downloads, updates, rollback, deletion and benchmarks.
 */

import RNFS from "react-native-fs";
import DeviceInfo from "react-native-device-info";
import type {
  AiCompatibilityResult,
  AiDownloadState,
  AiModelDescriptor,
  AiResourceMode,
  AiRuntimeStatus,
} from "@shared/entities/AiModel";
import { getCatalogEntry, AI_MODEL_CATALOG } from "./modelCatalog";
import {
  buildModelPath,
  manifestDigest,
  shortChecksum,
} from "./modelManifest";
import {
  checkCompatibility,
  formatStorage,
  getLargeDownloadThresholdMb,
  getResourceMode,
  getResourceSnapshot,
  setLargeDownloadThresholdMb,
  setResourceMode,
} from "./resourceManager";
import {
  getCachedRuntimeStatuses,
  isRuntimeAvailable,
  probeRuntimes,
  requireRuntime,
  releaseLanguageModel,
  loadLanguageModel,
  streamLanguageText,
} from "./modelRuntime";
import {
  cancelModelDownload,
  downloadModel,
  getAllowMobileDownloads,
  getAiMode,
  getDefaultModel,
  getStorage,
  isModelDownloading,
  setAiMode,
  setAllowMobileDownloads,
  setDefaultModel as setLegacyDefaultModel,
} from "./modelManager";
import { deleteAiModel } from "./nativeBridge";
import {
  aiBenchmarkRepository,
  aiExecutionEventRepository,
  aiTaskRunRepository,
  modelCatalogRepository,
  modelDownloadRepository,
  type HubRow,
} from "../../db/repositories/aiModelHubRepositories";
import { aiModelRepository } from "../../db/repositories/aiRepositories";
import { seedCloudProviderPresets } from "./cloudProviders";
import { listPendingAiTasks } from "./aiTaskQueue";
import { uuidv4 } from "../../security/uuid";

export const modelRoot = (): string =>
  `${RNFS.DocumentDirectoryPath.replace(/\/+$/, "")}/ai/models`;

export interface HubModel {
  entry: AiModelDescriptor;
  row: HubRow;
  installed: boolean;
  installedVersion: string | null;
  installedPath: string | null;
  previousVersion: string | null;
  updateAvailable: boolean;
  runtimeAvailable: boolean;
  compatibility: AiCompatibilityResult;
  download: AiDownloadState | null;
  benchmark: HubRow | null;
}

export interface ModelHubView {
  models: HubModel[];
  installed: HubModel[];
  available: HubModel[];
  updates: HubModel[];
  runtimes: AiRuntimeStatus[];
  storage: { usedBytes: number; freeBytes: number; totalBytes: number };
  resourceMode: AiResourceMode;
  allowMobileDownloads: boolean;
  largeDownloadThresholdMb: number;
  mode: "local" | "online" | "automatic";
  pendingTasks: ReturnType<typeof listPendingAiTasks>;
}

const toDownloadState = (row: HubRow | null): AiDownloadState | null => {
  if (!row) return null;
  const status = String(row.status);
  return {
    modelId: String(row.model_id),
    jobId: String(row.job_id),
    status: status as AiDownloadState["status"],
    progress: Number(row.progress ?? 0),
    bytesDownloaded: Number(row.bytes_downloaded ?? 0),
    totalBytes: Number(row.total_bytes ?? 0),
    attempts: Number(row.attempts ?? 0),
    lastError: row.last_error ? String(row.last_error) : null,
    canResume: status === "paused" || status === "failed" || status === "cancelled",
  };
};

/** Mirrors catalogue install state into the legacy AI tables used by features. */
const mirrorToLegacyTables = (entry: AiModelDescriptor, row: HubRow): void => {
  if (entry.bundled) return;
  const installedPath = row.installed_path ? String(row.installed_path) : null;
  const existing = aiModelRepository.get(entry.id);
  aiModelRepository.upsert({
    id: entry.id,
    model_id: entry.id,
    name: entry.displayName,
    provider: entry.runtimeId,
    kind: entry.kind,
    version: row.installed_version ? String(row.installed_version) : entry.version,
    size_bytes: entry.sizeBytes,
    checksum_sha256: entry.checksumSha256,
    source_url: entry.sourceUrl,
    status: installedPath ? "ready" : "not_installed",
    runtime_compatibility: `${entry.runtimeId} · ${entry.acceleration}`,
    local_path: installedPath,
    is_default: existing?.is_default ?? 0,
  });
};

/**
 * Seeds the trusted catalogue, preserves install state and flags updates.
 * Safe to call on every start; it never deletes files or resets user choices.
 */
export const seedModelHub = (): void => {
  seedCloudProviderPresets();
  for (const entry of AI_MODEL_CATALOG) {
    modelCatalogRepository.seed(entry, entry.bundled ? "installed" : "available");
    modelCatalogRepository.refreshMetadata(entry);
    const row = modelCatalogRepository.get(entry.id);
    if (!row) continue;

    if (entry.bundled) {
      modelCatalogRepository.markBundledInstalled(entry.id, entry.version);
      continue;
    }

    const installedPath = row.installed_path ? String(row.installed_path) : null;
    const installedVersion = row.installed_version ? String(row.installed_version) : null;
    if (installedPath && installedVersion) {
      modelCatalogRepository.setStatus(
        entry.id,
        installedVersion === entry.version ? "installed" : "update_available",
      );
      mirrorToLegacyTables(entry, modelCatalogRepository.get(entry.id) ?? row);
    }
  }
};

/** Drops install metadata when the file disappeared outside the app. */
const reconcileMissingFiles = async (rows: HubRow[]): Promise<void> => {
  for (const row of rows) {
    const path = row.installed_path ? String(row.installed_path) : null;
    if (!path) continue;
    try {
      if (!(await RNFS.exists(path))) {
        modelCatalogRepository.markRemoved(String(row.model_id));
        const entry = getCatalogEntry(String(row.model_id));
        if (entry) mirrorToLegacyTables(entry, modelCatalogRepository.get(entry.id) ?? row);
      }
    } catch {
      // A transient filesystem error must not delete metadata.
    }
  }
};

const buildHubModel = (
  entry: AiModelDescriptor,
  row: HubRow,
  runtimes: AiRuntimeStatus[],
  resourceMode: AiResourceMode,
  snapshot: Awaited<ReturnType<typeof getResourceSnapshot>>,
  freeBytes: number | null,
): HubModel => {
  const runtime = runtimes.find((status) => status.id === entry.runtimeId);
  const installedPath = row.installed_path ? String(row.installed_path) : null;
  const installedVersion = row.installed_version ? String(row.installed_version) : null;
  const installed = entry.bundled || Boolean(installedPath);
  const compatibility = checkCompatibility(entry, {
    runtimeAvailable: runtime?.available === true,
    freeStorageBytes: freeBytes,
    snapshot,
    mode: resourceMode,
    checkDownloadSpace: !installed,
  });
  return {
    entry,
    row,
    installed,
    installedVersion: entry.bundled ? entry.version : installedVersion,
    installedPath,
    previousVersion: row.previous_version ? String(row.previous_version) : null,
    updateAvailable: Boolean(installedPath && installedVersion && installedVersion !== entry.version),
    runtimeAvailable: runtime?.available === true,
    compatibility,
    download: toDownloadState(modelDownloadRepository.latestForModel(entry.id)),
    benchmark: aiBenchmarkRepository.latestForModel(entry.id),
  };
};

export const getModelHubView = async (): Promise<ModelHubView> => {
  seedModelHub();
  const rows = modelCatalogRepository.list();
  await reconcileMissingFiles(rows);
  const [runtimes, storage, snapshot, allowMobile] = await Promise.all([
    probeRuntimes(),
    getStorage(),
    getResourceSnapshot(),
    getAllowMobileDownloads(),
  ]);
  const resourceMode = getResourceMode();

  const models: HubModel[] = [];
  for (const row of modelCatalogRepository.list()) {
    const entry = getCatalogEntry(String(row.model_id));
    if (!entry) continue;
    models.push(buildHubModel(entry, row, runtimes, resourceMode, snapshot, storage.availableBytes));
  }

  const installed = models.filter((model) => model.installed);
  const usedBytes = installed.reduce((total, model) => total + model.entry.sizeBytes, 0);

  return {
    models,
    installed,
    available: models.filter((model) => !model.installed),
    updates: models.filter((model) => model.updateAvailable),
    runtimes,
    storage: {
      usedBytes,
      freeBytes: storage.availableBytes,
      totalBytes: storage.totalBytes,
    },
    resourceMode,
    allowMobileDownloads: allowMobile,
    largeDownloadThresholdMb: getLargeDownloadThresholdMb(),
    mode: getAiMode(),
    pendingTasks: listPendingAiTasks(10),
  };
};

export interface InstallOptions {
  /** Set only after the user confirms a download above the size threshold. */
  confirmLargeDownload?: boolean;
  onProgress?: (progress: number) => void;
}

const checkInstalledSize = async (path: string, entry: AiModelDescriptor): Promise<void> => {
  const stat = await RNFS.stat(path);
  const size = Number(stat.size ?? 0);
  if (entry.sizeBytes > 0 && size !== entry.sizeBytes) {
    throw new Error("The installed file does not match the published model size");
  }
};

/**
 * Downloads and installs one model. The native downloader resumes an existing
 * `.part` file with an HTTP Range request and verifies SHA-256 before returning.
 * Nothing is marked installed until that verification and the size check pass.
 */
export const installModel = async (
  modelId: string,
  options: InstallOptions = {},
): Promise<string> => {
  seedModelHub();
  const entry = getCatalogEntry(modelId);
  if (!entry) throw new Error("Unknown model");
  if (entry.bundled) return "builtin";

  const row = modelCatalogRepository.get(modelId);
  if (row?.installed_path && row.installed_version === entry.version) {
    return String(row.installed_path);
  }
  if (isModelDownloading(modelId)) {
    throw new Error("This model is already downloading");
  }

  await requireRuntime(entry);

  const snapshot = await getResourceSnapshot();
  const storage = await getStorage();
  const compatibility = checkCompatibility(entry, {
    runtimeAvailable: true,
    freeStorageBytes: storage.availableBytes,
    snapshot,
    mode: getResourceMode(),
  });
  const blocking = compatibility.issues.filter(
    (issue) => issue !== "device-too-warm" && issue !== "battery-too-low",
  );
  if (blocking.length > 0) {
    throw new Error(compatibility.reasons.join(". "));
  }

  const threshold = getLargeDownloadThresholdMb();
  if (
    entry.sizeBytes > threshold * 1024 * 1024 &&
    !options.confirmLargeDownload
  ) {
    throw new Error(
      `${entry.displayName} is ${formatStorage(entry.sizeBytes)}. Confirm large downloads to continue.`,
    );
  }

  const jobId = uuidv4();
  const targetPath = buildModelPath(modelRoot(), entry.id, entry.version, entry.fileName);
  const attempts = modelDownloadRepository.previousAttempts(modelId) + 1;
  modelDownloadRepository.start({
    modelId,
    version: entry.version,
    jobId,
    totalBytes: entry.sizeBytes,
    targetPath,
    attempts,
  });
  modelCatalogRepository.setStatus(modelId, "downloading");

  try {
    const path = await downloadModel(
      modelId,
      (progress) => {
        modelDownloadRepository.update(jobId, {
          status: "downloading",
          progress,
          bytes_downloaded: Math.round((entry.sizeBytes * progress) / 100),
          attempts,
        });
        options.onProgress?.(progress);
      },
      { version: entry.version, fileName: entry.fileName, jobId },
    );

    modelDownloadRepository.update(jobId, { status: "verifying", progress: 99 });
    modelCatalogRepository.setStatus(modelId, "verifying");
    await checkInstalledSize(path, entry);

    // The native layer verified SHA-256 before returning; this gate rejects an
    // unsafe path before any metadata claims an install.
    const root = `${modelRoot()}/`;
    if (
      !path.startsWith(root) ||
      path.split("/").some((segment) => segment === ".." || segment === ".")
    ) {
      throw new Error("The downloader returned a path outside private model storage");
    }

    modelCatalogRepository.markInstalled(modelId, {
      version: entry.version,
      path,
      checksumVerified: true,
      status: "installed",
    });
    const installedRow = modelCatalogRepository.get(modelId);
    if (installedRow) mirrorToLegacyTables(entry, installedRow);
    modelDownloadRepository.update(jobId, {
      status: "completed",
      progress: 100,
      bytes_downloaded: entry.sizeBytes,
      last_error: null,
    });
    await probeRuntimes();
    return path;
  } catch (error) {
    const messageText = error instanceof Error ? error.message : String(error);
    const cancelled = /cancelled/i.test(messageText);
    modelDownloadRepository.update(jobId, {
      status: cancelled ? "cancelled" : "paused",
      last_error: messageText,
    });
    modelCatalogRepository.setStatus(
      modelId,
      cancelled ? "available" : "error",
      cancelled ? null : messageText,
    );
    throw error;
  }
};

export const resumeModelDownload = async (
  modelId: string,
  options: InstallOptions = {},
): Promise<string> => installModel(modelId, { ...options, confirmLargeDownload: true });

export const cancelModelDownloadFor = async (modelId: string): Promise<void> => {
  await cancelModelDownload(modelId);
  const row = modelDownloadRepository.latestForModel(modelId);
  if (row) {
    modelDownloadRepository.update(String(row.job_id), {
      status: "cancelled",
      last_error: "Cancelled by the user",
    });
  }
  const entry = getCatalogEntry(modelId);
  const catalogRow = modelCatalogRepository.get(modelId);
  if (entry && catalogRow) {
    modelCatalogRepository.setStatus(
      modelId,
      catalogRow.installed_path ? "update_available" : "available",
    );
  }
};

export const removeModel = async (modelId: string): Promise<void> => {
  const entry = getCatalogEntry(modelId);
  if (!entry) throw new Error("Unknown model");
  if (entry.bundled) throw new Error("The built-in engine cannot be removed");
  const row = modelCatalogRepository.get(modelId);
  const paths = [row?.installed_path, row?.previous_path]
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  for (const path of paths) {
    try {
      await deleteAiModel(path);
    } catch {
      // A missing file is already removed; metadata is still cleared below.
    }
  }
  modelCatalogRepository.markRemoved(modelId);
  mirrorToLegacyTables(entry, modelCatalogRepository.get(modelId) ?? {});
  await probeRuntimes();
};

/** Restores the retained previous version without downloading it again. */
export const rollbackModel = async (modelId: string): Promise<string> => {
  const row = modelCatalogRepository.get(modelId);
  const previousPath = row?.previous_path ? String(row.previous_path) : null;
  const previousVersion = row?.previous_version ? String(row.previous_version) : null;
  if (!previousPath || !previousVersion) {
    throw new Error("There is no previous version to restore");
  }
  if (!(await RNFS.exists(previousPath))) {
    throw new Error("The previous version file is no longer on this device");
  }
  modelCatalogRepository.markRolledBack(modelId, previousVersion, previousPath);
  const entry = getCatalogEntry(modelId);
  if (entry) mirrorToLegacyTables(entry, modelCatalogRepository.get(modelId) ?? row ?? {});
  await probeRuntimes();
  return previousPath;
};

export const makeDefaultModel = (modelId: string): void => {
  const entry = getCatalogEntry(modelId);
  if (!entry || entry.bundled) return;
  const row = modelCatalogRepository.get(modelId);
  if (!row?.installed_path) throw new Error("Install the model before making it the default");
  mirrorToLegacyTables(entry, row);
  setLegacyDefaultModel(modelId);
};

export const getDefaultInstalledModel = (kind: "llm" | "asr") => getDefaultModel(kind);

export const setHubAiMode = (mode: "local" | "online" | "automatic"): void => setAiMode(mode);

export const setHubResourceMode = (mode: AiResourceMode): void => setResourceMode(mode);

export const setHubAllowMobileDownloads = (allowed: boolean): Promise<boolean> =>
  setAllowMobileDownloads(allowed);

export const setHubLargeDownloadThreshold = (megabytes: number): void =>
  setLargeDownloadThresholdMb(megabytes);

export const isModelInstalled = (modelId: string): boolean => {
  const entry = getCatalogEntry(modelId);
  if (entry?.bundled) return true;
  const row = modelCatalogRepository.get(modelId);
  return Boolean(row?.installed_path);
};

export const getInstalledPath = (modelId: string): string | null => {
  const row = modelCatalogRepository.get(modelId);
  return row?.installed_path ? String(row.installed_path) : null;
};

export const getModelSecuritySummary = (modelId: string): {
  checksum: string;
  digest: string;
  license: string;
  licenseUrl: string;
} | null => {
  const entry = getCatalogEntry(modelId);
  if (!entry) return null;
  return {
    checksum: shortChecksum(entry.checksumSha256),
    digest: shortChecksum(manifestDigest(entry)),
    license: entry.license.name,
    licenseUrl: entry.license.url,
  };
};

/**
 * Measures real load and generation time on this device. Only an installed
 * language model can be benchmarked; ASR needs a user recording and is left to
 * the recorder screen's own timing.
 */
export const benchmarkModel = async (modelId: string): Promise<HubRow> => {
  const entry = getCatalogEntry(modelId);
  if (!entry) throw new Error("Unknown model");
  if (entry.kind !== "llm" || entry.bundled) {
    throw new Error("Only installed language models can be benchmarked here");
  }
  const path = getInstalledPath(modelId);
  if (!path) throw new Error("Install the model before benchmarking");
  if (!(await isRuntimeAvailable(entry.runtimeId))) {
    throw new Error("The runtime for this model is not available");
  }

  const initStarted = Date.now();
  await loadLanguageModel(entry, path, "CPU");
  const initMs = Date.now() - initStarted;
  const started = Date.now();
  let output = "";
  try {
    output = await streamLanguageText(entry, "Reply with the single word READY.", {
      maxTokens: 8,
      temperature: 0,
    });
  } finally {
    await releaseLanguageModel();
  }
  const durationMs = Math.max(1, Date.now() - started);
  const tokenEstimate = Math.max(1, output.trim().split(/\s+/).filter(Boolean).length);
  let deviceModel = "";
  try {
    deviceModel = DeviceInfo.getModel();
  } catch {
    deviceModel = "";
  }
  aiBenchmarkRepository.create({
    modelId,
    deviceModel,
    backend: "CPU",
    initMs,
    firstTokenMs: null,
    tokensPerSecond: Math.round((tokenEstimate / durationMs) * 1000 * 100) / 100,
    realtimeFactor: null,
    memoryMb: null,
  });
  return aiBenchmarkRepository.latestForModel(modelId) ?? {};
};

export const getTaskHistory = (limit = 20) => aiTaskRunRepository.list(limit);

export const getExecutionEvents = (taskRunId: string) =>
  aiExecutionEventRepository.listForTask(taskRunId);

export const formatBytes = formatStorage;

export { getCachedRuntimeStatuses };
