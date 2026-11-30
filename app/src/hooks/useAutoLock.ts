import { AppState, type AppStateStatus } from "react-native";
import { useEffect, useRef } from "react";
import type { NavigationContainerRefWithCurrent } from "@react-navigation/native";
import { Routes } from "../navigation/routes";
import { useSettingsStore } from "../state/settingsStore";

const TIMEOUT_MS: Record<string, number> = {
  immediate: 0,
  "1min": 60_000,
  "5min": 300_000,
  "15min": 900_000,
  never: Number.POSITIVE_INFINITY,
};

/**
 * Enforces the configured auto-lock timeout using app foreground/background
 * transitions and navigation activity. It never locks the Lock screen itself.
 */
export const useAutoLock = (
  navigationRef: NavigationContainerRefWithCurrent<any> | null,
): void => {
  const autoLockTimeout = useSettingsStore((s) => s.autoLockTimeout);
  const pinConfigured = useSettingsStore((s) => Boolean(s.pin));
  const lastActivity = useRef(Date.now());
  const timeout = TIMEOUT_MS[autoLockTimeout] ?? Number.POSITIVE_INFINITY;

  useEffect(() => {
    if (!pinConfigured || !navigationRef || timeout === Number.POSITIVE_INFINITY) {
      return;
    }

    const lock = () => {
      if (navigationRef.getCurrentRoute()?.name === Routes.Lock) return;
      navigationRef.navigate(Routes.Lock);
    };

    const onAppState = (status: AppStateStatus) => {
      if (status === "active") {
        const elapsed = Date.now() - lastActivity.current;
        if (elapsed >= timeout) lock();
        lastActivity.current = Date.now();
      } else if (timeout === 0) {
        lastActivity.current = 0;
        lock();
      } else {
        lastActivity.current = Date.now();
      }
    };

    const subscription = AppState.addEventListener("change", onAppState);
    const unsubscribe = navigationRef.addListener("state", () => {
      lastActivity.current = Date.now();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === "active" && Date.now() - lastActivity.current >= timeout) {
        lock();
      }
    }, 5_000);

    return () => {
      subscription.remove();
      unsubscribe();
      clearInterval(interval);
    };
  }, [navigationRef, pinConfigured, timeout]);
};
