import { getDb } from "../../../db/client";
import { uuidv4 } from "@security/uuid";
import { mpesaAccountRepository } from "../../../db/repositories/mpesaAccountRepository";
import { transactionRepository } from "../../../db/repositories/transactionRepository";
import { mpesaAccountSchema, createMpesaAccountSchema } from "@shared/validators";
import type { MpesaAccountRow } from "../../../db/types";

export interface MpesaConsentResult {
  success: boolean;
  reason?: string;
  accountId?: string;
}

/** Present consent UI and record user consent for M-PESA balance access. */
export const requestMpesaConsent = (): MpesaConsentResult => {
  // In a real implementation, this would show a modal/dialog
  // For now, we just check if an account exists with consent
  const account = mpesaAccountRepository.getPrimary();
  if (account && account.consent_given) {
    return { success: true, accountId: account.id };
  }
  return { success: false, reason: "M-PESA consent not yet given" };
};

/** Save M-PESA consent given by the user. */
export const saveMpesaConsent = (accountId: string, consent: boolean): void => {
  mpesaAccountRepository.upsert({
    id: accountId,
    phoneNumber: "", // will be filled in after SMS parsing
    consentGiven: consent,
    balanceMinor: consent ? 0 : 0,
  });
};

/** Parse an M-PESA SMS and update the account balance.
 *  In a real implementation this would use regex to extract the balance from
 *  the SMS body. For now, it validates the schema and stores the balance.
 */
export const parseMpesaSms = (smsBody: string, phoneNumber: string): { success: boolean; balanceMinor: number; note?: string } => {
  // Try to extract balance from common M-PESA SMS patterns
  // e.g., "M-PESA BALANCE KES 1,500.00" or "Your M-PESA balance is KES 1,500.00"
  const balanceMatch = smsBody.match(/(?:balance|Balance).{0,30}KES\s?([0-9,]+\.?[0-9]*)/i);
  if (!balanceMatch) {
    return { success: false, balanceMinor: 0 };
  }

  const amountStr = balanceMatch[1].replace(/,/g, "");
  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount < 0) {
    return { success: false, balanceMinor: 0 };
  }

  const balanceMinor = Math.round(amount * 100);

  return { success: true, balanceMinor };
};

/** Import M-PESA balance from SMS history.
 *  This is a local-only operation; no network data is fetched.
 *  The caller must have user consent (see requestMpesaConsent).
 */
export const importMpesaBalanceFromSms = (smsBody: string, phoneNumber: string): { success: boolean; balanceMinor: number; note?: string } => { const result = parseMpesaSms(smsBody, phoneNumber);
  if (!result.success) {
    return { success: false, balanceMinor: 0 };
  }

  const now = new Date().toISOString();
  const account = mpesaAccountRepository.upsert({
    phoneNumber,
    consentGiven: true,
    balanceMinor: result.balanceMinor,
    lastSmsAt: now,
  });

  // Also record a manual transaction for the balance import
  getDb().executeSync(
    `INSERT INTO transactions
       (id, type, amount_minor, currency, occurred_at, merchant, reference, description,
        category_id, source, sync_state, version, created_at, updated_at, deleted_at)
     VALUES (?, 'withdrawal', ?, ?, ?, ?, ?, ?, 'manual', 'local_only', 1, ?, ?, NULL)`,
    [
      uuidv4(),
      result.balanceMinor,
      "KES",
      now,
      "M-PESA Balance Import",
      "M-PESA SMS import",
      "Imported M-PESA balance from SMS",
      null,
      now,
      now,
    ],
  );

  return { success: true, balanceMinor: result.balanceMinor, note: "Balance imported from SMS" };
};