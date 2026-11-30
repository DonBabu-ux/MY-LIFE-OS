import { z } from "zod";

export const createSavingsGoalSchema = z.object({
  title: z.string().min(1).max(100),
  targetMinor: z.number().int().nonnegative(),
  deadline: z.string().nullable().optional(),
  notes: z.string().max(280).nullable().optional(),
  currency: z.string().min(3).max(3).default("KES"),
});

export const savingsContributionSchema = z.object({
  goalId: z.string().min(1),
  amountMinor: z.number().int().positive(),
  note: z.string().max(280).nullable().optional(),
});

export type CreateSavingsGoalInput = z.infer<typeof createSavingsGoalSchema>;
export type SavingsContributionInput = z.infer<typeof savingsContributionSchema>;
