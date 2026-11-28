/**
 * Notes Zustand store backed by SQLite.
 *
 * UI entity shapes stay exactly as defined in ../mock. All seed records were
 * removed; hydrateNotes() is the only path that fills the store from disk.
 */

import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import { noteRepository } from "../../../db/repositories/noteRepository";
import { settingsRepository } from "../../../db/repositories/settingsRepository";
import type { NoteRow } from "../../../db/types";
import {
  noteMediaRepository,
  noteTagLinksRepository,
  type NoteMediaRecord,
} from "../services/notesLocalRepository";
import type { Note, NoteAttachment, NoteFolder, NoteTag } from "../mock";

const TAGS_KEY = "notes.tags";
const PINNED_KEY = "notes.pinned";

const ALL_NOTES_FOLDER: NoteFolder = {
  id: "folder-all",
  name: "All Notes",
  icon: "documents-outline",
  color: "#78909C",
  noteCount: 0,
};

const TAG_COLORS = [
  "#4F8EF7",
  "#AB47BC",
  "#66BB6A",
  "#FF7043",
  "#EC407A",
  "#26A69A",
  "#FFA726",
  "#29B6F6",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hashName = (name: string): number =>
  Array.from(name).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7);

const colorFor = (name: string): string => TAG_COLORS[hashName(name) % TAG_COLORS.length];

const validIso = (value: unknown, fallback: string): string =>
  typeof value === "string" && value.length > 0 ? value : fallback;

const readJson = <T>(key: string, fallback: T): T => {
  try {
    return settingsRepository.getJson<T | null>(key, null) ?? fallback;
  } catch {
    return fallback;
  }
};

const readStoredTags = (): NoteTag[] => {
  const raw = readJson<unknown>(TAGS_KEY, null);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((row) => {
    const name = typeof row.name === "string" ? row.name : "";
    return {
      id: typeof row.id === "string" && row.id ? row.id : `tag-auto-${hashName(name)}`,
      name,
      color: typeof row.color === "string" && row.color ? row.color : colorFor(name),
    };
  }).filter((tag) => tag.name.length > 0);
};

const readPinned = (): Record<string, boolean> => {
  const raw = readJson<unknown>(PINNED_KEY, null);
  if (!isRecord(raw)) return {};
  const result: Record<string, boolean> = {};
  for (const [id, value] of Object.entries(raw)) {
    result[id] = value === true;
  }
  return result;
};

const tagIdsForNames = (names: string[], tags: NoteTag[]): string[] =>
  names
    .map((name) => tags.find((tag) => tag.name === name)?.id)
    .filter((id): id is string => typeof id === "string");

const namesForTagIds = (ids: string[], tags: NoteTag[]): string[] =>
  ids
    .map((id) => tags.find((tag) => tag.id === id)?.name)
    .filter((name): name is string => typeof name === "string");

const mapAttachment = (row: NoteMediaRecord): NoteAttachment => {
  const kind = row.kind;
  const segments = row.local_path.split(/[\\/]/);
  return {
    id: row.id,
    type: kind === "image" ? "image" : kind === "pdf" ? "pdf" : "file",
    name: segments[segments.length - 1] || "attachment",
    uri: row.local_path,
    sizeBytes: Math.max(0, Math.round(row.size_bytes)),
  };
};

const buildFolders = (notes: Note[]): NoteFolder[] => {
  const names = Array.from(
    new Set([
      ...noteRepository.listFolders(),
      ...notes
        .map((note) => note.folderId)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ]),
  );
  return [
    { ...ALL_NOTES_FOLDER, noteCount: notes.length },
    ...names.map((name) => ({
      id: name,
      name,
      icon: "folder-outline",
      color: colorFor(name),
      noteCount: notes.filter((note) => note.folderId === name).length,
    })),
  ];
};

const persistNoteUpdate = (id: string, patch: Partial<NoteRow>): void => {
  const current = noteRepository.findById(id);
  noteRepository.update(id, {
    ...patch,
    sync_state: "local_only",
    version: (Number(current?.version ?? 1) || 1) + 1,
    updated_at: new Date().toISOString(),
  });
};

