import { initAnalytics } from "./initAnalytics";
import { initBackup } from "./initBackup";
import { initFileStorage } from "./initFileStorage";
import { initNotifications } from "./initNotifications";
import { initOta } from "./initOta";
import { initPermissions } from "./initPermissions";
import { initSearch } from "./initSearch";
import { initSecurity } from "./initSecurity";
import { initSync } from "./initSync";
import { connectDatabase } from "../services/database/connectionManager";

export type BootstrapHandle = {
  startedAt: number;
};

const startService = (name: string, fn: () => Promise<unknown>): void => {
  void fn().catch((error) => {
    console.warn(
      `[MyLifeOS] optional service "${name}" failed:`,
      error instanceof Error ? error.message : String(error),
    );
  });
};

/**
 * Starts background services without delaying React rendering. Every service
 * is independent: a failure is reported only for that service. The database is
 * connected separately through its own six-state connection manager.
 */
export const bootstrap = (): BootstrapHandle => {
  void connectDatabase();

  startService("Keystore", initSecurity);
  startService("Search", initSearch);
  startService("File storage", initFileStorage);
  startService("Backup", initBackup);
  startService("Notifications", initNotifications);
  startService("Permissions", initPermissions);
  startService("Sync", initSync);
  startService("Analytics", initAnalytics);
  startService("OTA", initOta);

  return { startedAt: Date.now() };
};

export { retryDatabase } from "../services/database/connectionManager";
