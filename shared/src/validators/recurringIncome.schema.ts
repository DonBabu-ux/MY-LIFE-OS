import { z } from "zod";

export const recurringIncomeSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  source: z.string().min(1).max(100),
  amountMinor: z.number().int().positive(),
  currency: z.string().min(3).max(3).default("KES"),
  frequency: z.enum(["weekly", "monthly", "yearly"]),
  nextDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoryId: z.string().min(1).nullable().optional(),
  note: z.string().max(280).nullable().optional(),
  enabled: z.boolean().default(true),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const createRecurringIncomeSchema = recurringIncomeSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export type RecurringIncomeInput = z.infer<typeof createRecurringIncomeSchema>;
