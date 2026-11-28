// Web stub for @op-engineering/op-sqlite
// On web we use an in-memory store (real SQLite via sql.js can be added later)
let _db: any = null;

export const ANDROID_DATABASE_PATH = "";
export const ANDROID_FILES_PATH = "";
export const ANDROID_EXTERNAL_FILES_PATH = "";
export const IOS_DOCUMENT_PATH = "";
export const IOS_LIBRARY_PATH = "";

export const open = ({ name }: { name: string; location?: string }) => {
  console.warn(`[web-stub] op-sqlite: opened mock DB "${name}" — data is not persisted on web.`);
  const emptyResult = () => ({
    rows: [] as any[],
    rowsAffected: 0,
    rawRows: [] as any[],
  });
  _db = {
    execute: (sql: string, _params?: any[]) => {
      console.debug('[web-stub] op-sqlite execute:', sql);
      return emptyResult();
    },
    executeSync: (sql: string, _params?: any[]) => {
      if (sql.trim().toUpperCase().startsWith('PRAGMA USER_VERSION')) {
        return { rows: [{ user_version: 10 }] };
      }
      return emptyResult();
    },
    transaction: async (fn: (tx: any) => Promise<void> | void) => {
      await fn({
        execute: (sql: string, _params?: any[]) => {
          console.debug('[web-stub] op-sqlite tx execute:', sql);
          return emptyResult();
        },
        executeSync: (sql: string, _params?: any[]) => emptyResult(),
      });
    },
    close: () => {},
  };
  return _db;
};

export const getDb = () => _db;
export default { open };
