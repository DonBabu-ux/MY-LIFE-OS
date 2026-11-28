import {
  UNAVAILABLE_OTA_STATE,
  formatOtaSize,
  normalizeOtaState,
} from "../otaService";

describe("OTA service normalization", () => {
  it("returns a safe offline state when native data is missing", () => {
    expect(normalizeOtaState(null)).toEqual(UNAVAILABLE_OTA_STATE);
    expect(normalizeOtaState({})).toEqual(UNAVAILABLE_OTA_STATE);
  });

  it("preserves verified update metadata and ignores unknown kinds", () => {
    const state = normalizeOtaState({
      kind: "update_available",
      available: true,
      runtimeVersion: "android-native-4",
      appliedVersion: "old-commit",
      stagedVersion: null,
      updateVersion: "new-commit",
      updateSize: 12_345_678,
    });

    expect(state.kind).toBe("update_available");
    expect(state.appliedVersion).toBe("old-commit");
    expect(state.updateVersion).toBe("new-commit");
    expect(state.updateSize).toBe(12_345_678);
    expect(normalizeOtaState({ kind: "unexpected" }).kind).toBe("state");
  });

  it("formats bundle sizes for display", () => {
    expect(formatOtaSize(0)).toBe("Unknown size");
    expect(formatOtaSize(2048)).toBe("2 KB");
    expect(formatOtaSize(3 * 1024 * 1024)).toBe("3.0 MB");
  });
});
