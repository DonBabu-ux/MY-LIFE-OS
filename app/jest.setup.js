/* Test-only native mocks. No production module is affected. */

jest.mock("@op-engineering/op-sqlite", () => {
  const database = {
    execute: jest.fn(),
    executeSync: jest.fn(() => ({ rows: [] })),
    transaction: jest.fn(async (callback) =>
      callback({ execute: jest.fn(), executeSync: jest.fn() }),
    ),
    close: jest.fn(),
  };
  return {
    open: jest.fn(() => database),
    DB: jest.fn(),
  };
});

jest.mock("react-native-keychain", () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: "when_unlocked" },
  ACCESS_CONTROL: { BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE: "biometry" },
  getGenericPassword: jest.fn(async () => false),
  setGenericPassword: jest.fn(async () => true),
  resetGenericPassword: jest.fn(async () => true),
  getSupportedBiometryType: jest.fn(async () => null),
}));
