import { z } from "zod";

export const mpesaAccountSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  phone_number: z.string().min(1).max(20),
  registered: z.boolean().default(false),
  consent_given: z.boolean().default(false),
  last_sms_at: z.string().nullable().optional(),
  balance_minor: z.number().int().nonnegative(),
  currency: z.string().min(3).max(3).default("KES"),
  note: z.string().max(280).nullable().optional(),
});

export const createMpesaAccountSchema = mpesaAccountSchema.omit({
  id: true,
});

export type MpesaAccountInput = z.infer<typeof mpesaAccountSchema>;
export type CreateMpesaAccountInput = z.infer<typeof createMpesaAccountSchema>;