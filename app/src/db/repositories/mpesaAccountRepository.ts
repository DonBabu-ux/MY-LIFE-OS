import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { MpesaAccountRow } from "../types";

export interface MpesaAccountUpsert {
  id?: string;
  phoneNumber: string;
  registered?: boolean;
  consentGiven?: boolean;
  lastSmsAt?: string | null;
  balanceMinor: number;
  currency?: string;
  note?: string | null;
}

export const mpesaAccountRepository = {
  all(): MpesaAccountRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM mpesa_accounts WHERE deleted_at IS NULL ORDER BY created_at DESC`,
    );
    return (result.rows ?? []) as unknown as MpesaAccountRow[];
  },

  findByPhone(phoneNumber: string): MpesaAccountRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM mpesa_accounts WHERE deleted_at IS NULL AND phone_number = ? LIMIT 1`,
      [phoneNumber],
    );
    if (result.rows && result.rows.length > 0) {
      return result.rows[0] as unknown as MpesaAccountRow;
    }
    return null;
  },

  upsert(input: MpesaAccountUpsert): MpesaAccountRow {
    const id = input.id ?? uuidv4();
    const now = new Date().toISOString();
    const consent = input.consentGiven !== undefined ? input.consentGiven : false;
    const registered = input.registered !== undefined ? input.registered : false;

    const existing = input.id ? this.all().find((row) => row.id === input.id) : null;

    const lastSmsAtVal = input.lastSmsAt ?? null;
    if (existing) {
      getDb().executeSync(
        `UPDATE mpesa_accounts SET phone_number=?, registered=?, consent_given=?, last_sms_at=?,
           balance_minor=?, currency=?, note=?, updated_at=? WHERE id=?`,
        [input.phoneNumber, registered, consent, lastSmsAtVal, input.balanceMinor,
        input.currency ?? "KES", input.note ?? null, now, id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO mpesa_accounts
           (id, phone_number, registered, consent_given, last_sms_at, balance_minor, currency, note, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [id, input.phoneNumber, registered, consent, lastSmsAtVal, input.balanceMinor,
        input.currency ?? "KES", input.note ?? null, now, now],
      );
    }

    return this.findByPhone(input.phoneNumber) as MpesaAccountRow;
  },

  remove(id: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(
      `UPDATE mpesa_accounts SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [now, now, id],
    );
  },

  /** Get the primary M-PESA account with balance, or null if none connected. */
  getPrimary(): MpesaAccountRow | null {
    return this.all().find((account) => account.consent_given === 1) ?? null;
  },
};