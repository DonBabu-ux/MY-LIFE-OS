/**
 * Shared types for the Notes feature.
 *
 * Seed records were removed: notes are loaded from SQLite by hydrateNotes().
 * Only the entity shapes remain here so screens and stores agree on the
 * UI-facing model.
 */

export interface NoteTag {
  id: string;
  name: string;
  color: string;
}

export interface NoteFolder {
  id: string;
  name: string;
  icon: string;
  color: string;
  noteCount: number;
}

export interface NoteAttachment {
  id: string;
  type: "image" | "pdf" | "file";
  name: string;
  uri: string;
  sizeBytes: number;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  folderId: string | null;
  tagIds: string[];
  attachments: NoteAttachment[];
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}
