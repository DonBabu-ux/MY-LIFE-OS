import { z } from "zod";

export const eventSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  title: z.string().min(1).max(140),
  description: z.string().max(1000).nullable().optional(),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
  allDay: z.boolean().default(false),
  location: z.string().max(140).nullable().optional(),
  reminderMinutes: z.number().int().nonnegative().default(0),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const createEventSchema = eventSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export type EventInput = z.infer<typeof createEventSchema>;