interface NotesState {
  notes: Note[];
  tags: NoteTag[];
  folders: NoteFolder[];

  hydrateNotes: () => Promise<void>;

  // Actions
  addNote: (note: Omit<Note, "id" | "createdAt" | "updatedAt">) => Note;
  updateNote: (id: string, changes: Partial<Omit<Note, "id" | "createdAt">>) => void;
  deleteNote: (id: string) => void;
  togglePin: (id: string) => void;
  toggleFavorite: (id: string) => void;

  addTag: (tag: Omit<NoteTag, "id">) => void;
  updateTag: (id: string, changes: Partial<Omit<NoteTag, "id">>) => void;
  deleteTag: (id: string) => void;

  // Selectors
  getNoteById: (id: string) => Note | undefined;
  getTagById: (id: string) => NoteTag | undefined;
  getFolderById: (id: string) => NoteFolder | undefined;
}

/**
 * Loads all non-deleted notes, tag definitions, folder names and note extras
 * from SQLite. Safe to call again after bootstrap or pull-to-refresh.
 */
export const hydrateNotes = async (): Promise<void> => {
  try {
    const rows = noteRepository.findAll();
    const links = noteTagLinksRepository.all();
    const media = noteMediaRepository.all();
    const tags = readStoredTags();
    const pinned = readPinned();

    const knownNames = new Set(tags.map((tag) => tag.name));
    for (const link of links) {
      if (link.tag && !knownNames.has(link.tag)) {
        tags.push({
          id: `tag-auto-${hashName(link.tag)}`,
          name: link.tag,
          color: colorFor(link.tag),
        });
        knownNames.add(link.tag);
      }
    }

    const notes: Note[] = rows.map((row) => {
      const noteId = typeof row.id === "string" ? row.id : "";
      const tagNames = links
        .filter((link) => link.note_id === noteId)
        .map((link) => link.tag);
      return {
        id: noteId,
        title: typeof row.title === "string" ? row.title : "",
        body: typeof row.body === "string" ? row.body : "",
        folderId: typeof row.folder === "string" && row.folder ? row.folder : null,
        tagIds: tagIdsForNames(tagNames, tags),
        attachments: media
          .filter((item) => item.parent_id === noteId)
          .map(mapAttachment),
        isPinned: pinned[noteId] === true,
        isFavorite: Number(row.is_favorite) === 1,
        createdAt: validIso(row.created_at, new Date().toISOString()),
        updatedAt: validIso(row.updated_at, validIso(row.created_at, new Date().toISOString())),
      };
    });

    useNotesStore.setState({ notes, tags, folders: buildFolders(notes) });
  } catch {
    // Database may not be open yet; bootstrap wiring calls this again.
  }
};

