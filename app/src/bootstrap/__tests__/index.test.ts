import { bootstrap } from "../index";
import { initDatabase } from "../initDatabase";

jest.mock("../initSecurity", () => ({ initSecurity: jest.fn(async () => {}) }));
jest.mock("../initDatabase", () => ({ initDatabase: jest.fn(async () => {}) }));
jest.mock("../hydrateStores", () => ({ hydrateStores: jest.fn(async () => {}) }));
jest.mock("../../state/settingsStore", () => ({ hydrateSettings: jest.fn() }));
jest.mock("../initNotifications", () => ({
  initNotifications: jest.fn(async () => [
    "channels: Native notification module is unavailable in this build.",
  ]),
}));
jest.mock("../initPermissions", () => ({ initPermissions: jest.fn(async () => {}) }));
jest.mock("../initSync", () => ({ initSync: jest.fn(async () => {}) }));
jest.mock("../initAnalytics", () => ({ initAnalytics: jest.fn(async () => {}) }));

describe("bootstrap", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (initDatabase as jest.Mock).mockResolvedValue(undefined);
  });

  it("does not block startup when only notifications are degraded", async () => {
    const result = await bootstrap();

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings.some((warning) => warning.startsWith("Notifications:"))).toBe(true);
  });

  it("blocks startup only when a critical stage fails", async () => {
    (initDatabase as jest.Mock).mockRejectedValueOnce(
      new Error("Existing encrypted data found but its Keystore key is unavailable."),
    );

    const result = await bootstrap();

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatch(/^Database:/);
  });
});
