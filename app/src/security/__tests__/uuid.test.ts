import { getSecureRandomBytes } from "../secureRandom";
import { uuidv4 } from "../uuid";

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("secure UUID generation", () => {
  it("generates RFC 4122 version 4 identifiers", () => {
    expect(uuidv4()).toMatch(UUID_V4_PATTERN);
  });

  it("generates unique identifiers repeatedly", () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv4()));
    expect(ids.size).toBe(1000);
  });

  it("sources bytes from the secure random provider, not Math.random", () => {
    const mathRandom = jest.spyOn(Math, "random");
    const bytes = getSecureRandomBytes(32);

    expect(bytes).toHaveLength(32);
    expect(bytes.some((byte) => byte !== 0)).toBe(true);
    expect(mathRandom).not.toHaveBeenCalled();
    mathRandom.mockRestore();
  });

  it("rejects invalid random-byte lengths", () => {
    expect(() => getSecureRandomBytes(0)).toThrow(/1 to 4096/);
    expect(() => getSecureRandomBytes(1.5)).toThrow(/1 to 4096/);
  });
});
