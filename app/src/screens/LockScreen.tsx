/**
 * LockScreen — Master PIN & Biometric Authentication Gate.
 * Features:
 *  - PinKeypad integration with real-time verification against settingsStore
 *  - Biometric unlock (Face ID / Fingerprint)
 *  - Forgot PIN recovery
 * Batch 12.2
 */

import React, { useEffect, useState } from "react";
import { View, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { useTheme } from "@design";
import { Screen, Text, Icon, PinKeypad } from "../components";
import { useSettingsStore } from "../state/settingsStore";
import { useDatabaseState } from "../state/databaseState";
import { verifyPin } from "../security/pin";
import { verifyBiometric } from "../security/keystore";
import { Routes } from "../navigation/routes";

const LockScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const pinHash = useSettingsStore((s) => s.pin);
  const pinSalt = useSettingsStore((s) => s.pinSalt);
  const isBiometricEnabled = useSettingsStore((s) => s.isBiometricEnabled);
  const databaseStatus = useDatabaseState((s) => s.status);
  const databaseDiagnostics = useDatabaseState((s) => s.diagnostics);

  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [bypassed, setBypassed] = useState(false);

  useEffect(() => {
    if (bypassed) return;
    if (
      databaseStatus === "INITIALIZING" ||
      databaseStatus === "MIGRATING" ||
      databaseStatus === "RECOVERING" ||
      databaseStatus === "FAILED" ||
      databaseStatus === "DEGRADED"
    ) {
      return;
    }
    if (!pinHash) {
      navigation.replace(Routes.Onboarding);
    }
  }, [pinHash, databaseStatus, navigation, bypassed]);

  const databaseUnavailable =
    databaseStatus === "FAILED" || databaseStatus === "DEGRADED";
  // Only offer a data-free view when no PIN record is available at all. If
  // settings were hydrated, the normal PIN gate remains enforced.
  const canOpenWithoutData = databaseStatus === "FAILED" && !pinHash;

  const handleDigit = (digit: string) => {
    if (error) setError(undefined);
    const newPin = pin + digit;
    setPin(newPin);

    if (newPin.length === 4) {
      if (verifyPin(newPin, pinSalt, pinHash)) {
        navigation.replace(Routes.Main);
      } else {
        setError("Incorrect PIN. Try again.");
        setPin("");
      }
    }
  };

  const handleDelete = () => {
    if (error) setError(undefined);
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
    }
  };

  const handleBiometric = async () => {
    const unlocked = await verifyBiometric();
    if (unlocked) {
      navigation.replace(Routes.Main);
      return;
    }
    setError("Biometric verification was not completed.");
  };

  const handleForgotPin = () => {
    Alert.alert(
      "Forgot PIN?",
      "Your PIN never leaves this device and cannot be recovered remotely. Use the local data reset in Settings if you need to set a new PIN.",
      [{ text: "OK" }],
    );
  };

  return (
    <Screen edges={["top", "bottom"]} style={styles.screen}>
      <View style={styles.container}>
        {/* App Logo & Header */}
        <View style={styles.header}>
          <View
            style={[
              styles.logoCircle,
              { backgroundColor: `${theme.colors.accent}18` },
            ]}
          >
            <Icon name="shield-checkmark" size={32} color={theme.colors.accent} />
          </View>
          <Text variant="headline" color="text" style={styles.appName}>
            MY LIFE OS
          </Text>
          <Text variant="caption" color="textMuted">
            Enter Master PIN to Unlock
          </Text>
        </View>

        {/* Pin Keypad Component */}
        <View style={styles.keypadWrapper}>
          <PinKeypad
            pin={pin}
            onDigit={handleDigit}
            onDelete={handleDelete}
            onBiometric={handleBiometric}
            showBiometric={isBiometricEnabled}
            error={error}
          />
        </View>

        {databaseUnavailable && canOpenWithoutData ? (
          <View
            style={{
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 12,
            }}
          >
            <Text variant="caption" color="textMuted" style={{ textAlign: "center" }}>
              Local data services are unavailable. Your records have not been
              changed.
            </Text>
            {databaseDiagnostics.length > 0 ? (
              <Text variant="caption" color="textSubtle" style={{ textAlign: "center" }}>
                {databaseDiagnostics[0]}
              </Text>
            ) : null}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                setBypassed(true);
                navigation.replace(Routes.Main);
              }}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: `${theme.colors.accent}22`,
              }}
            >
              <Text variant="captionStrong" color="accent">
                Open interface without local data
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Footer: Forgot PIN & Offline Guarantee */}
        <View style={styles.footer}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleForgotPin}
            style={styles.forgotBtn}
          >
            <Text variant="captionStrong" color="accent">
              Forgot PIN?
            </Text>
          </TouchableOpacity>

          <Text variant="caption" color="textSubtle" style={{ marginTop: 8 }}>
            🔒 100% Offline • Encrypted on device
          </Text>
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  header: {
    alignItems: "center",
    marginTop: 20,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  appName: {
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: 4,
  },
  keypadWrapper: {
    width: "100%",
    alignItems: "center",
  },
  footer: {
    alignItems: "center",
    marginBottom: 10,
  },
  forgotBtn: {
    padding: 8,
  },
});

export default LockScreen;
export { LockScreen };
