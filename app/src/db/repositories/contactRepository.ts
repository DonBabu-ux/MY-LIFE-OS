import { getDb } from '../client';
import { BaseRepository } from './BaseRepository';
import type { ContactSnapshotRow } from '../types';

export class ContactRepository extends BaseRepository<ContactSnapshotRow> {
  constructor() {
    super('contact_snapshots', { softDelete: false });
  }

  search(query: string, limit = 100): ContactSnapshotRow[] {
    const like = `%${query}%`;
    const result = getDb().executeSync(
      `SELECT * FROM contact_snapshots
       WHERE display_name LIKE ? OR phones_json LIKE ? OR emails_json LIKE ?
       ORDER BY display_name ASC
       LIMIT ?`,
      [like, like, like, limit],
    );
    return (result.rows ?? []) as unknown as ContactSnapshotRow[];
  }
}

export const contactRepository = new ContactRepository();
