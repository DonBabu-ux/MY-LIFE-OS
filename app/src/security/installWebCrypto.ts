/*
 * MyLifeOS — Web Crypto compatibility
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { getSecureRandomBytesFrom } from "./secureRandom";
import { uuidv4 } from "./uuid";

const define = (
  target: object,
  name: string,
  value: unknown,
): void => {
  Object.defineProperty(target, name, {
    value,
    configurable: true,
    writable: true,
    enumerable: false,
  });
};

/**
 * Install Web Crypto methods backed by MyLifeOS's audited secure random source.
 *
 * Imported as the very first side effect of both JS entry points so any library
 * that calls crypto.getRandomValues() (notably uuid v11) succeeds before its
 * first invocation. Existing platform implementations are never replaced.
 */
export const installWebCrypto = (): void => {
  const globalObject = globalThis as typeof globalThis & {
    crypto?: Crypto;
  };

  let cryptoObject = globalObject.crypto;
  if (!cryptoObject || typeof cryptoObject !== "object") {
    cryptoObject = {} as Crypto;
    define(globalObject, "crypto", cryptoObject);
  }

  // Capture the platform implementation before installing a shim. Passing it
  // explicitly prevents the shim from recursively calling itself.
  const platformGetRandomValues =
    typeof cryptoObject.getRandomValues === "function"
      ? cryptoObject.getRandomValues.bind(cryptoObject)
      : null;

  if (typeof cryptoObject.getRandomValues !== "function") {
    define(cryptoObject, "getRandomValues", (<T extends ArrayBufferView | null>(
      array: T,
    ): T => {
      if (array == null) {
        throw new TypeError("getRandomValues requires an ArrayBufferView.");
      }
      if (array.byteLength > 65536) {
        throw new Error("getRandomValues quota exceeded (max 65536 bytes).");
      }
      const random = getSecureRandomBytesFrom(
        array.byteLength,
        platformGetRandomValues,
      );
      new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(random);
      return array;
    }) as Crypto["getRandomValues"]);
  }

  if (typeof cryptoObject.randomUUID !== "function") {
    define(cryptoObject, "randomUUID", uuidv4);
  }
};

installWebCrypto();
