import { z } from "zod";

export const emailSchema = z.string().email("Invalid email address");
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const otpSchema = z.object({
  email: emailSchema,
  code: z.string().length(6, "Code must be 6 digits").regex(/^\d+$/),
});

export const requestOtpSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: "New passwords do not match",
    path: ["confirmNewPassword"],
  });

export const onboardingSchema = z.object({
  companyName: z.string().min(1, "Company name is required").max(200),
  industry: z.string().min(1, "Industry is required").max(100),
  developerHeadcount: z.string().min(1, "Team size is required").max(50),
  userDesignation: z.string().min(1, "Your role is required").max(100),
});

export const ticketSchema = z.object({
  title: z.string().min(1, "Title is required").max(300),
  type: z.enum(["bug", "feature", "task"]),
  description: z.string().max(10000),
  acceptanceCriteria: z.string().max(5000).optional(),
  stepsToReproduce: z.string().max(5000).optional(),
  impactedComponents: z.string().max(2000).optional(),
  attachmentUrls: z.array(z.string().url()).optional(),
});

export const vaultSecretSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(50),
  value: z.string().min(1),
});

export const envVarSchema = z.object({
  key: z.string().min(1).max(500),
  value: z.string(),
  fromVaultId: z.string().optional(),
});

export const apiError = (message: string, status: number = 400) =>
  Response.json({ error: message }, { status });

export function parseBody<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const msg = result.error.errors.map((e) => e.message).join("; ");
    throw new Error(msg);
  }
  return result.data;
}
