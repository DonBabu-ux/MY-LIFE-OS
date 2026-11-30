import { getDb } from "../client";
import { uuidv4 } from "../../security/uuid";
import type { SubscriptionStateRow, PackageCatalogRow, LocalEntitlementRow, TrialHistoryRow } from "../types";

export const subscriptionRepository = {
  // Subscription state
  getSubscriptionState(userId: string): SubscriptionStateRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM subscription_state WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    return result.rows?.[0] as unknown as SubscriptionStateRow ?? null;
  },

  upsertSubscriptionState(input: {
    id?: string;
    userId: string;
    packageId: string;
    status: SubscriptionStateRow["status"];
    startedAt: string;
    expiresAt: string;
    trialEndsAt?: string | null;
    autoRenew?: boolean;
    paymentProvider?: string;
    providerTransactionId?: string | null;
    notes?: string | null;
  }): SubscriptionStateRow {
    const id = input.id ?? uuidv4();
    const now = new Date().toISOString();
    const existing = this.getSubscriptionState(input.userId);

    if (existing) {
      getDb().executeSync(
        `UPDATE subscription_state SET package_id=?, status=?, started_at=?, expires_at=?, trial_ends_at=?,
           auto_renew=?, payment_provider=?, provider_transaction_id=?, notes=?, updated_at=? WHERE id=?`,
        [input.packageId, input.status, input.startedAt, input.expiresAt, input.trialEndsAt ?? null,
        input.autoRenew !== false ? 1 : 0, input.paymentProvider ?? "none", input.providerTransactionId ?? null,
        input.notes ?? null, now, existing.id],
      );
    } else {
      getDb().executeSync(
        `INSERT INTO subscription_state
           (id, user_id, package_id, status, started_at, expires_at, trial_ends_at, auto_renew,
            payment_provider, provider_transaction_id, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [id, input.userId, input.packageId, input.status, input.startedAt, input.expiresAt,
        input.trialEndsAt ?? null, input.autoRenew !== false ? 1 : 0, input.paymentProvider ?? "none",
        input.providerTransactionId ?? null, input.notes ?? null, now, now],
      );
    }

    return this.getSubscriptionState(input.userId)!;
  },

  // Package catalog
  allPackages(): PackageCatalogRow[] {
    const result = getDb().executeSync(
      `SELECT * FROM package_catalog WHERE deleted_at IS NULL AND is_active = 1`,
    );
    return (result.rows ?? []) as unknown as PackageCatalogRow[];
  },

  findPackage(id: string): PackageCatalogRow | null {
    const result = getDb().executeSync(
      `SELECT * FROM package_catalog WHERE id = ? AND deleted_at IS NULL`,
      [id],
    );
    return result.rows?.[0] as unknown as PackageCatalogRow ?? null;
  },

  // Local entitlements
  hasEntitlement(userId: string, featureKey: string): boolean {
    const result = getDb().executeSync(
      `SELECT * FROM local_entitlements WHERE user_id = ? AND feature_key = ? AND deleted_at IS NULL AND granted = 1`,
      [userId, featureKey],
    );
    return (result.rows ?? []).length > 0;
  },

  grantEntitlement(input: {
    userId: string;
    featureKey: string;
    grantedAt?: string;
    expiresAt?: string | null;
    source?: LocalEntitlementRow["source"];
  }): void {
    const now = input.grantedAt ?? new Date().toISOString();
    const id = uuidv4();
    getDb().executeSync(
      `INSERT INTO local_entitlements
         (id, user_id, feature_key, granted, granted_at, expires_at, source, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, NULL)`,
      [id, input.userId, input.featureKey, now, input.expiresAt ?? null, input.source ?? "offline", now, now],
    );
  },

  revokeEntitlement(userId: string, featureKey: string): void {
    const now = new Date().toISOString();
    getDb().executeSync(
      `UPDATE local_entitlements SET granted = 0, updated_at = ? WHERE user_id = ? AND feature_key = ?`,
      [now, userId, featureKey],
    );
  },

  // Trial history
  recordTrial(input: {
    userId: string;
    packageId: string;
    startedAt: string;
    endedAt?: string | null;
    converted?: boolean;
  }): TrialHistoryRow {
    const id = uuidv4();
    const now = new Date().toISOString();
    getDb().executeSync(
      `INSERT INTO trial_history
         (id, user_id, package_id, started_at, ended_at, converted, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [id, input.userId, input.packageId, input.startedAt, input.endedAt ?? null,
      input.converted ? 1 : 0, now, now],
    );
    const result = getDb().executeSync(
      `SELECT * FROM trial_history WHERE id = ?`,
      [id],
    );
    return result.rows?.[0] as unknown as TrialHistoryRow;
  },
};