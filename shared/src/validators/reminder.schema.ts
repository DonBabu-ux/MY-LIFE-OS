import { z } from "zod";

export const standaloneReminderSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  title: z.string().min(1).max(140),
  note: z.string().max(500).nullable().optional(),
  fireAt: z.string().min(1),
  repeatRule: z.enum(["none", "daily", "weekly", "monthly"]).default("none"),
  enabled: z.boolean().default(true),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const createReminderSchema = standaloneReminderSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export type ReminderInput = z.infer<typeof createReminderSchema>;
