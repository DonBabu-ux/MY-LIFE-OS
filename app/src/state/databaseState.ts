/*
 * MyLifeOS — Database connection state
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */

import { create } from "zustand";

export type DatabaseStatus =
  | "INITIALIZING"
  | "CONNECTED"
  | "MIGRATING"
  | "DEGRADED"
  | "FAILED"
  | "RECOVERING";

export interface DatabaseState {
  status: DatabaseStatus;
  detail: string;
  diagnostics: string[];
  fts5Available: boolean;
  activeSearchBackend: "fts5" | "like";
  legacyFtsTable: boolean;
  attempt: number;
  setStatus: (status: DatabaseStatus, detail?: string) => void;
  setDiagnostics: (diagnostics: string[]) => void;
  setSearchCapability: (
    fts5Available: boolean,
    activeSearchBackend: "fts5" | "like",
    legacyFtsTable?: boolean,
  ) => void;
  markAttempt: () => void;
}

export const useDatabaseState = create<DatabaseState>((set) => ({
  status: "INITIALIZING",
  detail: "Preparing local data services…",
  diagnostics: [],
  fts5Available: false,
  activeSearchBackend: "like",
  legacyFtsTable: false,
  attempt: 0,
  setStatus: (status, detail) =>
    set((state) => ({ status, detail: detail ?? state.detail })),
  setDiagnostics: (diagnostics) => set({ diagnostics }),
  setSearchCapability: (fts5Available, activeSearchBackend, legacyFtsTable = false) =>
    set({ fts5Available, activeSearchBackend, legacyFtsTable }),
  markAttempt: () => set((state) => ({ attempt: state.attempt + 1 })),
}));
