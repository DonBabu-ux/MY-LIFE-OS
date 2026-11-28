/*
 * MyLifeOS — Security/Keystore
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * Android Keystore-backed encryption key management for MyLifeOS.
 * Secure key generation, storage, and biometric-backed PIN protection.
 *
 * DO NOT remove or modify this copyright notice.
 */

import * as Keychain from "react-native-keychain";
import { v4 as uuidv4 } from "uuid";

const DATABASE_KEY_SERVICE = "mylifeos.database-key";

/**
 * SQLCipher key is generated once and kept in the Android Keystore-backed
 * Keychain. It is never written to SQLite or app preferences.
 */
export const getDatabaseKey = async (): Promise<string> => {
  const existing = await Keychain.getGenericPassword({
    service: DATABASE_KEY_SERVICE,
  });
  if (existing && existing.password) {
    return existing.password;
  }

  const key = `${uuidv4()}${uuidv4()}`.replace(/-/g, "");
  await Keychain.setGenericPassword("database", key, {
    service: DATABASE_KEY_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
};

export const biometricAvailable = async (): Promise<boolean> => {
  try {
    return Boolean(await Keychain.getSupportedBiometryType());
  } catch {
    return false;
  }
};

/**
 * Verifies device biometrics through Keychain access control. The stored
 * credential is a non-sensitive marker; no PIN or personal data is used.
 */
export const verifyBiometric = async (): Promise<boolean> => {
  try {
    const result = await Keychain.getGenericPassword({
      service: "mylifeos.biometric-gate",
      authenticationPrompt: {
        title: "Unlock MyLifeOS",
        subtitle: "Confirm it is you",
      },
    });
    return Boolean(result);
  } catch {
    return false;
  }
};

export const enableBiometricGate = async (): Promise<boolean> => {
  if (!(await biometricAvailable())) return false;
  await Keychain.setGenericPassword("biometric", "enabled", {
    service: "mylifeos.biometric-gate",
    accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return true;
};

export const disableBiometricGate = async (): Promise<void> => {
  await Keychain.resetGenericPassword({ service: "mylifeos.biometric-gate" });
};
