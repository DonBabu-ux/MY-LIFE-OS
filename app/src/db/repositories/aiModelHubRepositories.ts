/*
 * MyLifeOS — Hybrid AI metadata repositories
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * All SQL for the model hub lives here. Screens never touch SQLite directly.
 */

import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { AiModelDescriptor } from "@shared/entities/AiModel";

export type HubRow = Record<string, any>;

const now = (): string => new Date().toISOString();

const all = (sql: string, params: Array<string | number> = []): HubRow[] =>
  (getDb().executeSync(sql, params).rows ?? []) as unknown as HubRow[];

const first = (sql: string, params: Array<string | number> = []): HubRow | null =>
  all(sql, params)[0] ?? null;

const insert = (table: string, row: HubRow): void => {
  const columns = Object.keys(row);
  const placeholders = columns.map(() => "?").join(", ");
  getDb().executeSync(
    `INSERT OR REPLACE INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
    columns.map((column) => row[column]),
  );
};

const update = (
  table: string,
  idColumn: string,
  id: string,
  patch: HubRow,
  allowed: string[],
  stampColumn = "updated_at",
): void => {
  const entries = Object.entries(patch).filter(([key]) => allowed.includes(key));
  if (entries.length === 0) return;
  const assignments = entries.map(([key]) => `${key} = ?`).join(", ");
  getDb().executeSync(
    `UPDATE ${table} SET ${assignments}${stampColumn ? `, ${stampColumn} = ?` : ""} WHERE ${idColumn} = ?`,
    [
      ...entries.map(([, value]) => value),
      ...(stampColumn ? [now()] : []),
      id,
    ],
  );
};

export const modelCatalogRepository = {
  list(): HubRow[] {
    return all("SELECT * FROM ai_model_catalog ORDER BY recommended DESC, display_name");
  },

  get(modelId: string): HubRow | null {
    return first("SELECT * FROM ai_model_catalog WHERE model_id = ? LIMIT 1", [modelId]);
  },

  /** Catalog metadata is inserted once; installation columns are preserved. */
  seed(entry: AiModelDescriptor, status = "available"): void {
    const existing = this.get(entry.id);
    if (existing) return;
    const stamp = now();
    insert("ai_model_catalog", {
      model_id: entry.id,
      display_name: entry.displayName,
      developer: entry.developer,
      version: entry.version,
      description: entry.description,
      format: entry.format,
      runtime_id: entry.runtimeId,
      kind: entry.kind,
      license_id: entry.license.id,
      license_name: entry.license.name,
      license_url: entry.license.url,
      commercial_use: entry.license.commercialUse ? 1 : 0,
      license_obligations: entry.license.obligations,
      source_url: entry.sourceUrl,
      file_name: entry.fileName,
      size_bytes: entry.sizeBytes,
      checksum_sha256: entry.checksumSha256,
      min_ram_mb: entry.minRamMb,
      recommended_ram_mb: entry.recommendedRamMb,
      acceleration: entry.acceleration,
      languages: JSON.stringify(entry.languages),
      tasks: JSON.stringify(entry.tasks),
      categories: JSON.stringify(entry.categories),
      offline_capable: entry.offlineCapable ? 1 : 0,
      bundled: entry.bundled ? 1 : 0,
      recommended: entry.recommended ? 1 : 0,
      quality_tier: entry.qualityTier,
      speed_tier: entry.speedTier,
      status,
      created_at: stamp,
      updated_at: stamp,
    });
  },

  /** Only the metadata columns are refreshed; install state is never reset. */
  refreshMetadata(entry: AiModelDescriptor): void {
    const existing = this.get(entry.id);
    if (!existing) {
      this.seed(entry);
      return;
    }
    update(
      "ai_model_catalog",
      "model_id",
      entry.id,
      {
        display_name: entry.displayName,
        developer: entry.developer,
        version: entry.version,
        description: entry.description,
        format: entry.format,
        runtime_id: entry.runtimeId,
        kind: entry.kind,
        license_id: entry.license.id,
        license_name: entry.license.name,
        license_url: entry.license.url,
        commercial_use: entry.license.commercialUse ? 1 : 0,
        license_obligations: entry.license.obligations,
        source_url: entry.sourceUrl,
        file_name: entry.fileName,
        size_bytes: entry.sizeBytes,
        checksum_sha256: entry.checksumSha256,
        min_ram_mb: entry.minRamMb,
        recommended_ram_mb: entry.recommendedRamMb,
        acceleration: entry.acceleration,
        languages: JSON.stringify(entry.languages),
        tasks: JSON.stringify(entry.tasks),
        categories: JSON.stringify(entry.categories),
        offline_capable: entry.offlineCapable ? 1 : 0,
        bundled: entry.bundled ? 1 : 0,
        recommended: entry.recommended ? 1 : 0,
        quality_tier: entry.qualityTier,
        speed_tier: entry.speedTier,
      },
      [
        "display_name", "developer", "version", "description", "format",
        "runtime_id", "kind", "license_id", "license_name", "license_url",
        "commercial_use", "license_obligations", "source_url", "file_name",
        "size_bytes", "checksum_sha256", "min_ram_mb", "recommended_ram_mb",
        "acceleration", "languages", "tasks", "categories", "offline_capable",
        "bundled", "recommended", "quality_tier", "speed_tier",
      ],
    );
  },

  setStatus(modelId: string, status: string, lastError: string | null = null): void {
    update("ai_model_catalog", "model_id", modelId, { status, last_error: lastError }, [
      "status", "last_error",
    ]);
  },

  /**
   * Marks a verified install. The previous install is retained (path + version)
   * until the user confirms an update, so rollback never needs a re-download.
   */
  markInstalled(
    modelId: string,
    input: {
      version: string;
      path: string;
      status?: "installed" | "update_available";
      checksumVerified: boolean;
    },
  ): void {
    const current = this.get(modelId);
    const keepPrevious = Boolean(current?.installed_path) && current?.installed_version !== input.version;
    update(
      "ai_model_catalog",
      "model_id",
      modelId,
      {
        status: input.status ?? "installed",
        installed_version: input.version,
        installed_path: input.path,
        installed_at: now(),
        verified_at: input.checksumVerified ? now() : null,
        previous_version: keepPrevious ? current?.installed_version ?? null : current?.previous_version ?? null,
        previous_path: keepPrevious ? current?.installed_path ?? null : current?.previous_path ?? null,
        last_error: null,
      },
      [
        "status", "installed_version", "installed_path", "installed_at",
        "verified_at", "previous_version", "previous_path", "last_error",
      ],
    );
  },

  markRemoved(modelId: string): void {
    update(
      "ai_model_catalog",
      "model_id",
      modelId,
      {
        status: "available",
        installed_path: null,
        installed_version: null,
        previous_version: null,
        previous_path: null,
        verified_at: null,
        installed_at: null,
      },
      [
        "status", "installed_path", "installed_version", "previous_version",
        "previous_path", "verified_at", "installed_at",
      ],
    );
  },

  /** The compiled-in engine has no file but is always installed. */
  markBundledInstalled(modelId: string, version: string): void {
    update(
      "ai_model_catalog",
      "model_id",
      modelId,
      {
        status: "installed",
        installed_version: version,
        installed_path: null,
        verified_at: now(),
      },
      ["status", "installed_version", "installed_path", "verified_at"],
    );
  },

  /** Swaps the current install with the retained previous version. */
  markRolledBack(modelId: string, version: string, path: string): void {
    const current = this.get(modelId);
    update(
      "ai_model_catalog",
      "model_id",
      modelId,
      {
        status: "installed",
        installed_version: version,
        installed_path: path,
        previous_version: current?.installed_version ?? null,
        previous_path: current?.installed_path ?? null,
        verified_at: now(),
        last_error: null,
      },
      [
        "status", "installed_version", "installed_path", "previous_version",
        "previous_path", "verified_at", "last_error",
      ],
    );
  },
};

export const modelDownloadRepository = {
  start(input: {
    modelId: string;
    version: string;
    jobId: string;
    totalBytes: number;
    targetPath: string;
    attempts: number;
  }): string {
    const stamp = now();
    insert("ai_model_downloads", {
      job_id: input.jobId,
      model_id: input.modelId,
      version: input.version,
      status: "downloading",
      progress: 0,
      bytes_downloaded: 0,
      total_bytes: input.totalBytes,
      attempts: input.attempts,
      target_path: input.targetPath,
      last_error: null,
      created_at: stamp,
      updated_at: stamp,
    });
    return input.jobId;
  },

  update(jobId: string, patch: HubRow): void {
    update(
      "ai_model_downloads",
      "job_id",
      jobId,
      patch,
      [
        "status", "progress", "bytes_downloaded", "total_bytes", "attempts",
        "target_path", "last_error",
      ],
    );
  },

  get(jobId: string): HubRow | null {
    return first("SELECT * FROM ai_model_downloads WHERE job_id = ? LIMIT 1", [jobId]);
  },

  latestForModel(modelId: string): HubRow | null {
    return first(
      "SELECT * FROM ai_model_downloads WHERE model_id = ? ORDER BY created_at DESC LIMIT 1",
      [modelId],
    );
  },

  listActive(): HubRow[] {
    return all(
      "SELECT * FROM ai_model_downloads WHERE status IN ('queued','downloading','paused','verifying') ORDER BY created_at DESC",
    );
  },

  previousAttempts(modelId: string): number {
    const row = first(
      "SELECT MAX(attempts) AS attempts FROM ai_model_downloads WHERE model_id = ?",
      [modelId],
    );
    return Number(row?.attempts ?? 0);
  },
};

export const aiTaskRunRepository = {
  create(input: {
    task: string;
    capability: string;
    mode: string;
    inputKind?: string;
    inputRef?: string | null;
    inputText: string;
    status?: string;
    reason?: string | null;
    maxAttempts?: number;
    id?: string;
  }): string {
    const id = input.id ?? uuidv4();
    const stamp = now();
    insert("ai_task_runs", {
      id,
      task_id: input.task,
      capability: input.capability,
      mode_requested: input.mode,
      status: input.status ?? "queued",
      input_kind: input.inputKind ?? "text",
      input_ref: input.inputRef ?? null,
      input_text: input.inputText,
      decision_tier: null,
      model_id: null,
      provider_id: null,
      reason: input.reason ?? null,
      attempts: 0,
      max_attempts: input.maxAttempts ?? 3,
      last_error: null,
      output_ref: null,
      created_at: stamp,
      updated_at: stamp,
      completed_at: null,
    });
    return id;
  },

  update(id: string, patch: HubRow): void {
    update(
      "ai_task_runs",
      "id",
      id,
      patch,
      [
        "status", "decision_tier", "model_id", "provider_id", "reason",
        "attempts", "last_error", "output_ref", "completed_at", "input_text",
      ],
    );
  },

  get(id: string): HubRow | null {
    return first("SELECT * FROM ai_task_runs WHERE id = ? LIMIT 1", [id]);
  },

  list(limit = 50): HubRow[] {
    return all("SELECT * FROM ai_task_runs ORDER BY created_at DESC LIMIT ?", [limit]);
  },

  listFailed(limit = 20): HubRow[] {
    return all(
      "SELECT * FROM ai_task_runs WHERE status IN ('failed','queued','waiting_for_consent') AND attempts < max_attempts ORDER BY updated_at DESC LIMIT ?",
      [limit],
    );
  },

  listQueued(limit = 20): HubRow[] {
    return all(
      "SELECT * FROM ai_task_runs WHERE status = 'queued' AND attempts < max_attempts ORDER BY created_at LIMIT ?",
      [limit],
    );
  },

  pendingCount(): number {
    return Number(
      first(
        "SELECT COUNT(*) AS total FROM ai_task_runs WHERE status IN ('queued','running','waiting_for_consent')",
      )?.total ?? 0,
    );
  },
};

export const aiExecutionEventRepository = {
  create(input: {
    taskRunId: string;
    attempt: number;
    tier: string;
    runtimeId?: string | null;
    modelId?: string | null;
    providerId?: string | null;
    reason?: string | null;
    status: string;
    errorCode?: string | null;
    durationMs?: number;
  }): string {
    const id = uuidv4();
    insert("ai_execution_events", {
      id,
      task_run_id: input.taskRunId,
      attempt: input.attempt,
      tier: input.tier,
      runtime_id: input.runtimeId ?? null,
      model_id: input.modelId ?? null,
      provider_id: input.providerId ?? null,
      decision_reason: input.reason ?? null,
      status: input.status,
      error_code: input.errorCode ?? null,
      duration_ms: input.durationMs ?? 0,
      created_at: now(),
    });
    return id;
  },

  listForTask(taskRunId: string): HubRow[] {
    return all(
      "SELECT * FROM ai_execution_events WHERE task_run_id = ? ORDER BY created_at",
      [taskRunId],
    );
  },
};

export const cloudProviderRepository = {
  list(): HubRow[] {
    return all("SELECT * FROM ai_cloud_providers ORDER BY display_name");
  },

  get(providerId: string): HubRow | null {
    return first("SELECT * FROM ai_cloud_providers WHERE provider_id = ? LIMIT 1", [providerId]);
  },

  upsert(input: {
    id: string;
    displayName: string;
    endpoint: string;
    model: string;
    enabled?: boolean;
    consentGranted?: boolean;
    dataPolicy?: string;
  }): void {
    const existing = this.get(input.id);
    const stamp = now();
    insert("ai_cloud_providers", {
      provider_id: input.id,
      display_name: input.displayName,
      endpoint: input.endpoint,
      model: input.model,
      enabled: input.enabled ?? existing?.enabled ?? 0,
      consent_granted: input.consentGranted ?? existing?.consent_granted ?? 0,
      consent_at: existing?.consent_at ?? null,
      data_policy: input.dataPolicy ?? existing?.data_policy ?? "",
      created_at: existing?.created_at ?? stamp,
      updated_at: stamp,
    });
  },

  setConsent(providerId: string, granted: boolean): void {
    update(
      "ai_cloud_providers",
      "provider_id",
      providerId,
      { consent_granted: granted ? 1 : 0, consent_at: granted ? now() : null },
      ["consent_granted", "consent_at"],
    );
  },

  setEnabled(providerId: string, enabled: boolean): void {
    update("ai_cloud_providers", "provider_id", providerId, { enabled: enabled ? 1 : 0 }, ["enabled"]);
  },
};

export const aiBenchmarkRepository = {
  create(input: {
    modelId: string;
    deviceModel: string;
    backend: string;
    initMs: number;
    firstTokenMs: number | null;
    tokensPerSecond: number | null;
    realtimeFactor: number | null;
    memoryMb: number | null;
  }): string {
    const id = uuidv4();
    insert("ai_model_benchmarks", {
      id,
      model_id: input.modelId,
      device_model: input.deviceModel,
      backend: input.backend,
      init_ms: input.initMs,
      first_token_ms: input.firstTokenMs,
      tokens_per_second: input.tokensPerSecond,
      realtime_factor: input.realtimeFactor,
      memory_mb: input.memoryMb,
      created_at: now(),
    });
    return id;
  },

  latestForModel(modelId: string): HubRow | null {
    return first(
      "SELECT * FROM ai_model_benchmarks WHERE model_id = ? ORDER BY created_at DESC LIMIT 1",
      [modelId],
    );
  },

  list(modelId?: string, limit = 20): HubRow[] {
    if (modelId) {
      return all(
        "SELECT * FROM ai_model_benchmarks WHERE model_id = ? ORDER BY created_at DESC LIMIT ?",
        [modelId, limit],
      );
    }
    return all("SELECT * FROM ai_model_benchmarks ORDER BY created_at DESC LIMIT ?", [limit]);
  },
};
