/*
 * MyLifeOS — Secure randomness
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { NativeModules } from "react-native";

type SecureRandomNativeModule = {
  /** Synchronously returns `length` cryptographic bytes as lowercase hex. */
  randomBytesHex: (length: number) => string;
};

const native = NativeModules?.MyLifeSecureRandom as
  | SecureRandomNativeModule
  | undefined;

const decodeHex = (hex: string, expectedLength: number): Uint8Array => {
  if (
    typeof hex !== "string" ||
    hex.length !== expectedLength * 2 ||
    !/^[0-9a-f]+$/.test(hex)
  ) {
    throw new Error("Secure random source returned malformed bytes.");
  }
  const bytes = new Uint8Array(expectedLength);
  for (let index = 0; index < expectedLength; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
};

/**
 * The single source of cryptographically secure random bytes for MyLifeOS.
 *
 * Android: java.security.SecureRandom through a synchronous native bridge.
 * Web/tests: the platform Web Crypto API. There is deliberately no
 * Math.random(), timestamp or device-identifier fallback.
 */
export const getSecureRandomBytes = (length: number): Uint8Array => {
  if (!Number.isInteger(length) || length < 1 || length > 4096) {
    throw new Error("Secure random length must be an integer from 1 to 4096.");
  }

  if (typeof native?.randomBytesHex === "function") {
    return decodeHex(native.randomBytesHex(length), length);
  }

  const browserCrypto = globalThis.crypto as Crypto | undefined;
  if (typeof browserCrypto?.getRandomValues === "function") {
    return browserCrypto.getRandomValues(new Uint8Array(length));
  }

  throw new Error(
    "No cryptographically secure random source is available. " +
      "SecureRandom native module and Web Crypto are both unavailable.",
  );
};
