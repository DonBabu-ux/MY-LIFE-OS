import { z } from "zod";

export const userSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  displayName: z.string().min(1).max(100),
  callerVisibility: z.boolean().default(false),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const createUserSchema = userSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export type UserInput = z.infer<typeof userSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;