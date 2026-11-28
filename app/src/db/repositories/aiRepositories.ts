/*
 * MyLifeOS — AI metadata repositories
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";

export type AiRow = Record<string, any>;

const now = (): string => new Date().toISOString();

const all = (sql: string, params: Array<string | number> = []): AiRow[] =>
  (getDb().executeSync(sql, params).rows ?? []) as unknown as AiRow[];

const first = (sql: string, params: Array<string | number> = []): AiRow | null =>
  all(sql, params)[0] ?? null;

const insert = (table: string, row: AiRow): void => {
  const columns = Object.keys(row);
  const placeholders = columns.map(() => "?").join(", ");
  getDb().executeSync(
    `INSERT OR REPLACE INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
    columns.map((column) => row[column]),
  );
};

export const aiModelRepository = {
  list(): AiRow[] {
    return all("SELECT * FROM ai_models ORDER BY kind, name");
  },

  get(id: string): AiRow | null {
    return first("SELECT * FROM ai_models WHERE id = ? LIMIT 1", [id]);
  },

  upsert(input: Partial<AiRow> & { model_id: string; name: string; kind: string }): string {
    const id = input.id ?? uuidv4();
    const stamp = now();
    insert("ai_models", {
      id,
      model_id: input.model_id,
      name: input.name,
      provider: input.provider ?? "local",
      kind: input.kind,
      version: input.version ?? "1",
      size_bytes: input.size_bytes ?? 0,
      local_path: input.local_path ?? null,
      checksum_sha256: input.checksum_sha256 ?? null,
      source_url: input.source_url ?? null,
      status: input.status ?? "not_installed",
      runtime_compatibility: input.runtime_compatibility ?? "unknown",
      is_default: input.is_default ?? 0,
      created_at: input.created_at ?? stamp,
      updated_at: stamp,
    });
    return id;
  },

  setDefault(id: string): void {
    getDb().executeSync("UPDATE ai_models SET is_default = 0");
    getDb().executeSync("UPDATE ai_models SET is_default = 1 WHERE id = ?", [id]);
  },

  remove(id: string): void {
    getDb().executeSync("DELETE FROM ai_models WHERE id = ?", [id]);
  },
};

export const aiJobRepository = {
  create(kind: string, mode: string, inputRef?: string, modelId?: string, id = uuidv4()): string {
    const stamp = now();
    insert("ai_jobs", {
      id,
      kind,
      mode,
      status: "queued",
      input_ref: inputRef ?? null,
      output_ref: null,
      progress: 0,
      model_id: modelId ?? null,
      error: null,
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  update(id: string, patch: Partial<AiRow>): void {
    const allowed = ["status", "output_ref", "progress", "error", "model_id"];
    const entries = Object.entries(patch).filter(([key]) => allowed.includes(key));
    if (entries.length === 0) return;
    const assignments = entries.map(([key]) => `${key} = ?`).join(", ");
    getDb().executeSync(
      `UPDATE ai_jobs SET ${assignments}, updated_at = ? WHERE id = ?`,
      [...entries.map(([, value]) => value), now(), id],
    );
  },

  list(limit = 30): AiRow[] {
    return all(
      "SELECT * FROM ai_jobs ORDER BY created_at DESC LIMIT ?",
      [limit],
    );
  },
};

export const recordingRepository = {
  create(title: string, subject?: string, quality = "medium", id = uuidv4()): string {
    const stamp = now();
    insert("recordings", {
      id,
      title,
      subject: subject ?? null,
      quality,
      status: "recording",
      started_at: stamp,
      ended_at: null,
      duration_ms: 0,
      storage_path: null,
      mime: "audio/m4a",
      size_bytes: 0,
      important_moments: "[]",
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  update(id: string, patch: Partial<AiRow>): void {
    const allowed = [
      "title", "subject", "status", "started_at", "ended_at", "duration_ms", "storage_path",
      "size_bytes", "important_moments", "quality",
    ];
    const entries = Object.entries(patch).filter(([key]) => allowed.includes(key));
    if (entries.length === 0) return;
    getDb().executeSync(
      `UPDATE recordings SET ${entries.map(([key]) => `${key} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
      [...entries.map(([, value]) => value), now(), id],
    );
  },

  list(limit = 50): AiRow[] {
    return all("SELECT * FROM recordings ORDER BY started_at DESC LIMIT ?", [limit]);
  },

  get(id: string): AiRow | null {
    return first("SELECT * FROM recordings WHERE id = ? LIMIT 1", [id]);
  },
};

export const recordingSegmentRepository = {
  create(recordingId: string, path: string, sequence: number): string {
    const id = uuidv4();
    insert("recording_segments", {
      id,
      recording_id: recordingId,
      sequence,
      path,
      duration_ms: 0,
      size_bytes: 0,
      status: "complete",
      created_at: now(),
    });
    return id;
  },

  /** Rebuilds derived segment metadata from the durable native metadata file. */
  sync(recordingId: string, segments: Array<Partial<AiRow>>): void {
    getDb().executeSync("DELETE FROM recording_segments WHERE recording_id = ?", [recordingId]);
    for (const segment of segments) {
      insert("recording_segments", {
        id: uuidv4(),
        recording_id: recordingId,
        sequence: Number(segment.sequence ?? 0),
        path: String(segment.path ?? ""),
        duration_ms: Number(segment.durationMs ?? segment.duration_ms ?? 0),
        size_bytes: Number(segment.sizeBytes ?? segment.size_bytes ?? 0),
        status: String(segment.status ?? "complete"),
        created_at: now(),
      });
    }
  },

  list(recordingId: string): AiRow[] {
    return all(
      "SELECT * FROM recording_segments WHERE recording_id = ? ORDER BY sequence",
      [recordingId],
    );
  },
};

