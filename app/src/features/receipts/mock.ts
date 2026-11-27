import type { Receipt } from "@shared/entities";

export type DuplicateCandidate = {
  id: string;
  receiptA: Receipt;
  receiptB: Receipt;
  similarityScore: number;
  reason: string;
};

// Kept for backwards-compatible imports only. Real records come from SQLite.
export const initialMockReceipts: Receipt[] = [];
export const initialMockDuplicate: DuplicateCandidate | null = null;