export const useNotesStore = create<NotesState>((set, get) => ({
  notes: [],
  tags: [],
  folders: [{ ...ALL_NOTES_FOLDER }],
  hydrateNotes,

  addNote: (note) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const newNote: Note = { ...note, id, createdAt: now, updatedAt: now };

    noteRepository.create({
      id,
      title: note.title,
      body: note.body,
      folder: note.folderId,
      is_favorite: note.isFavorite ? 1 : 0,
      sync_state: "local_only",
      version: 1,
      created_at: now,
      updated_at: now,
    });
    noteTagLinksRepository.replace(id, namesForTagIds(note.tagIds, get().tags));
    noteMediaRepository.replace(id, note.attachments);
    settingsRepository.setJson(PINNED_KEY, { ...readPinned(), [id]: note.isPinned });

    set((state) => {
      const notes = [newNote, ...state.notes];
      return { notes, folders: buildFolders(notes) };
    });
    return newNote;
  },

  updateNote: (id, changes) => {
    const existing = get().notes.find((note) => note.id === id);
    if (!existing) return;

    const now = new Date().toISOString();
    const updated: Note = {
      ...existing,
      ...changes,
      id,
      createdAt: existing.createdAt,
      updatedAt: now,
    };

    persistNoteUpdate(id, {
      title: updated.title,
      body: updated.body,
      folder: updated.folderId,
      is_favorite: updated.isFavorite ? 1 : 0,
    });
    noteTagLinksRepository.replace(id, namesForTagIds(updated.tagIds, get().tags));
    noteMediaRepository.replace(id, updated.attachments);
    settingsRepository.setJson(PINNED_KEY, { ...readPinned(), [id]: updated.isPinned });

    set((state) => {
      const notes = state.notes.map((note) => (note.id === id ? updated : note));
      return { notes, folders: buildFolders(notes) };
    });
  },

  deleteNote: (id) => {
    noteRepository.softDelete(id);
    noteTagLinksRepository.removeForNote(id);
    noteMediaRepository.removeForNote(id);
    const pinned = readPinned();
    delete pinned[id];
    settingsRepository.setJson(PINNED_KEY, pinned);

    set((state) => {
      const notes = state.notes.filter((note) => note.id !== id);
      return { notes, folders: buildFolders(notes) };
    });
  },

  togglePin: (id) => {
    const note = get().notes.find((item) => item.id === id);
    if (!note) return;
    const isPinned = !note.isPinned;
    const now = new Date().toISOString();

    persistNoteUpdate(id, {});
    settingsRepository.setJson(PINNED_KEY, { ...readPinned(), [id]: isPinned });
    set((state) => ({
      notes: state.notes.map((item) =>
        item.id === id ? { ...item, isPinned, updatedAt: now } : item,
      ),
    }));
  },

  toggleFavorite: (id) => {
    const note = get().notes.find((item) => item.id === id);
    if (!note) return;
    const isFavorite = !note.isFavorite;
    const now = new Date().toISOString();

    persistNoteUpdate(id, { is_favorite: isFavorite ? 1 : 0 });
    set((state) => ({
      notes: state.notes.map((item) =>
        item.id === id ? { ...item, isFavorite, updatedAt: now } : item,
      ),
    }));
  },

  addTag: (tag) => {
    const newTag: NoteTag = { ...tag, id: uuidv4() };
    settingsRepository.setJson(TAGS_KEY, [...get().tags, newTag]);
    set((state) => ({ tags: [...state.tags, newTag] }));
  },

  updateTag: (id, changes) => {
    const existing = get().tags.find((tag) => tag.id === id);
    if (!existing) return;
    const updated: NoteTag = { ...existing, ...changes, id };

    if (existing.name !== updated.name) {
      noteTagLinksRepository.renameTag(existing.name, updated.name);
    }
    settingsRepository.setJson(
      TAGS_KEY,
      get().tags.map((tag) => (tag.id === id ? updated : tag)),
    );
    set((state) => ({
      tags: state.tags.map((tag) => (tag.id === id ? updated : tag)),
    }));
  },

  deleteTag: (id) => {
    const tag = get().tags.find((item) => item.id === id);
    if (!tag) return;
    const tags = get().tags.filter((item) => item.id !== id);

    noteTagLinksRepository.removeTagEverywhere(tag.name);
    settingsRepository.setJson(TAGS_KEY, tags);

    const affected = get().notes.filter((note) => note.tagIds.includes(id));
    for (const note of affected) persistNoteUpdate(note.id, {});

    set((state) => ({
      tags,
      notes: state.notes.map((note) =>
        note.tagIds.includes(id)
          ? { ...note, tagIds: note.tagIds.filter((tagId) => tagId !== id) }
          : note,
      ),
    }));
  },

  getNoteById: (id) => get().notes.find((note) => note.id === id),
  getTagById: (id) => get().tags.find((tag) => tag.id === id),
  getFolderById: (id) => get().folders.find((folder) => folder.id === id),
}));

// Module-init hydration is best-effort and silent. Central bootstrap should
// call hydrateNotes() again after migrations have completed.
try {
  void hydrateNotes().catch(() => {});
} catch {
  // Deferred to central bootstrap.
}
