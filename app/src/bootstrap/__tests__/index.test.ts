import { bootstrap } from "../index";
import { initAi } from "../initAi";
import { initDatabase } from "../initDatabase";
import { initNotifications } from "../initNotifications";
import { initPermissions } from "../initPermissions";
import { initSync } from "../initSync";
import { initSecurity } from "../initSecurity";
import { initSearch } from "../initSearch";
import { initFileStorage } from "../initFileStorage";
import { initBackup } from "../initBackup";
import { initOta } from "../initOta";
import { useDatabaseState } from "../../state/databaseState";

jest.mock("../initAi", () => ({ initAi: jest.fn(async () => {}) }));
jest.mock("../initDatabase", () => ({ initDatabase: jest.fn(async () => {}) }));
jest.mock("../hydrateStores", () => ({ hydrateStores: jest.fn(async () => {}) }));
jest.mock("../../state/settingsStore", () => ({
  hydrateSettings: jest.fn(),
  flushPendingSettingsWrites: jest.fn(),
}));
jest.mock("../initSecurity", () => ({ initSecurity: jest.fn(async () => {}) }));
jest.mock("../initSearch", () => ({ initSearch: jest.fn(async () => {}) }));
jest.mock("../initFileStorage", () => ({ initFileStorage: jest.fn(async () => {}) }));
jest.mock("../initBackup", () => ({ initBackup: jest.fn(async () => {}) }));
jest.mock("../initOta", () => ({ initOta: jest.fn(async () => {}) }));
jest.mock("../initNotifications", () => ({
  initNotifications: jest.fn(async () => {
    throw new Error("notification engine unavailable");
  }),
}));
jest.mock("../initPermissions", () => ({ initPermissions: jest.fn(async () => {}) }));
jest.mock("../initSync", () => ({ initSync: jest.fn(async () => {}) }));
jest.mock("../initAnalytics", () => ({ initAnalytics: jest.fn(async () => {}) }));

const flushBackgroundWork = (): Promise<void> =>
  new Promise((resolve) => setImmediate(resolve));

describe("UI-first bootstrap", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    useDatabaseState.setState({
      status: "INITIALIZING",
      detail: "Preparing local data services…",
      diagnostics: [],
      attempt: 0,
    });
    (initDatabase as jest.Mock).mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns immediately without waiting for any subsystem", () => {
    const handle = bootstrap();

    expect(typeof handle.startedAt).toBe("number");
    expect(handle).not.toBeInstanceOf(Promise);
    expect(initDatabase).toHaveBeenCalledTimes(1);
  });

  it("does not block when a non-critical service fails", async () => {
    bootstrap();
    await flushBackgroundWork();

    expect(initNotifications).toHaveBeenCalledTimes(1);
    expect(initPermissions).toHaveBeenCalledTimes(1);
    expect(initSync).toHaveBeenCalledTimes(1);
    expect(initSecurity).toHaveBeenCalledTimes(1);
    expect(initSearch).toHaveBeenCalledTimes(1);
    expect(initFileStorage).toHaveBeenCalledTimes(1);
    expect(initBackup).toHaveBeenCalledTimes(1);
    expect(initOta).toHaveBeenCalledTimes(1);
    expect(initAi).toHaveBeenCalledTimes(1);
    expect(useDatabaseState.getState().status).toBe("CONNECTED");
  });

  it("keeps the interface open and reports a database failure", async () => {
    (initDatabase as jest.Mock).mockRejectedValueOnce(
      new Error("Existing encrypted data found but its Keystore key is unavailable."),
    );

    bootstrap();
    await flushBackgroundWork();

    expect(useDatabaseState.getState().status).toBe("FAILED");
    expect(useDatabaseState.getState().diagnostics[0]).toMatch(/Keystore key/);
    expect(initNotifications).toHaveBeenCalledTimes(1);
  });
});
