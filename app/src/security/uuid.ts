/*
 * MyLifeOS — UUID generation
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { getSecureRandomBytes } from "./secureRandom";

const HEX = "0123456789abcdef";

/**
 * RFC 4122 version 4 UUID built from 128 cryptographically secure random bits.
 * Version and variant bits are set explicitly after randomness is sourced.
 */
export const uuidv4 = (): string => {
  const bytes = getSecureRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  let result = "";
  for (let index = 0; index < bytes.length; index += 1) {
    if (index === 4 || index === 6 || index === 8 || index === 10) {
      result += "-";
    }
    const value = bytes[index];
    result += HEX[value >> 4] + HEX[value & 0x0f];
  }
  return result;
};
