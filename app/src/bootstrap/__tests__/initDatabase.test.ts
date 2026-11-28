import RNFS from "react-native-fs";
import { getDatabaseKey, peekDatabaseKey } from "../../security/keystore";
import { closeDatabase, openDatabase } from "../../db/client";
import { DatabaseStartupError, initDatabase } from "../initDatabase";

jest.mock("react-native-fs", () => ({
  DocumentDirectoryPath: "/data/user/0/com.mylifeos/files",
  exists: jest.fn(async () => true),
}));

jest.mock("@op-engineering/op-sqlite", () => ({
  ANDROID_DATABASE_PATH: "/data/user/0/com.mylifeos/databases/",
  open: jest.fn(),
}));

jest.mock("../../db/client", () => ({
  DB_NAME: "mylifeos.sqlite",
  openDatabase: jest.fn(() => ({
    executeSync: jest.fn(() => ({ rows: [{ user_version: 10 }] })),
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
jest.mock("../../security/keystore", () => ({
  getDatabaseKey: jest.fn(async () => "freshly-generated-key"),
  peekDatabaseKey: jest.fn(async () => null),
}));

describe("initDatabase key safety", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (RNFS.exists as jest.Mock).mockResolvedValue(true);
    (peekDatabaseKey as jest.Mock).mockResolvedValue(null);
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
});
