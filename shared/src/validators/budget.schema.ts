import { z } from "zod";

export const budgetSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  category_id: z.string().min(1).nullable(),
  period: z.literal("monthly"),
  amount_minor: z.number().int().nonnegative(),
  currency: z.string().min(3).max(3).default("KES"),
  note: z.string().max(280).nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const createBudgetSchema = budgetSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export type BudgetInput = z.infer<typeof createBudgetSchema>;
