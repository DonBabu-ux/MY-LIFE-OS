import { initAnalytics } from "./initAnalytics";
import { initDatabase } from "./initDatabase";
import { hydrateStores } from "./hydrateStores";
import { hydrateSettings } from "../state/settingsStore";
import { initNotifications } from "./initNotifications";
import { initPermissions } from "./initPermissions";
import { initSecurity } from "./initSecurity";
import { initSync } from "./initSync";

export type BootstrapResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

type Step = {
  name: string;
  fn: () => Promise<unknown>;
  critical: boolean;
};

export const bootstrap = async (): Promise<BootstrapResult> => {
  const errors: string[] = [];
  const warnings: string[] = [];

  const steps: Step[] = [
    { name: "Security", fn: initSecurity, critical: true },
    {
      name: "Database",
      critical: true,
      fn: async () => {
        await initDatabase();
        hydrateSettings();
        await hydrateStores();
      },
    },
    {
      name: "Notifications",
      critical: false,
      fn: async () => {
        const notificationWarnings = await initNotifications();
        warnings.push(
          ...notificationWarnings.map((message) => `Notifications: ${message}`),
        );
      },
    },
    { name: "Permissions", fn: initPermissions, critical: false },
    { name: "Sync", fn: initSync, critical: false },
    { name: "Analytics", fn: initAnalytics, critical: false },
  ];

  for (const step of steps) {
    try {
      await step.fn();
    } catch (err) {
      const detail = (err as Error)?.message || String(err);
      console.error(`[MyLifeOS] bootstrap stage "${step.name}" failed:`, detail);
      if (step.critical) {
        errors.push(`${step.name}: ${detail}`);
      } else {
        warnings.push(`${step.name}: ${detail}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
};
