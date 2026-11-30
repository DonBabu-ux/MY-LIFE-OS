import { z } from "zod";

export const subscriptionStatusSchema = z.enum(["trial", "active", "expired", "cancelled", "paused"]);

export const subscriptionStateSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  user_id: z.string().min(1),
  package_id: z.string().min(1),
  status: subscriptionStatusSchema,
  started_at: z.string().min(1),
  expires_at: z.string().min(1),
  trial_ends_at: z.string().nullable().optional(),
  cancelled_at: z.string().nullable().optional(),
  resumed_at: z.string().nullable().optional(),
  auto_renew: z.boolean().default(true),
  payment_provider: z.string().default("none"),
  provider_transaction_id: z.string().nullable().optional(),
  notes: z.string().max(280).nullable().optional(),
});

export const createSubscriptionStateSchema = subscriptionStateSchema.omit({
  id: true,
});

export const packageCatalogSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  name: z.string().min(1).max(100),
  tier: z.string().min(1).max(50),
  price_minor: z.number().int().nonnegative(),
  currency: z.string().min(3).max(3).default("KES"),
  billing_period: z.enum(["monthly", "yearly", "lifetime"]),
  features: z.string().max(2000),
  is_active: z.boolean().default(true),
});

export const createPackageCatalogSchema = packageCatalogSchema.omit({
  id: true,
});

export const localEntitlementSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  user_id: z.string().min(1),
  feature_key: z.string().min(1).max(100),
  granted: z.boolean().default(true),
  granted_at: z.string().min(1),
  expires_at: z.string().nullable().optional(),
  source: z.enum(["subscription", "trial", "manual", "offline"]).default("offline"),
});

export const createLocalEntitlementSchema = localEntitlementSchema.omit({
  id: true,
});

export const trialHistorySchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  user_id: z.string().min(1),
  package_id: z.string().min(1),
  started_at: z.string().min(1),
  ended_at: z.string().nullable().optional(),
  converted: z.boolean().default(false),
});

export const createTrialHistorySchema = trialHistorySchema.omit({
  id: true,
});

export type SubscriptionStateInput = z.infer<typeof subscriptionStateSchema>;
export type CreateSubscriptionStateInput = z.infer<typeof createSubscriptionStateSchema>;
export type PackageCatalogInput = z.infer<typeof packageCatalogSchema>;
export type CreatePackageCatalogInput = z.infer<typeof createPackageCatalogSchema>;
export type LocalEntitlementInput = z.infer<typeof localEntitlementSchema>;
export type CreateLocalEntitlementInput = z.infer<typeof createLocalEntitlementSchema>;
export type TrialHistoryInput = z.infer<typeof trialHistorySchema>;
export type CreateTrialHistoryInput = z.infer<typeof createTrialHistorySchema>;