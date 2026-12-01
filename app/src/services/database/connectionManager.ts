/*
 * MyLifeOS — Database connection manager
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { initDatabase } from "../../bootstrap/initDatabase";
import { hydrateStores } from "../../bootstrap/hydrateStores";
import {
  flushPendingSettingsWrites,
  hydrateSettings,
} from "../../state/settingsStore";
import { useDatabaseState } from "../../state/databaseState";
import { getSearchEngineStatus } from "../search/searchEngine";

let inFlight: Promise<void> | null = null;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Safe log label: golden rule 7 forbids logging raw detail, which can contain
 * file paths or record content. The full message is only shown in the
 * user-facing diagnostics panel.
 */
const logLabelOf = (error: unknown): string => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return error instanceof Error ? error.name : "Error";
};

/**
 * Performs the real database connection in the background. The UI never waits
 * on this promise. Repeated calls while a connection is running reuse it.
 */
export const connectDatabase = async (): Promise<void> => {
  if (inFlight) return inFlight;

  const state = useDatabaseState.getState();
  const isRetry =
    state.attempt > 0 || state.status === "FAILED" || state.status === "DEGRADED";

  if (isRetry) {
    state.markAttempt();
    state.setStatus("RECOVERING", "Retrying the local database connection…");
  } else {
    state.setStatus("INITIALIZING", "Preparing local data services…");
  }

  inFlight = (async () => {
    try {
      await initDatabase((phase) => {
        if (phase === "migrating") {
          useDatabaseState
            .getState()
            .setStatus("MIGRATING", "Upgrading local data. Your records are safe.");
        } else if (phase === "verifying") {
          useDatabaseState
            .getState()
            .setStatus("RECOVERING", "Verifying local data…");
        }
      });

      const search = getSearchEngineStatus();
      useDatabaseState.getState().setSearchCapability(
        search.fts5Available,
        search.active,
        search.legacyFtsTable,
      );
      useDatabaseState
        .getState()
        .setStatus("CONNECTED", "Local data available");

      try {
        hydrateSettings();
        flushPendingSettingsWrites();
        await hydrateStores();
      } catch (error) {
        useDatabaseState
          .getState()
          .setStatus("DEGRADED", "Some local widgets could not be refreshed.");
        useDatabaseState.getState().setDiagnostics([messageOf(error)]);
      }
    } catch (error) {
      const detail = messageOf(error);
      console.error(
        "[MyLifeOS] database connection failed:",
        logLabelOf(error),
      );
      useDatabaseState
        .getState()
        .setStatus("FAILED", "Local data services are unavailable.");
      useDatabaseState.getState().setDiagnostics([detail]);
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
};

/** Retries the actual failed operation; never reloads or erases the app. */
export const retryDatabase = (): Promise<void> => connectDatabase();
