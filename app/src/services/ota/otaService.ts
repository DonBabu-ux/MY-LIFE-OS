import { NativeModules } from "react-native";

export type OtaResultKind =
  | "state"
  | "no_update"
  | "already_staged"
  | "update_available"
  | "staged"
  | "applied"
  | "discarded";

export interface OtaState {
  available: boolean;
  kind: OtaResultKind;
  runtimeVersion: string | null;
  appliedVersion: string | null;
  stagedVersion: string | null;
  updateVersion: string | null;
  updateSize: number;
}

interface NativeOtaState {
  kind?: string;
  available?: boolean;
  runtimeVersion?: string | null;
  appliedVersion?: string | null;
  stagedVersion?: string | null;
  updateVersion?: string | null;
  updateSize?: number;
}

interface NativeOtaModule {
  getState(): Promise<NativeOtaState>;
  checkForUpdate(): Promise<NativeOtaState>;
  downloadUpdate(): Promise<NativeOtaState>;
  applyUpdate(): Promise<{ kind?: string; version?: string }>;
  discardStagedUpdate(): Promise<NativeOtaState>;
  restart(): void;
}

const KINDS: OtaResultKind[] = [
  "state",
  "no_update",
  "already_staged",
  "update_available",
  "staged",
  "applied",
  "discarded",
];

const nativeModule = NativeModules.OtaModule as NativeOtaModule | undefined;

export class OtaUnavailableError extends Error {
  constructor() {
    super("OTA updates are unavailable in this build");
    this.name = "OtaUnavailableError";
  }
}

export const UNAVAILABLE_OTA_STATE: OtaState = {
  available: false,
  kind: "state",
  runtimeVersion: null,
  appliedVersion: null,
  stagedVersion: null,
  updateVersion: null,
  updateSize: 0,
};

export function normalizeOtaState(value: NativeOtaState | null | undefined): OtaState {
  if (!value) return UNAVAILABLE_OTA_STATE;
  const kind = KINDS.includes(value.kind as OtaResultKind)
    ? (value.kind as OtaResultKind)
    : "state";
  const size = Number(value.updateSize ?? 0);
  return {
    available: value.available === true,
    kind,
    runtimeVersion: value.runtimeVersion ?? null,
    appliedVersion: value.appliedVersion ?? null,
    stagedVersion: value.stagedVersion ?? null,
    updateVersion: value.updateVersion ?? null,
    updateSize: Number.isFinite(size) && size > 0 ? Math.round(size) : 0,
  };
}

export function formatOtaSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Unknown size";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function requireNative(): NativeOtaModule {
  if (!nativeModule?.getState || !nativeModule.checkForUpdate) {
    throw new OtaUnavailableError();
  }
  return nativeModule;
}

export const otaService = {
  isAvailable(): boolean {
    return Boolean(nativeModule?.getState);
  },

  async getState(): Promise<OtaState> {
    if (!otaService.isAvailable()) return UNAVAILABLE_OTA_STATE;
    return normalizeOtaState(await requireNative().getState());
  },

  async checkForUpdate(): Promise<OtaState> {
    return normalizeOtaState(await requireNative().checkForUpdate());
  },

  async downloadUpdate(): Promise<OtaState> {
    return normalizeOtaState(await requireNative().downloadUpdate());
  },

  async applyUpdate(): Promise<string | null> {
    const result = await requireNative().applyUpdate();
    return result.version ?? null;
  },

  async discardStagedUpdate(): Promise<OtaState> {
    return normalizeOtaState(await requireNative().discardStagedUpdate());
  },

  restart(): void {
    if (!nativeModule?.restart) throw new OtaUnavailableError();
    nativeModule.restart();
  },
};

export default otaService;
