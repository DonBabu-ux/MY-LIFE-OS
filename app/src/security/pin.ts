import { v4 as uuidv4 } from "uuid";
import { sha256Hex } from "./crypto";

export type PinRecord = {
  salt: string;
  hash: string;
};

export const hashPin = (pin: string, salt: string): string =>
  sha256Hex(`${salt}:${pin}`);

export const createPinRecord = (pin: string): PinRecord => {
  if (!/^\d{4,8}$/.test(pin)) {
    throw new Error("PIN must contain 4 to 8 digits.");
  }
  const salt = uuidv4();
  return { salt, hash: hashPin(pin, salt) };
};

export const verifyPin = (pin: string, salt: string, hash: string): boolean => {
  if (!salt || !hash || !/^\d{4,8}$/.test(pin)) return false;
  return hashPin(pin, salt) === hash;
};
