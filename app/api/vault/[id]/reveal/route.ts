import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getVaultSecretValue } from "@/lib/vault";
import { verifyPassword, verifyOtp } from "@/lib/auth";
import { apiError } from "@/lib/validation";
import { auditLog } from "@/lib/audit";
import { z } from "zod";

const bodySchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("password"), password: z.string().min(1) }),
  z.object({ method: z.literal("otp"), email: z.string().email(), code: z.string().length(6) }),
]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Password or OTP required", 400);

  if (parsed.data.method === "password") {
    const { getUserByEmail } = await import("@/lib/auth");
    const user = await getUserByEmail(session.user.email ?? "");
    if (!user?.passwordHash) return apiError("Password sign-in not set for this account", 400);
    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) return apiError("Invalid password", 401);
  } else {
    const user = await verifyOtp(parsed.data.email, parsed.data.code);
    if (!user || user._id.toString() !== session.user.id) {
      return apiError("Invalid or expired code", 401);
    }
  }

  const value = await getVaultSecretValue(id, session.user.id);
  if (value === null) return apiError("Secret not found", 404);
  await auditLog(session.user.id, "vault_reveal", { secretId: id });
  return NextResponse.json({ value });
}
