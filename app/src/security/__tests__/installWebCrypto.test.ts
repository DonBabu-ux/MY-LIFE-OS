import { NativeModules } from "react-native";
import "../installWebCrypto";

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("Web Crypto compatibility", () => {
  it("exposes getRandomValues and randomUUID", () => {
    expect(typeof globalThis.crypto.getRandomValues).toBe("function");
    expect(typeof globalThis.crypto.randomUUID).toBe("function");
  });

  it("fills typed arrays with random bytes", () => {
    const bytes = new Uint8Array(64);
    const result = globalThis.crypto.getRandomValues(bytes);

    expect(result).toBe(bytes);
    expect(bytes.some((byte) => byte !== 0)).toBe(true);
  });

  it("supports the uuid package that caused the startup exception", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { v4 } = require("uuid");
    expect(v4()).toMatch(UUID_V4_PATTERN);
  });

  it("uses the native source when the platform does not provide Web Crypto", () => {
    const cryptoObject = globalThis.crypto as Crypto & {
      getRandomValues?: Crypto["getRandomValues"];
    };
    const originalCrypto = cryptoObject.getRandomValues;
    const nativeModules = NativeModules as Record<string, unknown>;
    const originalNative = nativeModules.MyLifeSecureRandom;

    nativeModules.MyLifeSecureRandom = {
      randomBytesHex: (length: number) => "ab".repeat(length),
    };
    Object.defineProperty(cryptoObject, "getRandomValues", {
      value: undefined,
      configurable: true,
      writable: true,
    });

    try {
      jest.isolateModules(() => {
        require("../installWebCrypto");
      });

      expect(typeof cryptoObject.getRandomValues).toBe("function");
      const bytes = cryptoObject.getRandomValues(new Uint8Array(16));
      expect(Array.from(bytes)).toEqual(new Array(16).fill(0xab));
    } finally {
      nativeModules.MyLifeSecureRandom = originalNative;
      cryptoObject.getRandomValues = originalCrypto;
    }
  });
});
