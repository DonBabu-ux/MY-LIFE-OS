import { z } from "zod";

export const investmentTypeSchema = z.enum(["stocks", "crypto", "funds", "bonds", "other"]);

export const createInvestmentSchema = z.object({
  name: z.string().min(1).max(100),
  type: investmentTypeSchema,
  investedMinor: z.number().int().nonnegative(),
  currentValueMinor: z.number().int().nonnegative().optional(),
  notes: z.string().max(280).nullable().optional(),
  currency: z.string().min(3).max(3).default("KES"),
});

export const investmentEventSchema = z.object({
  investmentId: z.string().min(1),
  kind: z.enum(["contribution", "withdrawal", "valuation"]),
  amountMinor: z.number().int().nonnegative(),
  note: z.string().max(280).nullable().optional(),
});

export type CreateInvestmentInput = z.infer<typeof createInvestmentSchema>;
export type InvestmentEventInput = z.infer<typeof investmentEventSchema>;
