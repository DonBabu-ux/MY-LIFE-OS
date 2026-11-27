import { closeDatabase, openDatabase } from '../db/client';
import type { DB } from '@op-engineering/op-sqlite';
import { migrations } from '../db/migrations';
import { categoryRepository } from '../db/repositories/categoryRepository';
import { getDatabaseKey } from '../security/keystore';

/** Key used by early builds before the Keystore-backed key was introduced. */
const LEGACY_DATABASE_KEY = 'temp-dev-key';

const readSchemaVersion = (db: DB): number => {
  const result = db.executeSync('PRAGMA user_version;');
  return Number((result.rows?.[0] as any)?.user_version || 0);
};

const openVerified = (key: string): DB => {
  closeDatabase();
  const db = openDatabase(key);
  readSchemaVersion(db);
  return db;
};

/**
 * Opens SQLite/SQLCipher, migrates it, and verifies database integrity.
 * Existing databases created with the legacy hardcoded key are transparently
 * rekeyed once, without losing local records.
 */
export const initDatabase = async (): Promise<void> => {
  const encryptionKey = await getDatabaseKey();

  let db: DB;
  try {
    db = openVerified(encryptionKey);
  } catch {
    try {
      const legacy = openVerified(LEGACY_DATABASE_KEY);
      legacy.executeSync(`PRAGMA rekey = '${encryptionKey}';`);
      db = openVerified(encryptionKey);
    } catch {
      closeDatabase();
      throw new Error('Unable to open the encrypted local database.');
    }
  }

  const currentVersion = readSchemaVersion(db);
  const maxVersion = migrations.length > 0 ? migrations[migrations.length - 1].id : currentVersion;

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
};
