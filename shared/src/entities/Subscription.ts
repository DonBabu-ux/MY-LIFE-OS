import { BaseEntity } from "./Common";

export type SubscriptionStatus = "trial" | "active" | "expired" | "cancelled" | "paused";

export interface SubscriptionState extends BaseEntity {
  user_id: string;
  package_id: string;
  status: SubscriptionStatus;
  started_at: string;
  expires_at: string;
  trial_ends_at?: string | null;
  cancelled_at?: string | null;
  resumed_at?: string | null;
  auto_renew: boolean;
  payment_provider: string;
  provider_transaction_id?: string | null;
  notes?: string | null;
}

export interface PackageCatalog extends BaseEntity {
  name: string;
  tier: string;
  price_minor: number;
  currency: string;
  billing_period: "monthly" | "yearly" | "lifetime";
  features: string;
  is_active: boolean;
}

export interface LocalEntitlement extends BaseEntity {
  user_id: string;
  feature_key: string;
  granted: boolean;
  granted_at: string;
  expires_at?: string | null;
  source: "subscription" | "trial" | "manual" | "offline";
}

export interface TrialHistory extends BaseEntity {
  user_id: string;
  package_id: string;
  started_at: string;
  ended_at?: string | null;
  converted: boolean;
}