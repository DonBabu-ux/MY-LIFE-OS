import RNFS from "react-native-fs";
import { getDb } from "../../db/client";

const BACKUP_TABLES = [
  "settings",
  "sync_meta",
  "categories",
  "transactions",
  "recurring_rules",
  "receipts",
  "receipt_items",
  "shopping_lists",
  "shopping_items",
  "price_history",
  "notes",
  "note_tags",
  "media_attachments",
  "diary_entries",
  "tasks",
  "task_recurrence",
  "reminders",
  "app_usage",
  "activity_records",
  "contact_snapshots",
  "sync_records",
  "sync_conflicts",
  "notification_schedules",
  "goals",
  "savings_contributions",
  "subscriptions",
  "emergency_items",
] as const;

export type LocalBackup = {
  app: "MyLifeOS";
  version: string;
  exportedAt: string;
  schemaVersion: number;
  encryption: "database-only";
  tables: Record<string, Array<Record<string, unknown>>>;
};

/**
 * Builds a complete snapshot of local SQLite data. The JSON itself is written
 * only to app-private storage; it is not encrypted and must never be uploaded.
 */
export const buildLocalBackup = (): LocalBackup => {
  const db = getDb();
  const tables: LocalBackup["tables"] = {};

  for (const table of BACKUP_TABLES) {
    try {
      const result = db.executeSync(`SELECT * FROM ${table}`);
      tables[table] = (result.rows ?? []) as unknown as Array<Record<string, unknown>>;
    } catch {
      // Older schema versions may not contain every table.
    }
  }

  return {
    app: "MyLifeOS",
    version: "0.1.0",
    exportedAt: new Date().toISOString(),
    schemaVersion: 10,
    encryption: "database-only",
    tables,
  };
};

export const writeLocalBackup = async (): Promise<{
  path: string;
  bytes: number;
}> => {
  const json = JSON.stringify(buildLocalBackup(), null, 2);
  const directory = `${RNFS.DocumentDirectoryPath}/backups`;
  await RNFS.mkdir(directory);
  const path = `${directory}/mylifeos-${Date.now()}.json`;
  await RNFS.writeFile(path, json, "utf8");
  return { path, bytes: json.length };
};