export const transcriptRepository = {
  create(input: {
    recordingId?: string;
    documentId?: string;
    kind?: string;
    language?: string;
    text: string;
    source?: string;
    modelId?: string;
  }): string {
    const id = uuidv4();
    insert("transcripts", {
      id,
      recording_id: input.recordingId ?? null,
      document_id: input.documentId ?? null,
      kind: input.kind ?? "original",
      language: input.language ?? null,
      text: input.text,
      source: input.source ?? "local",
      model_id: input.modelId ?? null,
      created_at: now(),
    });
    return id;
  },

  listForRecording(recordingId: string): AiRow[] {
    return all(
      "SELECT * FROM transcripts WHERE recording_id = ? ORDER BY created_at",
      [recordingId],
    );
  },

  get(id: string): AiRow | null {
    return first("SELECT * FROM transcripts WHERE id = ? LIMIT 1", [id]);
  },
};

export const transcriptSegmentRepository = {
  insertAll(transcriptId: string, segments: Array<Partial<AiRow>>): void {
    for (const segment of segments) {
      insert("transcript_segments", {
        id: uuidv4(),
        transcript_id: transcriptId,
        start_ms: segment.start_ms ?? 0,
        end_ms: segment.end_ms ?? 0,
        speaker: segment.speaker ?? null,
        text: segment.text ?? "",
        confidence: segment.confidence ?? null,
      });
    }
  },

  list(transcriptId: string): AiRow[] {
    return all(
      "SELECT * FROM transcript_segments WHERE transcript_id = ? ORDER BY start_ms",
      [transcriptId],
    );
  },
};

