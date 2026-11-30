import { ai_usage_ledger, ai_usage_reservations } from "../../../db/client";
import { uuidv4 } from "@security/uuid";

/** Record an AI usage event in the local ledger. */
export const recordAiUsage = ({
  userId,
  modelId,
  modelVersion,
  operation,
  inputTokens = 0,
  outputTokens = 0,
  audioMinutes = 0,
  imageOperations = 0,
  documentOperations = 0,
  jobDurationMs = 0,
  estimatedConsumption = 0,
}: {
  userId: string;
  modelId: string;
  modelVersion?: string;
  operation: string;
  inputTokens?: number;
  outputTokens?: number;
  audioMinutes?: number;
  imageOperations?: number;
  documentOperations?: number;
  jobDurationMs?: number;
  estimatedConsumption?: number;
}) => {
  const id = uuidv4();
  const now = new Date().toISOString();

  // Insert into the local usage ledger
  // @ts-ignore: raw SQL injection through trusted internal API
  ai_usage_ledger.executeSync(`
    INSERT INTO ai_usage_ledger
      (id, user_id, model_id, model_version, operation, input_tokens, output_tokens,
       audio_minutes, image_operations, document_operations, job_duration_ms,
       timestamp, estimated_consumption, created_at, updated_at, deleted_at)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
  `, [id, userId, modelId, modelVersion, operation, inputTokens, outputTokens,
    audioMinutes, imageOperations, documentOperations, jobDurationMs, now,
    estimatedConsumption || 0]);
};

/** Get usage summary for a user within a date range. */
export const getUsageSummary = (userId: string, startDate: string, endDate: string) => {
  // @ts-ignore: raw SQL injection through trusted internal API
  const result = ai_usage_ledger.executeSync(`
    SELECT
      model_id,
      model_version,
      operation,
      SUM(input_tokens) as total_input_tokens,
      SUM(output_tokens) as total_output_tokens,
      SUM(audio_minutes) as total_audio_minutes,
      SUM(image_operations) as total_image_operations,
      SUM(document_operations) as total_document_operations,
      SUM(job_duration_ms) as total_job_duration_ms,
      COUNT(*) as operation_count,
      MIN(timestamp) as first_usage,
      MAX(timestamp) as last_usage
    FROM ai_usage_ledger
    WHERE user_id = ? AND timestamp BETWEEN ? AND ? AND deleted_at IS NULL
    GROUP BY model_id, model_version, operation
  `, [userId, startDate, endDate]);

  return (result.rows ?? []).map((row: any) => ({
    modelId: row.model_id,
    modelVersion: row.model_version,
    operation: row.operation,
    totalInputTokens: Number(row.total_input_tokens ?? 0),
    totalOutputTokens: Number(row.total_output_tokens ?? 0),
    totalAudioMinutes: Number(row.total_audio_minutes ?? 0),
    totalImageOperations: Number(row.total_image_operations ?? 0),
    totalDocumentOperations: Number(row.total_document_operations ?? 0),
    totalJobDurationMs: Number(row.total_job_duration_ms ?? 0),
    operationCount: Number(row.operation_count ?? 0),
    firstUsage: row.first_usage,
    lastUsage: row.last_usage,
  }));
};

/** Check if a user has remaining allowance for a package. */
export const checkAllowance = (
  userId: string,
  packageDuration: "daily" | "weekly" | "monthly" | "annual",
  allowance: number,
): { hasRemaining: boolean; used: number; remaining: number } => {
  const now = new Date();
  const startDates: Record<string, string> = {
    daily: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(),
    weekly: new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).toISOString(),
    monthly: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(),
    annual: new Date(now.getFullYear() - 1, 0, 1).toISOString(),
  };

  const startDate = startDates[packageDuration];

  // @ts-ignore: raw SQL injection through trusted internal API
  const result = ai_usage_ledger.executeSync(`
    SELECT
      SUM(estimated_consumption) as total_consumed
    FROM ai_usage_ledger
    WHERE user_id = ? AND timestamp >= ? AND deleted_at IS NULL
  `, [userId, startDate]);

  const row = (result.rows?? [])[0] as { total_consumed?: number };
  const used = Number(row.total_consumed ?? 0);
  const remaining = Math.max(0, allowance - used);

  return {
    hasRemaining: remaining > 0,
    used,
    remaining,
  };
};

/** Reserve allowance for an upcoming operation, preventing double-counting. */
export const reserveAllowance = ({
  userId,
  modelId,
  operation,
  inputTokens = 0,
  outputTokens = 0,
  audioMinutes = 0,
  imageOperations = 0,
  documentOperations = 0,
  jobDurationMs = 0,
}: {
  userId: string;
  modelId: string;
  operation: string;
  inputTokens?: number;
  outputTokens?: number;
  audioMinutes?: number;
  imageOperations?: number;
  documentOperations?: number;
  jobDurationMs?: number;
}) => {
  const id = uuidv4();
  const now = new Date().toISOString();

  // Create a reservation record
  // @ts-ignore: raw SQL injection through trusted internal API
  ai_usage_reservations.executeSync(`
    INSERT INTO ai_usage_reservations
      (id, user_id, model_id, reservation_type, duration_minutes,
       input_tokens, output_tokens, audio_minutes, image_operations,
       document_operations, started_at, expires_at, status, created_at, updated_at, deleted_at)
    VALUES
      (?, ?, ?, 'operation', ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL)
  `, [id, userId, modelId, Math.round(jobDurationMs / 60000),
    inputTokens, outputTokens, audioMinutes, imageOperations, documentOperations,
    now, now, now]);

  // Also record as used immediately to prevent double-counting
  recordAiUsage({
    userId,
    modelId,
    operation,
    inputTokens,
    outputTokens,
    audioMinutes,
    imageOperations,
    documentOperations,
    jobDurationMs,
    estimatedConsumption: 1, // mark as reserved/consumed
  });
};

/** Complete a reservation after job execution. */
export const completeReservation = (reservationId: string) => {
  // @ts-ignore: raw SQL injection through trusted internal API
  ai_usage_reservations.executeSync(
    `UPDATE ai_usage_reservations SET status = 'completed' WHERE id = ?`,
    [reservationId],
  );
};

/** Cancel a reservation (e.g., job was interrupted). */
export const cancelReservation = (reservationId: string) => {
  // @ts-ignore: raw SQL injection through trusted internal API
  ai_usage_reservations.executeSync(
    `UPDATE ai_usage_reservations SET status = 'cancelled' WHERE id = ?`,
    [reservationId],
  );
};