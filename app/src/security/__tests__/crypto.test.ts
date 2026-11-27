import { sha256Hex } from "../crypto";
import { createPinRecord, hashPin, verifyPin } from "../pin";

describe("local PIN hashing", () => {
  it("matches known SHA-256 vectors", () => {
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(sha256Hex("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("verifies a salted PIN without storing plaintext", () => {
    const record = createPinRecord("4821");
    expect(record.hash).not.toContain("4821");
    expect(verifyPin("4821", record.salt, record.hash)).toBe(true);
    expect(verifyPin("4822", record.salt, record.hash)).toBe(false);
  });

  it("rejects malformed PINs", () => {
    expect(() => createPinRecord("12")).toThrow();
    expect(verifyPin("abcd", "salt", hashPin("1234", "salt"))).toBe(false);
  });
});