export const documentRepository = {
  create(title: string, source: string, path: string, mime: string, pageCount = 0): string {
    const id = uuidv4();
    const stamp = now();
    insert("documents", {
      id,
      title,
      source,
      path,
      mime,
      page_count: pageCount,
      size_bytes: 0,
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  list(limit = 50): AiRow[] {
    return all("SELECT * FROM documents ORDER BY created_at DESC LIMIT ?", [limit]);
  },

  get(id: string): AiRow | null {
    return first("SELECT * FROM documents WHERE id = ? LIMIT 1", [id]);
  },
};

export const documentPageRepository = {
  create(documentId: string, pageNumber: number, path?: string, ocrText = ""): string {
    const id = uuidv4();
    insert("document_pages", {
      id,
      document_id: documentId,
      page_number: pageNumber,
      path: path ?? null,
      ocr_text: ocrText,
      width: null,
      height: null,
      created_at: now(),
    });
    return id;
  },

  list(documentId: string): AiRow[] {
    return all(
      "SELECT * FROM document_pages WHERE document_id = ? ORDER BY page_number",
      [documentId],
    );
  },
};

export const generatedPdfRepository = {
  create(title: string, sourceKind: string, sourceId: string | null, path: string, pageCount = 0): string {
    const id = uuidv4();
    insert("generated_pdfs", {
      id,
      title,
      source_kind: sourceKind,
      source_id: sourceId,
      path,
      page_count: pageCount,
      size_bytes: 0,
      template: "standard",
      metadata: "{}",
      created_at: now(),
    });
    return id;
  },

  update(id: string, patch: Partial<AiRow>): void {
    const allowed = ["page_count", "size_bytes", "template", "metadata"];
    const entries = Object.entries(patch).filter(([key]) => allowed.includes(key));
    if (entries.length === 0) return;
    getDb().executeSync(
      `UPDATE generated_pdfs SET ${entries.map(([key]) => `${key} = ?`).join(", ")} WHERE id = ?`,
      [...entries.map(([, value]) => value), id],
    );
  },

  list(limit = 50): AiRow[] {
    return all(
      "SELECT * FROM generated_pdfs ORDER BY created_at DESC LIMIT ?",
      [limit],
    );
  },
};

export const aiSummaryRepository = {
  create(sourceKind: string, sourceId: string | null, content: string, modelId?: string): string {
    const id = uuidv4();
    insert("ai_summaries", {
      id,
      source_kind: sourceKind,
      source_id: sourceId,
      model_id: modelId ?? null,
      content,
      created_at: now(),
    });
    return id;
  },

  list(limit = 30): AiRow[] {
    return all(
      "SELECT * FROM ai_summaries ORDER BY created_at DESC LIMIT ?",
      [limit],
    );
  },
};

export const studyMaterialRepository = {
  create(sourceKind: string, sourceId: string | null, kind: string, content: string, modelId?: string): string {
    const id = uuidv4();
    insert("study_materials", {
      id,
      source_kind: sourceKind,
      source_id: sourceId,
      kind,
      content,
      model_id: modelId ?? null,
      created_at: now(),
    });
    return id;
  },

  list(kind?: string, limit = 50): AiRow[] {
    if (kind) {
      return all(
        "SELECT * FROM study_materials WHERE kind = ? ORDER BY created_at DESC LIMIT ?",
        [kind, limit],
      );
    }
    return all(
      "SELECT * FROM study_materials ORDER BY created_at DESC LIMIT ?",
      [limit],
    );
  },
};

export const flashcardRepository = {
  create(studyMaterialId: string, front: string, back: string): string {
    const id = uuidv4();
    insert("flashcards", {
      id,
      study_material_id: studyMaterialId,
      front,
      back,
      created_at: now(),
    });
    return id;
  },

  listForMaterial(studyMaterialId: string): AiRow[] {
    return all(
      "SELECT * FROM flashcards WHERE study_material_id = ? ORDER BY created_at",
      [studyMaterialId],
    );
  },
};

export const modelPreferenceRepository = {
  get(key: string, fallback: string): string {
    return first("SELECT value FROM model_preferences WHERE key = ?", [key])?.value ?? fallback;
  },

  set(key: string, value: string): void {
    insert("model_preferences", { key, value, updated_at: now() });
  },
};
