import { truncates } from "bcryptjs";
import { z } from "zod";

const emailSchema = z.email().toLowerCase();

export const registerSchema = z.strictObject({
  email: emailSchema,
  // bcrypt ignores everything after 72 bytes. Login has no such limit, so that
  // users who registered before the limit can still log in.
  password: z
    .string()
    .min(8)
    .refine((password) => !truncates(password), {
      error: "Password must be at most 72 bytes",
    }),
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
