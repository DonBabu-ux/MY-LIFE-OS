import RNFS from "react-native-fs";
import { ANDROID_DATABASE_PATH, type DB } from "@op-engineering/op-sqlite";
import { closeDatabase, openDatabase, DB_NAME } from "../db/client";
import { migrations } from "../db/migrations";
import { categoryRepository } from "../db/repositories/categoryRepository";
import { configureSearchEngine } from "../services/search/searchEngine";
import { getDatabaseKey, peekDatabaseKey } from "../security/keystore";

/** Key used by early builds before the Keystore-backed key was introduced. */
const LEGACY_DATABASE_KEY = "temp-dev-key";

export type DatabaseStartupErrorCode =
  | "KEY_UNAVAILABLE"
  | "BACKUP_FAILED"
  | "OPEN_FAILED"
  | "INTEGRITY_FAILED"
  | "MIGRATION_FAILED";

export type DatabasePhase = "opening" | "migrating" | "verifying";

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
 * Opening can fail transiently while the previous native connection is still
 * releasing the file handle (for example right after an app upgrade). One
 * short retry makes startup resilient without hiding a real failure.
 */
const openWithRetry = async (key: string): Promise<DB> => {
  try {
    return openVerified(key);
  } catch (firstError) {
    closeDatabase();
    await new Promise((resolve) => setTimeout(resolve, 150));
    try {
      return openVerified(key);
    } catch {
      throw firstError;
    }
  }
};

/**
 * op-sqlite keeps databases in the app-private databases directory. Check the
 * native path first, plus legacy locations, so an existing database is never
 * mistaken for a fresh installation (which would risk a new, wrong key).
 */
export const databaseFilePaths = (): string[] => {
  const paths = [
    `${RNFS.DocumentDirectoryPath}/../databases/${DB_NAME}`,
    `${RNFS.DocumentDirectoryPath}/${DB_NAME}`,
  ];
  if (ANDROID_DATABASE_PATH) {
    paths.unshift(`${ANDROID_DATABASE_PATH.replace(/\/$/, "")}/${DB_NAME}`);
  }
  return Array.from(new Set(paths));
};

const hasExistingDatabase = async (): Promise<boolean> =>
  (
    await Promise.all(
      databaseFilePaths().map((path) => RNFS.exists(path).catch(() => false)),
    )
  ).some(Boolean);

/**
 * Copies the database before any schema change. One backup per schema version
 * is kept in app-private storage; existing backups are never overwritten.
 */
const backupBeforeMigration = async (
  currentVersion: number,
): Promise<void> => {
  for (const path of databaseFilePaths()) {
    if (!(await RNFS.exists(path).catch(() => false))) continue;
    const backupPath = `${path}.pre-migration-v${currentVersion}`;
    if (await RNFS.exists(backupPath).catch(() => false)) return;
    try {
      await RNFS.copyFile(path, backupPath);
      return;
    } catch {
      throw new DatabaseStartupError(
        "BACKUP_FAILED",
        "Could not back up the existing database. No migration was applied.",
      );
    }
  }
};

const splitSqlStatements = (sql: string): string[] =>
  sql
    .split(/;\s*(?:\n|$)/)
    .map((statement) =>
      statement
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter((statement) => statement.length > 0);

const verifyIntegrity = (db: DB): void => {
  const result = db.executeSync("PRAGMA integrity_check;");
  const value = (result.rows?.[0] as any)?.integrity_check;
  if (value !== "ok") {
    throw new DatabaseStartupError(
      "INTEGRITY_FAILED",
      "Local database integrity check did not pass. Data was preserved.",
    );
  }
};

/** Inspects the existing schema without modifying it. */
const hasLegacyFtsTable = (db: DB): boolean => {
  try {
    const result = db.executeSync(
      "SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'notes_fts' LIMIT 1;",
    );
    return (result.rows?.length ?? 0) > 0;
  } catch {
    return false;
  }
};

/**
 * Opens SQLite/SQLCipher, validates it, backs up before migrations, then runs
 * retry-safe migrations. FTS5 is optional and never blocks core data access.
 */
export const initDatabase = async (
  onPhase?: (phase: DatabasePhase) => void,
): Promise<void> => {
  onPhase?.("opening");
  const existingDatabase = await hasExistingDatabase();
  const storedKey = await peekDatabaseKey();

  if (existingDatabase && !storedKey) {
    throw new DatabaseStartupError(
      "KEY_UNAVAILABLE",
      "Existing encrypted data found but its Keystore key is unavailable. Local data was preserved.",
    );
  }

  const encryptionKey = storedKey ?? (await getDatabaseKey());

  let db: DB;
  try {
    db = await openWithRetry(encryptionKey);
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

    try {
      const legacy = await openWithRetry(LEGACY_DATABASE_KEY);
      // Single quotes must be escaped because SQLCipher's PRAGMA syntax does
      // not accept bound parameters.
      legacy.executeSync(
        `PRAGMA rekey = '${encryptionKey.replace(/'/g, "''")}';`,
      );
      db = await openWithRetry(encryptionKey);
    } catch {
      closeDatabase();
      throw new DatabaseStartupError(
        "OPEN_FAILED",
        "Could not open the existing encrypted database with the stored key. Local data was preserved.",
      );
    }
  }

  try {
    onPhase?.("verifying");
    verifyIntegrity(db);
    const legacyFtsTable = hasLegacyFtsTable(db);

    const currentVersion = readSchemaVersion(db);
    const maxVersion =
      migrations.length > 0 ? migrations[migrations.length - 1].id : currentVersion;

    if (maxVersion > currentVersion) {
      onPhase?.("migrating");
      // Close first so the file copy is a consistent snapshot, then reopen the
      // same database with the same key before applying any migration.
      closeDatabase();
      await backupBeforeMigration(currentVersion);
      db = await openWithRetry(encryptionKey);
      let appliedVersion = currentVersion;
      for (const migration of migrations) {
        if (migration.id <= currentVersion) continue;
        const statements = splitSqlStatements(migration.sql);
        try {
          await db.transaction(async (tx) => {
            for (const statement of statements) {
              await tx.execute(statement);
            }
            await tx.execute(`PRAGMA user_version = ${migration.id};`);
          });
          appliedVersion = migration.id;
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          console.warn(
            `[MyLifeOS] migration ${migration.id} failed; opening at schema v${appliedVersion}: ${detail}`,
          );
          // A failed additive migration must not block local data access.
          // Reopen to clear any aborted transaction state, then continue at the
          // last successful version. The migration will be retried on next start.
          closeDatabase();
          db = await openWithRetry(encryptionKey);
          break;
        }
      }
    }

    // Optional search extension. A missing FTS5 module is a degraded search
    // capability, not a database failure.
    try {
      configureSearchEngine(db, legacyFtsTable);
    } catch (error) {
      console.warn(
        "[MyLifeOS] optional search engine unavailable:",
        error instanceof Error ? error.message : String(error),
      );
    }
    // Seeding default categories is a convenience, never a startup blocker.
    try {
      categoryRepository.seedDefaults();
    } catch (error) {
      console.warn(
        "[MyLifeOS] default categories could not be seeded:",
        error instanceof Error ? error.name : "Error",
      );
    }
  } catch (error) {
    closeDatabase();
    if (error instanceof DatabaseStartupError) throw error;
    const detail = error instanceof Error ? error.message : String(error);
    throw new DatabaseStartupError(
      "MIGRATION_FAILED",
      `Could not prepare the local database: ${detail}`,
    );
  }
};
