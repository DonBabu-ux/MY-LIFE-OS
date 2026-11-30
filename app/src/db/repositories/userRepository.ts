import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { UserRow } from "../types";
import { settingsRepository } from "../repositories/settingsRepository";

export interface UserUpsert {
  id?: string;
  displayName: string;
  callerVisibility: boolean;
}

export const userRepository = {
  all(): UserRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM users WHERE deleted_at IS NULL`,
    );
    return (result.rows ?? []) as unknown as UserRow[];
  },

  find(): UserRow | null {
    const result = getDb().executeSync(`SELECT * FROM users LIMIT 1`);
    if (result.rows && result.rows.length > 0) {
      return result.rows[0] as unknown as UserRow;
    }
    return null;
  },

  upsert(input: UserUpsert): UserRow {
    const id = input.id ?? uuidv4();
    const now = new Date().toISOString();

    const existing = this.find();

    if (existing) {
      getDb().executeSync(
        `UPDATE users SET display_name = ?, caller_visibility = ?, updated_at = ? WHERE id = ?`,
        [input.displayName, input.callerVisibility ? 1 : 0, now, id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO users
           (id, display_name, caller_visibility, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, NULL)`,
        [id, input.displayName, input.callerVisibility ? 1 : 0, now, now],
      );
    }

    return this.find() as UserRow;
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(
      `UPDATE users SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [now, now, id],
    );
  },

  /** Get the current user profile, creating a default if none exists. */
  getProfile(): UserRow {
    const existing = this.find();
    if (existing) return existing;
    return this.upsert({ displayName: "M.Y.O.S. User", callerVisibility: false });
  },
};