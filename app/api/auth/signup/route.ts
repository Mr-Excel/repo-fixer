import { NextResponse } from "next/server";
import { createUserWithPassword } from "@/lib/next-auth";
import { parseBody, signupSchema, apiError } from "@/lib/validation";
import { getUserByEmail } from "@/lib/auth";
import { auditLog } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = parseBody(signupSchema, body);
    const existing = await getUserByEmail(email.toLowerCase());
    if (existing) {
      return apiError("An account with this email already exists.", 409);
    }
    const userId = await createUserWithPassword(email, password);
    await auditLog(userId, "signup");
    return NextResponse.json({ ok: true, message: "Check your email to verify your account." });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Signup failed";
    return apiError(message, 400);
  }
}
