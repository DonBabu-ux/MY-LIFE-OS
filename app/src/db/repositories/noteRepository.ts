import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { NoteRow } from '../types';

export class NoteRepository extends BaseRepository<NoteRow> {
  constructor() {
    super('notes');
  }

  findRecent(limit = 10): NoteRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM notes
       WHERE deleted_at IS NULL
       ORDER BY updated_at DESC
       LIMIT ?`,
      [limit],
    );
    return (result.rows ?? []) as unknown as NoteRow[];
  }

  findFavorites(limit = 20): NoteRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM notes
       WHERE deleted_at IS NULL AND is_favorite = 1
       ORDER BY updated_at DESC
       LIMIT ?`,
      [limit],
    );
    return (result.rows ?? []) as unknown as NoteRow[];
  }

  search(query: string, limit = 50): NoteRow[] {
    const like = `%${query}%`;
    const result = getDb().executeSync(
      `SELECT * FROM notes
       WHERE deleted_at IS NULL AND (title LIKE ? OR body LIKE ?)
       ORDER BY updated_at DESC
       LIMIT ?`,
      [like, like, limit],
    );
    return (result.rows ?? []) as unknown as NoteRow[];
  }

  listFolders(): string[] {
    const result = getDb().executeSync(
      `SELECT DISTINCT folder FROM notes
       WHERE deleted_at IS NULL AND folder IS NOT NULL
       ORDER BY folder ASC`,
    );
    return ((result.rows ?? []) as Array<{ folder: string }>).map((row) => row.folder);
  }
}

export const noteRepository = new NoteRepository();
