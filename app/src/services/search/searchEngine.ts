/*
 * MyLifeOS — Search engine capability
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import type { DB } from "@op-engineering/op-sqlite";
import { globalSearch } from "../../db/queries/searchQueries";

export type SearchBackend = "fts5" | "like";

export interface SearchEngineStatus {
  fts5Available: boolean;
  active: SearchBackend;
  /** Older builds may have created notes_fts; it is inspected but never altered. */
  legacyFtsTable: boolean;
}

const PROBE_TABLE = "mylifeos_fts_probe";

let status: SearchEngineStatus = {
  fts5Available: false,
  active: "like",
  legacyFtsTable: false,
};

/**
 * Probes the real SQLite binary rather than assuming FTS5 is compiled in.
 * A failed probe only disables the optional extension; core data stays usable.
 */
export const probeFts5 = (db: DB): boolean => {
  try {
    db.executeSync(
      `CREATE VIRTUAL TABLE IF NOT EXISTS ${PROBE_TABLE} USING fts5(probe);`,
    );
    return true;
  } catch {
    return false;
  } finally {
    try {
      db.executeSync(`DROP TABLE IF EXISTS ${PROBE_TABLE};`);
    } catch {
      // A probe table is harmless; never fail startup because cleanup failed.
    }
  }
};

/** Configures the shared search interface after the database is open. */
export const configureSearchEngine = (
  db: DB,
  legacyFtsTable = false,
): SearchEngineStatus => {
  const fts5Available = probeFts5(db);
  status = {
    fts5Available,
    // The indexed LIKE implementation is tested and active on every build.
    // FTS5 can be activated later without changing callers of `searchLocal`.
    active: "like",
    legacyFtsTable,
  };
  return status;
};

export const getSearchEngineStatus = (): SearchEngineStatus => status;

/** Stable public search interface used by screens and services. */
export const searchLocal = globalSearch;
