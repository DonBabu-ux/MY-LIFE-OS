import type { Receipt } from "@shared/entities";
import type { DuplicateCandidate } from "../mock";

const WINDOW_MS = 10 * 60 * 1000;

const normalizeMerchant = (merchant: string | null | undefined): string =>
  (merchant ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/**
 * Finds a real duplicate candidate from hydrated receipts. No sample records
 * are involved: a candidate requires the same merchant, amount and a close
 * recorded timestamp.
 */
export const detectDuplicateCandidate = (
  receipts: Receipt[],
): DuplicateCandidate | null => {
  for (let i = 0; i < receipts.length; i += 1) {
    const receiptA = receipts[i];
    const merchantA = normalizeMerchant(receiptA.merchant);
    if (!merchantA || receiptA.amount_minor == null || !receiptA.occurred_at) continue;

    for (let j = i + 1; j < receipts.length; j += 1) {
      const receiptB = receipts[j];
      const merchantB = normalizeMerchant(receiptB.merchant);
      if (
        !merchantB ||
        merchantA !== merchantB ||
        receiptB.amount_minor !== receiptA.amount_minor ||
        !receiptB.occurred_at
      ) {
        continue;
      }

      const diffMs = Math.abs(
        new Date(receiptB.occurred_at).getTime() -
          new Date(receiptA.occurred_at).getTime(),
      );
      if (!Number.isFinite(diffMs) || diffMs > WINDOW_MS) continue;

      const similarityScore = Math.max(0.7, 1 - diffMs / WINDOW_MS / 5);
      return {
        id: `dup-${receiptA.id}-${receiptB.id}`,
        receiptA,
        receiptB,
        similarityScore: Number(similarityScore.toFixed(2)),
        reason: `Matching merchant and amount recorded ${Math.round(diffMs / 60000)} minute(s) apart.`,
      };
    }
  }

  return null;
};
