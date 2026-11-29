/*
 * MyLifeOS — Office ecosystem metadata repositories
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import { sha256Hex } from "../../security/crypto";
import type { OfficeDocument, OfficeDocumentKind } from "@shared/entities";

export type OfficeRow = Record<string, any>;

const now = (): string => new Date().toISOString();

const all = (sql: string, params: Array<string | number | null> = []): OfficeRow[] =>
  (getDb().executeSync(sql, params).rows ?? []) as unknown as OfficeRow[];

const first = (sql: string, params: Array<string | number | null> = []): OfficeRow | null =>
  all(sql, params)[0] ?? null;

const insert = (table: string, row: OfficeRow): void => {
  const columns = Object.keys(row);
  const placeholders = columns.map(() => "?").join(", ");
  getDb().executeSync(
    `INSERT OR REPLACE INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
    columns.map((column) => row[column]),
  );
};

const updateFields = (
  table: string,
  id: string,
  patch: OfficeRow,
  allowed: string[],
): void => {
  const entries = Object.entries(patch).filter(([key]) => allowed.includes(key));
  if (entries.length === 0) return;
  const assignments = entries.map(([key]) => `${key} = ?`).join(", ");
  getDb().executeSync(
    `UPDATE ${table} SET ${assignments} WHERE id = ?`,
    [...entries.map(([, value]) => value), id],
  );
};

export const officeDocumentRepository = {
  create(input: {
    title: string;
    kind: OfficeDocumentKind;
    mime: string;
    path: string;
    extension?: string | null;
    folder_id?: string | null;
    size_bytes?: number;
    page_count?: number;
    source_kind?: string | null;
    source_id?: string | null;
    metadata?: Record<string, unknown>;
    id?: string;
  }): string {
    const id = input.id ?? uuidv4();
    const stamp = now();
    insert("office_documents", {
      id,
      title: input.title,
      kind: input.kind,
      mime: input.mime,
      path: input.path,
      extension: input.extension ?? null,
      folder_id: input.folder_id ?? null,
      size_bytes: input.size_bytes ?? 0,
      page_count: input.page_count ?? 0,
      document_version: 1,
      is_favorite: 0,
      trashed_at: null,
      source_kind: input.source_kind ?? null,
      source_id: input.source_id ?? null,
      metadata: JSON.stringify(input.metadata ?? {}),
      created_at: stamp,
      updated_at: stamp,
      deleted_at: null,
      sync_state: "local",
      version: 1,
    });
    return id;
  },

  update(id: string, patch: Partial<OfficeDocument> & Record<string, unknown>): void {
    const allowed = [
      "title", "path", "folder_id", "size_bytes", "page_count", "document_version",
      "is_favorite", "trashed_at", "source_kind", "source_id", "sync_state", "deleted_at",
    ];
    const writable: OfficeRow = { ...patch };
    if (typeof writable.metadata === "object" && writable.metadata !== null) {
      writable.metadata = JSON.stringify(writable.metadata);
    }
    if (typeof writable.is_favorite === "boolean") {
      writable.is_favorite = writable.is_favorite ? 1 : 0;
    }
    updateFields("office_documents", id, writable, [...allowed, "metadata"]);
    getDb().executeSync("UPDATE office_documents SET updated_at = ?, version = version + 1 WHERE id = ?", [now(), id]);
  },

  list(limit = 100): OfficeRow[] {
    return all(
      "SELECT * FROM office_documents WHERE deleted_at IS NULL AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT ?",
      [limit],
    );
  },

  listByKind(kind: OfficeDocumentKind, limit = 100): OfficeRow[] {
    return all(
      "SELECT * FROM office_documents WHERE kind = ? AND deleted_at IS NULL AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT ?",
      [kind, limit],
    );
  },

  listRecent(limit = 12): OfficeRow[] {
    return this.list(limit);
  },

  listTrashed(limit = 100): OfficeRow[] {
    return all(
      "SELECT * FROM office_documents WHERE trashed_at IS NOT NULL AND deleted_at IS NULL ORDER BY trashed_at DESC LIMIT ?",
      [limit],
    );
  },

  listFavorites(limit = 100): OfficeRow[] {
    return all(
      "SELECT * FROM office_documents WHERE is_favorite = 1 AND deleted_at IS NULL AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT ?",
      [limit],
    );
  },

  setFavorite(id: string, value: boolean): void {
    getDb().executeSync(
      "UPDATE office_documents SET is_favorite = ?, updated_at = ?, sync_state = 'pending_sync' WHERE id = ?",
      [value ? 1 : 0, now(), id],
    );
  },

  get(id: string): OfficeRow | null {
    return first("SELECT * FROM office_documents WHERE id = ? AND deleted_at IS NULL LIMIT 1", [id]);
  },

  moveToTrash(id: string): void {
    getDb().executeSync(
      "UPDATE office_documents SET trashed_at = ?, updated_at = ?, sync_state = 'pending_sync' WHERE id = ?",
      [now(), now(), id],
    );
  },

  restore(id: string): void {
    getDb().executeSync(
      "UPDATE office_documents SET trashed_at = NULL, updated_at = ?, sync_state = 'pending_sync' WHERE id = ?",
      [now(), id],
    );
  },

  rename(id: string, title: string): void {
    getDb().executeSync(
      "UPDATE office_documents SET title = ?, updated_at = ?, sync_state = 'pending_sync' WHERE id = ?",
      [title, now(), id],
    );
  },

  move(id: string, folderId: string | null): void {
    getDb().executeSync(
      "UPDATE office_documents SET folder_id = ?, updated_at = ?, sync_state = 'pending_sync' WHERE id = ?",
      [folderId, now(), id],
    );
  },

  remove(id: string): void {
    getDb().executeSync(
      "UPDATE office_documents SET deleted_at = ?, updated_at = ?, sync_state = 'pending_sync' WHERE id = ?",
      [now(), now(), id],
    );
  },

  search(query: string, limit = 50): OfficeRow[] {
    const like = `%${query}%`;
    return all(
      "SELECT * FROM office_documents WHERE deleted_at IS NULL AND trashed_at IS NULL AND (title LIKE ? OR metadata LIKE ?) ORDER BY updated_at DESC LIMIT ?",
      [like, like, limit],
    );
  },
};

export const documentVersionRepository = {
  create(documentId: string, versionNumber: number, path: string, sizeBytes: number, changeNote?: string): string {
    const id = uuidv4();
    insert("document_versions", {
      id,
      document_id: documentId,
      version_number: versionNumber,
      path,
      size_bytes: sizeBytes,
      change_note: changeNote ?? null,
      created_at: now(),
    });
    return id;
  },

  list(documentId: string): OfficeRow[] {
    return all(
      "SELECT * FROM document_versions WHERE document_id = ? ORDER BY version_number DESC",
      [documentId],
    );
  },

  get(documentId: string, versionNumber: number): OfficeRow | null {
    return first(
      "SELECT * FROM document_versions WHERE document_id = ? AND version_number = ? LIMIT 1",
      [documentId, versionNumber],
    );
  },
};

export const documentFolderRepository = {
  create(name: string, parentId?: string | null): string {
    const id = uuidv4();
    const stamp = now();
    insert("document_folders", {
      id,
      name,
      parent_id: parentId ?? null,
      path: null,
      created_at: stamp,
      updated_at: stamp,
      deleted_at: null,
    });
    return id;
  },

  list(): OfficeRow[] {
    return all("SELECT * FROM document_folders WHERE deleted_at IS NULL ORDER BY name");
  },

  rename(id: string, name: string): void {
    getDb().executeSync("UPDATE document_folders SET name = ?, updated_at = ? WHERE id = ?", [name, now(), id]);
  },

  remove(id: string): void {
    getDb().executeSync("UPDATE document_folders SET deleted_at = ?, updated_at = ? WHERE id = ?", [now(), now(), id]);
  },
};

export const pdfAnnotationRepository = {
  save(row: {
    id?: string;
    document_id: string;
    page_number: number;
    type: string;
    rect?: string | null;
    content?: string | null;
    color?: string | null;
    image_path?: string | null;
    field_name?: string | null;
    field_value?: string | null;
    author?: string | null;
  }): string {
    const id = row.id ?? uuidv4();
    const stamp = now();
    insert("pdf_annotations", {
      id,
      document_id: row.document_id,
      page_number: row.page_number ?? 1,
      type: row.type,
      rect: row.rect ?? null,
      content: row.content ?? null,
      color: row.color ?? null,
      image_path: row.image_path ?? null,
      field_name: row.field_name ?? null,
      field_value: row.field_value ?? null,
      author: row.author ?? null,
      created_at: stamp,
      updated_at: stamp,
      deleted_at: null,
    });
    return id;
  },

  list(documentId: string): OfficeRow[] {
    return all(
      "SELECT * FROM pdf_annotations WHERE document_id = ? AND deleted_at IS NULL ORDER BY page_number, created_at",
      [documentId],
    );
  },

  remove(id: string): void {
    getDb().executeSync("UPDATE pdf_annotations SET deleted_at = ?, updated_at = ? WHERE id = ?", [now(), now(), id]);
  },
};

export const fileFavouriteRepository = {
  set(fileId: string, kind: string, favourite: boolean): void {
    if (favourite) {
      insert("file_favourites", { id: uuidv4(), file_id: fileId, kind, created_at: now() });
      return;
    }
    getDb().executeSync("DELETE FROM file_favourites WHERE file_id = ? AND kind = ?", [fileId, kind]);
  },

  isFavourite(fileId: string, kind = "office_document"): boolean {
    return first("SELECT id FROM file_favourites WHERE file_id = ? AND kind = ? LIMIT 1", [fileId, kind]) !== null;
  },
};

export const fileMetadataRepository = {
  set(fileId: string, key: string, value: string, kind = "office_document"): void {
    insert("file_metadata", {
      id: uuidv4(),
      file_id: fileId,
      kind,
      key,
      value,
      created_at: now(),
      updated_at: now(),
    });
  },

  get(fileId: string, key: string, kind = "office_document"): string | null {
    return first("SELECT value FROM file_metadata WHERE file_id = ? AND kind = ? AND key = ? LIMIT 1", [fileId, kind, key])?.value ?? null;
  },
};

export const pdfSignatureRepository = {
  save(row: {
    id?: string;
    document_id: string;
    page_number?: number;
    kind: "visual" | "digital";
    rect?: string | null;
    image_path?: string | null;
    signer?: string | null;
    signed_at?: string | null;
    certificate_info?: string | null;
    verification_status?: string;
  }): string {
    const id = row.id ?? uuidv4();
    insert("pdf_signatures", {
      id,
      document_id: row.document_id,
      page_number: row.page_number ?? 1,
      kind: row.kind,
      rect: row.rect ?? null,
      image_path: row.image_path ?? null,
      signer: row.signer ?? null,
      signed_at: row.signed_at ?? now(),
      certificate_info: row.certificate_info ?? null,
      verification_status: row.verification_status ?? "not_verified",
      created_at: now(),
    });
    return id;
  },

  list(documentId: string): OfficeRow[] {
    return all(
      "SELECT * FROM pdf_signatures WHERE document_id = ? ORDER BY page_number, created_at",
      [documentId],
    );
  },

  remove(id: string): void {
    getDb().executeSync("DELETE FROM pdf_signatures WHERE id = ?", [id]);
  },
};

export const spreadsheetRepository = {
  ensure(documentId: string, path: string, workbookMeta: Record<string, unknown> = {}): string {
    const existing = first("SELECT * FROM spreadsheets WHERE document_id = ? LIMIT 1", [documentId]);
    if (existing) {
      getDb().executeSync(
        "UPDATE spreadsheets SET path = ?, workbook_meta = ?, updated_at = ? WHERE id = ?",
        [path, JSON.stringify(workbookMeta), now(), existing.id],
      );
      return String(existing.id);
    }
    const id = uuidv4();
    const stamp = now();
    insert("spreadsheets", {
      id,
      document_id: documentId,
      engine: "sheetjs",
      path,
      workbook_meta: JSON.stringify(workbookMeta),
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  get(documentId: string): OfficeRow | null {
    return first("SELECT * FROM spreadsheets WHERE document_id = ? LIMIT 1", [documentId]);
  },

  saveSheet(
    spreadsheetId: string,
    name: string,
    position: number,
    dataPath: string,
    formulasPath?: string | null,
    chartsPath?: string | null,
  ): string {
    const existing = first("SELECT * FROM spreadsheet_sheets WHERE spreadsheet_id = ? AND name = ? LIMIT 1", [spreadsheetId, name]);
    const id = existing ? String(existing.id) : uuidv4();
    const stamp = now();
    insert("spreadsheet_sheets", {
      id,
      spreadsheet_id: spreadsheetId,
      name,
      position,
      data_path: dataPath,
      formulas_path: formulasPath ?? null,
      charts_path: chartsPath ?? existing?.charts_path ?? null,
      created_at: existing?.created_at ?? stamp,
      updated_at: stamp,
    });
    return id;
  },

  clearSheets(spreadsheetId: string): void {
    getDb().executeSync("DELETE FROM spreadsheet_sheets WHERE spreadsheet_id = ?", [spreadsheetId]);
  },

  saveCharts(spreadsheetId: string, name: string, chartsPath: string): void {
    getDb().executeSync(
      "UPDATE spreadsheet_sheets SET charts_path = ?, updated_at = ? WHERE spreadsheet_id = ? AND name = ?",
      [chartsPath, now(), spreadsheetId, name],
    );
  },

  listSheets(spreadsheetId: string): OfficeRow[] {
    return all("SELECT * FROM spreadsheet_sheets WHERE spreadsheet_id = ? ORDER BY position, name", [spreadsheetId]);
  },
};

export const presentationRepository = {
  ensure(documentId: string, path: string, slideCount: number, theme = "default"): string {
    const existing = first("SELECT * FROM presentations WHERE document_id = ? LIMIT 1", [documentId]);
    if (existing) {
      getDb().executeSync(
        "UPDATE presentations SET path = ?, slide_count = ?, theme = ?, updated_at = ? WHERE id = ?",
        [path, slideCount, theme, now(), existing.id],
      );
      return String(existing.id);
    }
    const id = uuidv4();
    const stamp = now();
    insert("presentations", {
      id,
      document_id: documentId,
      engine: "pptxgenjs",
      path,
      theme,
      slide_count: slideCount,
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  get(documentId: string): OfficeRow | null {
    return first("SELECT * FROM presentations WHERE document_id = ? LIMIT 1", [documentId]);
  },

  saveSlides(presentationId: string, slides: Array<{ position: number; title: string; bullets: string[]; notes?: string }>): void {
    getDb().executeSync("DELETE FROM presentation_slides WHERE presentation_id = ?", [presentationId]);
    for (const slide of slides) {
      const stamp = now();
      const slideId = uuidv4();
      insert("presentation_slides", {
        id: slideId,
        presentation_id: presentationId,
        position: slide.position,
        title: slide.title,
        content_path: JSON.stringify(slide.bullets),
        notes: slide.notes ?? null,
        layout: "title-bullets",
        created_at: stamp,
        updated_at: stamp,
      });
    }
  },

  listSlides(presentationId: string): OfficeRow[] {
    return all("SELECT * FROM presentation_slides WHERE presentation_id = ? ORDER BY position", [presentationId]);
  },

  slidesForDocument(documentId: string): OfficeRow[] {
    const row = this.get(documentId);
    return row ? this.listSlides(String(row.id)) : [];
  },
};

export const documentEmbeddingRepository = {
  replace(documentId: string, chunks: Array<{ chunkIndex: number; pageNumber?: number | null; sourceRef: string; content: string }>, modelId = "lexical-v1"): void {
    getDb().executeSync(
      "DELETE FROM document_embeddings WHERE document_id = ? AND model_id = ?",
      [documentId, modelId],
    );
    for (const chunk of chunks) {
      insert("document_embeddings", {
        id: uuidv4(),
        document_id: documentId,
        source_kind: "office_document",
        source_ref: chunk.sourceRef,
        page_number: chunk.pageNumber ?? null,
        chunk_index: chunk.chunkIndex,
        text_hash: sha256Hex(chunk.content),
        content: chunk.content,
        embedding: null,
        model_id: modelId,
        created_at: now(),
      });
    }
  },

  list(documentId: string, modelId = "lexical-v1"): OfficeRow[] {
    return all(
      "SELECT * FROM document_embeddings WHERE document_id = ? AND model_id = ? ORDER BY chunk_index",
      [documentId, modelId],
    );
  },

  count(documentId: string): number {
    return Number(first("SELECT COUNT(*) AS total FROM document_embeddings WHERE document_id = ?", [documentId])?.total ?? 0);
  },
};

export const aiDocumentJobRepository = {
  create(input: {
    kind: string;
    documentId?: string | null;
    mode?: string;
    modelId?: string | null;
    prompt?: string | null;
  }): string {
    const id = uuidv4();
    const stamp = now();
    insert("ai_document_jobs", {
      id,
      kind: input.kind,
      document_id: input.documentId ?? null,
      mode: input.mode ?? "local",
      model_id: input.modelId ?? null,
      prompt: input.prompt ?? null,
      status: "queued",
      progress: 0,
      input_ref: null,
      output_ref: null,
      error: null,
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  update(id: string, patch: Record<string, string | number | null>): void {
    updateFields("ai_document_jobs", id, patch, [
      "status", "progress", "input_ref", "output_ref", "error", "model_id", "mode",
    ]);
    getDb().executeSync("UPDATE ai_document_jobs SET updated_at = ? WHERE id = ?", [now(), id]);
  },

  list(documentId?: string, limit = 50): OfficeRow[] {
    if (documentId) {
      return all("SELECT * FROM ai_document_jobs WHERE document_id = ? ORDER BY created_at DESC LIMIT ?", [documentId, limit]);
    }
    return all("SELECT * FROM ai_document_jobs ORDER BY created_at DESC LIMIT ?", [limit]);
  },
};

export const translationJobRepository = {
  create(input: {
    documentId?: string | null;
    sourceLanguage?: string | null;
    targetLanguage: string;
    modelId?: string | null;
  }): string {
    const id = uuidv4();
    const stamp = now();
    insert("ai_translation_jobs", {
      id,
      document_id: input.documentId ?? null,
      source_language: input.sourceLanguage ?? null,
      target_language: input.targetLanguage,
      model_id: input.modelId ?? null,
      status: "queued",
      progress: 0,
      input_ref: null,
      output_ref: null,
      error: null,
      created_at: stamp,
      updated_at: stamp,
    });
    return id;
  },

  update(id: string, patch: Record<string, string | number | null>): void {
    updateFields("ai_translation_jobs", id, patch, [
      "status", "progress", "input_ref", "output_ref", "error", "model_id",
    ]);
    getDb().executeSync("UPDATE ai_translation_jobs SET updated_at = ? WHERE id = ?", [now(), id]);
  },

  list(documentId?: string, limit = 50): OfficeRow[] {
    if (documentId) {
      return all("SELECT * FROM ai_translation_jobs WHERE document_id = ? ORDER BY created_at DESC LIMIT ?", [documentId, limit]);
    }
    return all("SELECT * FROM ai_translation_jobs ORDER BY created_at DESC LIMIT ?", [limit]);
  },
};
