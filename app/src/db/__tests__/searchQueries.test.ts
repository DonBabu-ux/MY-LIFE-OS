const mockExecuteSync = jest.fn();

jest.mock("../client", () => ({
  getDb: () => ({ executeSync: (...args: any[]) => mockExecuteSync(...args) }),
}));

import { globalSearch } from "../queries/searchQueries";

describe("local global search", () => {
  beforeEach(() => {
    mockExecuteSync.mockReset();
    mockExecuteSync.mockImplementation((sql: string) => ({
      rows: sql.includes("FROM transactions")
        ? [
            {
              id: "tx-1",
              title: "Java House",
              subtitle: "Coffee",
              occurred_at: "2026-01-10T09:00:00.000Z",
              amount_minor: 45000,
              currency: "KES",
            },
          ]
        : [],
    }));
  });

  it("ignores short queries without touching SQLite", () => {
    expect(globalSearch("j")).toEqual([]);
    expect(mockExecuteSync).not.toHaveBeenCalled();
  });

  it("searches only local tables and maps hits to navigation-ready data", () => {
    const hits = globalSearch("java", "transactions");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      id: "tx-1",
      kind: "transactions",
      title: "Java House",
      amountMinor: 45000,
    });
    expect(mockExecuteSync).toHaveBeenCalledWith(
      expect.stringContaining("LOWER(COALESCE(merchant"),
      expect.arrayContaining(["%java%"]),
    );
  });

  it("honours a scope filter", () => {
    const hits = globalSearch("java", "notes");
    expect(hits).toEqual([]);
    expect(mockExecuteSync.mock.calls[0][0]).not.toContain("FROM transactions");
  });
});
