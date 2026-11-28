import { getSearchEngineStatus } from "../services/search/searchEngine";

/**
 * Registers the common local-search interface before the database is open.
 * Screens receive skeletons until SQLite connects; search capability itself is
 * probed against the real SQLite binary during database initialization.
 */
export const initSearch = async (): Promise<void> => {
  // Touching the accessor confirms the shared interface is ready. FTS5 may be
  // absent; the indexed LIKE backend remains usable either way.
  getSearchEngineStatus();
};
