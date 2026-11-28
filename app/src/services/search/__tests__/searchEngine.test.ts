import type { DB } from "@op-engineering/op-sqlite";
import { globalSearch } from "../../../db/queries/searchQueries";
import {
  configureSearchEngine,
  getSearchEngineStatus,
  probeFts5,
  searchLocal,
} from "../searchEngine";

jest.mock("../../../db/queries/searchQueries", () => ({
  globalSearch: jest.fn(() => [{ id: "tx-1" }]),
}));

const fakeDb = (createThrows: boolean): DB =>
  ({
    executeSync: jest.fn((sql: string) => {
      if (sql.includes("CREATE VIRTUAL TABLE") && createThrows) {
        throw new Error("no such module: fts5");
      }
      return { rows: [] };
    }),
  }) as unknown as DB;

describe("search engine capability", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("reports FTS5 available when the real SQLite binary accepts the probe", () => {
    const result = configureSearchEngine(fakeDb(false));

    expect(result).toEqual({
      fts5Available: true,
      active: "like",
      legacyFtsTable: false,
    });
    expect(getSearchEngineStatus()).toEqual(result);
  });

  it("falls back cleanly when the SQLite binary has no FTS5 module", () => {
    const result = configureSearchEngine(fakeDb(true));

    expect(result).toEqual({
      fts5Available: false,
      active: "like",
      legacyFtsTable: false,
    });
    expect(getSearchEngineStatus().active).toBe("like");
  });

  it("records a legacy FTS5 table without changing it", () => {
    const result = configureSearchEngine(fakeDb(false), true);

    expect(result.legacyFtsTable).toBe(true);
  });

  it("always cleans up the temporary probe table", () => {
    const db = fakeDb(true);
    probeFts5(db);

    const executed = (db.executeSync as unknown as jest.Mock).mock.calls.map(
      (call) => call[0] as string,
    );
    expect(executed.some((sql) => sql.includes("DROP TABLE"))).toBe(true);
  });

  it("keeps one public search interface for every backend", () => {
    expect(searchLocal("java")).toEqual([{ id: "tx-1" }]);
    expect(globalSearch).toHaveBeenCalledWith("java");
  });
});
