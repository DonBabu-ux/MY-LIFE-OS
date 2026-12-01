/*
 * MyLifeOS — Hybrid AI model contracts
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * Pure contracts shared by the app, the optional server and documentation.
 * No React Native or Node APIs may be imported here.
 */

/** A concrete inference runtime compiled into the native application. */
export type AiRuntimeId =
  | "bundled"
  | "litert-lm"
  | "llama-cpp"
  | "whisper-cpp"
  | "onnx"
  | "mlkit";

/** On-disk weight format. `builtin` needs no downloaded file. */
export type AiModelFormat = "builtin" | "litertlm" | "gguf" | "ggml" | "onnx";

export type AiModelKind = "llm" | "asr" | "ocr" | "embedding" | "classifier";

/** User-facing AI task families used by the router. */
export type AiTaskId =
  | "writer"
  | "humanizer"
  | "summarizer"
  | "grammar"
  | "translator"
  | "transcription"
  | "voice_notes"
  | "document_scan"
  | "document_summary"
  | "pdf_assistant"
  | "office_writer"
  | "sheets_insights"
  | "slides_builder"
  | "image_generation"
  | "study_assistant"
  | "complex_reasoning";

/** Which execution tier handled (or will handle) a task. */
export type AiExecutionTier = "local" | "bundled" | "cloud" | "queued";

export type AiResourceMode = "battery_saver" | "balanced" | "performance";

export type AiModelStatus =
  | "available"
  | "downloading"
  | "verifying"
  | "installed"
  | "update_available"
  | "error"
  | "verification_failed";

export type AiDownloadStatus =
  | "queued"
  | "downloading"
  | "paused"
  | "verifying"
  | "completed"
  | "failed"
  | "cancelled";

export type AiTaskRunStatus =
  | "queued"
  | "running"
  | "waiting_for_consent"
  | "completed"
  | "failed"
  | "cancelled";

export interface AiModelLicense {
  /** SPDX identifier where one exists, otherwise the licence's proper name. */
  id: string;
  name: string;
  url: string;
  /** Whether the licence permits commercial use on-device by end users. */
  commercialUse: boolean;
  /** Share-alike, non-commercial or other obligations shown in the UI. */
  obligations: string;
}

/**
 * One catalogue entry. Everything here is verifiable metadata: the checksum is
 * the SHA-256 published by the file host and the licence is the upstream one.
 */
export interface AiModelDescriptor {
  id: string;
  displayName: string;
  developer: string;
  version: string;
  description: string;
  format: AiModelFormat;
  runtimeId: AiRuntimeId;
  kind: AiModelKind;
  license: AiModelLicense;
  sourceUrl: string;
  /** File name only. Never a path fragment supplied by a user or server. */
  fileName: string;
  sizeBytes: number;
  checksumSha256: string;
  minRamMb: number;
  recommendedRamMb: number;
  /** "cpu" | "gpu-optional" | "gpu-preferred" | "npu-optional" */
  acceleration: string;
  languages: string[];
  /** AI task families this model can serve. */
  tasks: AiTaskId[];
  offlineCapable: boolean;
  /** True only for the compiled-in baseline engine. */
  bundled: boolean;
  recommended: boolean;
  /** 1 (basic) – 5 (excellent), used by the router's quality score. */
  qualityTier: number;
  /** 1 (slow) – 5 (fast), used by the router's speed score. */
  speedTier: number;
  /** Short labels for the hub filters. */
  categories: string[];
}

export interface AiRuntimeStatus {
  id: AiRuntimeId;
  label: string;
  available: boolean;
  version?: string;
  reason?: string;
  kinds: AiModelKind[];
}

export interface AiResourceSnapshot {
  /** Total physical RAM reported by the OS, in MiB. */
  totalRamMb: number | null;
  /** RAM the application may realistically use; advertised RAM is not assumed. */
  appRamBudgetMb: number | null;
  freeStorageBytes: number | null;
  batteryLevel: number | null;
  isCharging: boolean | null;
  lowPowerMode: boolean | null;
  /** Android thermal status: 0 none … 6 shutdown. */
  thermalStatus: number | null;
  /** Reserved for platforms that expose process CPU load. */
  cpuLoadPercent: number | null;
}

export type AiCompatibilityIssue =
  | "runtime-unavailable"
  | "insufficient-ram"
  | "insufficient-storage"
  | "unsupported-abi"
  | "unsupported-format"
  | "device-too-warm"
  | "battery-too-low"
  | "metered-network"
  | "download-too-large";

export interface AiCompatibilityResult {
  compatible: boolean;
  issues: AiCompatibilityIssue[];
  /** Human-readable explanation for every issue. */
  reasons: string[];
}

export interface AiModelHubSnapshot {
  catalog: AiModelDescriptor[];
  installedIds: string[];
  updateIds: string[];
  downloads: Record<string, AiDownloadState>;
  storage: {
    usedBytes: number;
    freeBytes: number;
    totalBytes: number;
  };
  runtimes: AiRuntimeStatus[];
  resourceMode: AiResourceMode;
  allowMobileDownloads: boolean;
  largeDownloadThresholdMb: number;
  failedTasks: AiQueuedTask[];
}

export interface AiDownloadState {
  modelId: string;
  jobId: string;
  status: AiDownloadStatus;
  progress: number;
  bytesDownloaded: number;
  totalBytes: number;
  attempts: number;
  lastError?: string | null;
  canResume: boolean;
}

export interface AiRouterInput {
  task: AiTaskId;
  capability: AiModelKind;
  /** User preference: local-only, automatic or explicit cloud. */
  mode: "local" | "automatic" | "online";
  /** Local models that are installed and whose checksum was verified. */
  candidates: Array<{
    id: string;
    runtimeId: AiRuntimeId;
    kind: AiModelKind;
    minRamMb: number;
    qualityTier: number;
    speedTier: number;
    offlineCapable: boolean;
  }>;
  runtimes: Record<string, boolean>;
  resources: AiResourceSnapshot;
  resourceMode: AiResourceMode;
  /** Result of the last connectivity probe; `null` means unknown. */
  networkAvailable: boolean | null;
  cloudConfigured: boolean;
  /** Per-request consent. Persisted provider consent is checked separately. */
  cloudConsent: boolean;
  /** True when a bundled deterministic engine can serve this task. */
  bundledAvailable: boolean;
  /** Whether the caller accepts an offline queue instead of a hard failure. */
  queueWhenOffline: boolean;
  taskNeedsModel: boolean;
}

export interface AiRouterDecision {
  tier: AiExecutionTier | "blocked";
  runtimeId?: AiRuntimeId;
  modelId?: string;
  reason: string;
  consentRequired: boolean;
  /** Higher is better. Used for logging and UI explanations, never silently. */
  score: number;
  queuedReason?: string;
}

export interface AiCloudProviderDescriptor {
  id: string;
  displayName: string;
  /** Backend endpoint that holds the provider credential. Never a provider API key. */
  endpoint: string;
  model: string;
  enabled: boolean;
  consentGranted: boolean;
  consentAt?: string | null;
  dataPolicy: string;
}

export interface AiQueuedTask {
  id: string;
  task: AiTaskId;
  status: AiTaskRunStatus;
  modeRequested: string;
  inputRef: string | null;
  inputText: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiBenchmarkResult {
  modelId: string;
  deviceModel: string;
  backend: string;
  initMs: number;
  firstTokenMs: number | null;
  tokensPerSecond: number | null;
  realtimeFactor: number | null;
  memoryMb: number | null;
  createdAt: string;
}
