import { initDatabase } from "../../../bootstrap/initDatabase";
import { hydrateStores } from "../../../bootstrap/hydrateStores";
import { hydrateSettings } from "../../../state/settingsStore";
import { getSearchEngineStatus } from "../../search/searchEngine";
import { connectDatabase, retryDatabase } from "../connectionManager";
import { useDatabaseState } from "../../../state/databaseState";

jest.mock("../../../bootstrap/initDatabase", () => ({
  initDatabase: jest.fn(async () => {}),
}));
jest.mock("../../../bootstrap/hydrateStores", () => ({
  hydrateStores: jest.fn(async () => {}),
}));
jest.mock("../../../state/settingsStore", () => ({
  hydrateSettings: jest.fn(),
  flushPendingSettingsWrites: jest.fn(),
}));
jest.mock("../../search/searchEngine", () => ({
  getSearchEngineStatus: jest.fn(() => ({
    fts5Available: false,
    active: "like",
    legacyFtsTable: false,
  })),
}));

describe("database connection manager", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
    useDatabaseState.setState({
      status: "INITIALIZING",
      detail: "Preparing local data services…",
      diagnostics: [],
      fts5Available: false,
      activeSearchBackend: "like",
      legacyFtsTable: false,
      attempt: 0,
    });
    (initDatabase as jest.Mock).mockResolvedValue(undefined);
    (getSearchEngineStatus as jest.Mock).mockReturnValue({
      fts5Available: false,
      active: "like",
      legacyFtsTable: false,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("moves through phases to CONNECTED and hydrates real records only", async () => {
    (initDatabase as jest.Mock).mockImplementation(
      async (onPhase?: (phase: string) => void) => {
        onPhase?.("opening");
        onPhase?.("migrating");
        onPhase?.("verifying");
      },
    );

    await connectDatabase();

    expect(useDatabaseState.getState().status).toBe("CONNECTED");
    expect(hydrateSettings).toHaveBeenCalledTimes(1);
    expect(hydrateStores).toHaveBeenCalledTimes(1);
    expect(useDatabaseState.getState().activeSearchBackend).toBe("like");
  });

  it("records a failure with diagnostics without leaving the interface", async () => {
    (initDatabase as jest.Mock).mockRejectedValueOnce(
      new Error("no such module: fts5"),
    );

    await connectDatabase();

    expect(useDatabaseState.getState().status).toBe("FAILED");
    expect(useDatabaseState.getState().diagnostics).toContain(
      "no such module: fts5",
    );
    expect(hydrateStores).not.toHaveBeenCalled();
  });

  it("retries the real connection and reuses an in-flight attempt", async () => {
    (initDatabase as jest.Mock)
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce(undefined);

    await connectDatabase();
    expect(useDatabaseState.getState().status).toBe("FAILED");

    await Promise.all([retryDatabase(), retryDatabase()]);

    expect(initDatabase).toHaveBeenCalledTimes(2);
    expect(useDatabaseState.getState().attempt).toBe(1);
    expect(useDatabaseState.getState().status).toBe("CONNECTED");
    expect(hydrateStores).toHaveBeenCalledTimes(1);
  });

  it("marks DEGRADED when hydration fails but the database is usable", async () => {
    (hydrateStores as jest.Mock).mockRejectedValueOnce(
      new Error("one widget could not load"),
    );

    await connectDatabase();

    expect(useDatabaseState.getState().status).toBe("DEGRADED");
    expect(useDatabaseState.getState().diagnostics).toContain(
      "one widget could not load",
    );
  });
});
