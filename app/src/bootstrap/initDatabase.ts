import RNFS from "react-native-fs";
import { ANDROID_DATABASE_PATH, type DB } from "@op-engineering/op-sqlite";
import { closeDatabase, openDatabase, DB_NAME } from "../db/client";
import { migrations } from "../db/migrations";
import { categoryRepository } from "../db/repositories/categoryRepository";
import { getDatabaseKey, peekDatabaseKey } from "../security/keystore";

/** Key used by early builds before the Keystore-backed key was introduced. */
const LEGACY_DATABASE_KEY = "temp-dev-key";

export type DatabaseStartupErrorCode =
  | "KEY_UNAVAILABLE"
  | "OPEN_FAILED"
  | "MIGRATION_FAILED";

export class DatabaseStartupError extends Error {
  readonly code: DatabaseStartupErrorCode;

  constructor(code: DatabaseStartupErrorCode, message: string) {
    super(message);
    this.name = "DatabaseStartupError";
    this.code = code;
  }
}

const readSchemaVersion = (db: DB): number => {
  const result = db.executeSync("PRAGMA user_version;");
  return Number((result.rows?.[0] as any)?.user_version || 0);
};

const openVerified = (key: string): DB => {
  closeDatabase();
  const db = openDatabase(key);
  readSchemaVersion(db);
  return db;
};

/**
 * op-sqlite keeps databases in the app-private databases directory. Check the
 * native path first, plus legacy locations, so an existing database is never
 * mistaken for a fresh installation (which would risk a new, wrong key).
 */
const databaseFilePaths = (): string[] => {
  const paths = [
    `${RNFS.DocumentDirectoryPath}/../databases/${DB_NAME}`,
    `${RNFS.DocumentDirectoryPath}/${DB_NAME}`,
  ];
  if (ANDROID_DATABASE_PATH) {
    paths.unshift(`${ANDROID_DATABASE_PATH.replace(/\/$/, "")}/${DB_NAME}`);
  }
  return Array.from(new Set(paths));
};

const hasExistingDatabase = async (): Promise<boolean> => {
  const results = await Promise.all(
    databaseFilePaths().map((path) => RNFS.exists(path).catch(() => false)),
  );
  return results.some(Boolean);
};

/**
 * Opens SQLite/SQLCipher, migrates it, and verifies database integrity.
 *
 * Safety rules (personal records are authoritative):
 * - An existing encrypted database is NEVER opened with a freshly generated key.
 * - If the Keystore key is missing, startup stops and the file is left untouched.
 * - Migrations run transactionally; failures do not delete or replace records.
 */
export const initDatabase = async (): Promise<void> => {
  const existingDatabase = await hasExistingDatabase();
  const storedKey = await peekDatabaseKey();

  if (existingDatabase && !storedKey) {
    // Do not generate a key: that would make the existing file unreadable.
    throw new DatabaseStartupError(
      "KEY_UNAVAILABLE",
      "Existing encrypted data found but its Keystore key is unavailable. Local data was preserved.",
    );
  }

  // A key is only generated for a genuinely fresh installation.
  const encryptionKey = storedKey ?? (await getDatabaseKey());

  let db: DB;
  try {
    db = openVerified(encryptionKey);
  } catch (primaryError) {
    if (!existingDatabase) {
      closeDatabase();
      const detail =
        primaryError instanceof Error ? primaryError.message : String(primaryError);
      throw new DatabaseStartupError(
        "OPEN_FAILED",
        `Could not initialise the local database: ${detail}`,
      );
    }

    // Legacy databases used a hardcoded key. Rekey them to the already-stored
    // Keystore key without creating a new key or touching any records.
    try {
      const legacy = openVerified(LEGACY_DATABASE_KEY);
      legacy.executeSync(`PRAGMA rekey = '${encryptionKey}';`);
      db = openVerified(encryptionKey);
    } catch {
      closeDatabase();
      throw new DatabaseStartupError(
        "OPEN_FAILED",
        "Could not open the existing encrypted database with the stored key. Local data was preserved.",
      );
    }
  }

  try {
    const currentVersion = readSchemaVersion(db);
    const maxVersion =
      migrations.length > 0 ? migrations[migrations.length - 1].id : currentVersion;

    if (maxVersion > currentVersion) {
      await db.transaction(async (tx) => {
        for (const migration of migrations) {
          if (migration.id > currentVersion) {
            await tx.execute(migration.sql);
          }
        }
        await tx.execute(`PRAGMA user_version = ${maxVersion};`);
      });
    }

    categoryRepository.seedDefaults();
  } catch (error) {
    closeDatabase();
    const detail = error instanceof Error ? error.message : String(error);
    throw new DatabaseStartupError(
      "MIGRATION_FAILED",
      `Could not prepare the local database: ${detail}`,
    );
  }
};
