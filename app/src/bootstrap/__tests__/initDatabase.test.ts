import RNFS from "react-native-fs";
import { getDatabaseKey, peekDatabaseKey } from "../../security/keystore";
import { closeDatabase, openDatabase } from "../../db/client";
import { configureSearchEngine } from "../../services/search/searchEngine";
import { DatabaseStartupError, initDatabase } from "../initDatabase";

jest.mock("react-native-fs", () => ({
  DocumentDirectoryPath: "/data/user/0/com.mylifeos/files",
  exists: jest.fn(async () => true),
  copyFile: jest.fn(async () => true),
}));

jest.mock("@op-engineering/op-sqlite", () => ({
  ANDROID_DATABASE_PATH: "/data/user/0/com.mylifeos/databases/",
  open: jest.fn(),
}));

let mockLegacyFtsTable = false;

jest.mock("../../db/client", () => ({
  DB_NAME: "mylifeos.sqlite",
  openDatabase: jest.fn(() => ({
    executeSync: jest.fn((sql: string) => {
      if (sql.includes("integrity_check")) {
        return { rows: [{ integrity_check: "ok" }] };
      }
      if (sql.includes("sqlite_master")) {
        return { rows: mockLegacyFtsTable ? [{ present: 1 }] : [] };
      }
      return { rows: [{ user_version: 10 }] };
    }),
    transaction: jest.fn(async (callback: any) =>
      callback({ execute: jest.fn(), executeSync: jest.fn() }),
    ),
  })),
  closeDatabase: jest.fn(),
}));

jest.mock("../../db/migrations", () => ({ migrations: [] }));
jest.mock("../../db/repositories/categoryRepository", () => ({
  categoryRepository: { seedDefaults: jest.fn() },
}));
jest.mock("../../services/search/searchEngine", () => ({
  configureSearchEngine: jest.fn(),
}));
jest.mock("../../security/keystore", () => ({
  getDatabaseKey: jest.fn(async () => "freshly-generated-key"),
  peekDatabaseKey: jest.fn(async () => null),
}));

describe("initDatabase key safety", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (RNFS.exists as jest.Mock).mockResolvedValue(true);
    (RNFS.copyFile as jest.Mock).mockResolvedValue(true);
    (peekDatabaseKey as jest.Mock).mockResolvedValue(null);
    mockLegacyFtsTable = false;
    (configureSearchEngine as jest.Mock).mockImplementation(() => ({}));
  });

  it("never generates a key or opens a new database over existing encrypted data", async () => {
    await expect(initDatabase()).rejects.toBeInstanceOf(DatabaseStartupError);
    await expect(initDatabase()).rejects.toMatchObject({ code: "KEY_UNAVAILABLE" });

    expect(getDatabaseKey).not.toHaveBeenCalled();
    expect(openDatabase).not.toHaveBeenCalled();
    expect(closeDatabase).not.toHaveBeenCalled();
  });

  it("opens an existing database only with the stored key", async () => {
    (peekDatabaseKey as jest.Mock).mockResolvedValue("stored-key");

    await initDatabase();

    expect(getDatabaseKey).not.toHaveBeenCalled();
    expect(openDatabase).toHaveBeenCalledWith("stored-key");
  });

  it("generates a key only for a fresh installation", async () => {
    (RNFS.exists as jest.Mock).mockResolvedValue(false);

    await initDatabase();

    expect(getDatabaseKey).toHaveBeenCalledTimes(1);
    expect(openDatabase).toHaveBeenCalledWith("freshly-generated-key");
  });

  it("reports migration phases in order", async () => {
    (peekDatabaseKey as jest.Mock).mockResolvedValue("stored-key");
    const phases: string[] = [];

    await initDatabase((phase) => phases.push(phase));

    expect(phases).toEqual(["opening", "verifying"]);
  });

  it("inspects a legacy FTS5 table and passes it to search capability", async () => {
    (peekDatabaseKey as jest.Mock).mockResolvedValue("stored-key");
    mockLegacyFtsTable = true;

    await initDatabase();

    expect(configureSearchEngine).toHaveBeenCalledWith(
      expect.objectContaining({ executeSync: expect.any(Function) }),
      true,
    );
  });

  it("does not fail database startup when the optional FTS5 probe is unavailable", async () => {
    (peekDatabaseKey as jest.Mock).mockResolvedValue("stored-key");
    (configureSearchEngine as jest.Mock).mockImplementation(() => {
      throw new Error("no such module: fts5");
    });
    jest.spyOn(console, "warn").mockImplementation(() => {});

    await expect(initDatabase()).resolves.toBeUndefined();

    jest.restoreAllMocks();
  });
});
