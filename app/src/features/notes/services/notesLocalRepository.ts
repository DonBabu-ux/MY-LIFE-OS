/**
 * Feature-local repository for the two note tables that do not have a shared
 * repository in db/repositories: note_tags and media_attachments (notes only).
 * SQL stays out of screens and Zustand; db/** is left untouched.
 */

import { getDb } from "../../../db/client";
import type { NoteAttachment } from "../mock";

type SqlRow = Record<string, unknown>;

const asRows = (result: { rows?: unknown[] }): SqlRow[] =>
  Array.isArray(result.rows)
    ? result.rows.filter(
        (row): row is SqlRow => typeof row === "object" && row !== null,
      )
    : [];

const text = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const number = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export interface NoteTagLink {
  note_id: string;
  tag: string;
}

export interface NoteMediaRecord {
  id: string;
  parent_id: string;
  kind: string;
  local_path: string;
  size_bytes: number;
}

export const noteTagLinksRepository = {
  all(): NoteTagLink[] {
    return asRows(
      getDb().executeSync(`SELECT note_id, tag FROM note_tags`),
    ).map((row) => ({
      note_id: text(row.note_id),
      tag: text(row.tag),
    }));
  },

  replace(noteId: string, tagNames: string[]): void {
    const db = getDb();
    db.executeSync(`DELETE FROM note_tags WHERE note_id = ?`, [noteId]);
    const unique = Array.from(new Set(tagNames.map((name) => name.trim()).filter(Boolean)));
    for (const tag of unique) {
      db.executeSync(
        `INSERT OR IGNORE INTO note_tags (note_id, tag) VALUES (?, ?)`,
        [noteId, tag],
      );
    }
  },

  removeForNote(noteId: string): void {
    getDb().executeSync(`DELETE FROM note_tags WHERE note_id = ?`, [noteId]);
  },

  removeTagEverywhere(tagName: string): void {
    getDb().executeSync(`DELETE FROM note_tags WHERE tag = ?`, [tagName]);
  },

  renameTag(from: string, to: string): void {
    if (from === to) return;
    const db = getDb();
    const noteIds = asRows(
      db.executeSync(`SELECT note_id FROM note_tags WHERE tag = ?`, [from]),
    ).map((row) => text(row.note_id));
    db.executeSync(`DELETE FROM note_tags WHERE tag = ?`, [from]);
    for (const noteId of noteIds) {
      db.executeSync(
        `INSERT OR IGNORE INTO note_tags (note_id, tag) VALUES (?, ?)`,
        [noteId, to],
      );
    }
  },
};

const attachmentKind = (type: NoteAttachment["type"]): string => {
  if (type === "image") return "image";
  if (type === "pdf") return "pdf";
  return "other";
};

export const noteMediaRepository = {
  all(): NoteMediaRecord[] {
    return asRows(
      getDb().executeSync(
        `SELECT id, parent_id, kind, local_path, size_bytes
         FROM media_attachments WHERE parent_type = 'note'`,
      ),
    ).map((row) => ({
      id: text(row.id),
      parent_id: text(row.parent_id),
      kind: text(row.kind),
      local_path: text(row.local_path),
      size_bytes: number(row.size_bytes),
    }));
  },

  replace(noteId: string, attachments: NoteAttachment[]): void {
    const db = getDb();
    db.executeSync(
      `DELETE FROM media_attachments WHERE parent_type = 'note' AND parent_id = ?`,
      [noteId],
    );
    const now = new Date().toISOString();
    for (const attachment of attachments) {
      db.executeSync(
        `INSERT INTO media_attachments
           (id, parent_type, parent_id, kind, local_path, size_bytes, mime, created_at)
         VALUES (?, 'note', ?, ?, ?, ?, ?, ?)`,
        [
          attachment.id,
          noteId,
          attachmentKind(attachment.type),
          attachment.uri,
          number(attachment.sizeBytes),
          attachment.type === "pdf" ? "application/pdf" : "application/octet-stream",
          now,
        ],
      );
    }
  },

  removeForNote(noteId: string): void {
    getDb().executeSync(
      `DELETE FROM media_attachments WHERE parent_type = 'note' AND parent_id = ?`,
      [noteId],
    );
  },
};
