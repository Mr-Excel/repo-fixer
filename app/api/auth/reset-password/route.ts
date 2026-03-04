import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { parseBody, resetPasswordSchema, apiError } from "@/lib/validation";
import { auditLog } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token, password } = parseBody(resetPasswordSchema, body);
    const db = await getDb();
    const doc = await db.collection("password_reset_tokens").findOne({
      token,
      expiresAt: { $gt: new Date() },
    });
    if (!doc) {
      return apiError("Invalid or expired reset link.", 400);
    }
    const userId = (doc as unknown as { userId: import("mongodb").ObjectId }).userId;
    const userIdStr = userId?.toString() ?? "";
    const hashed = await hashPassword(password);
    await db.collection(COLLECTIONS.users).updateOne(
      { _id: userId },
      { $set: { passwordHash: hashed, updatedAt: new Date() } }
    );
    await db.collection("password_reset_tokens").deleteOne({ token });
    await auditLog(userIdStr, "password_reset");
    return NextResponse.json({ ok: true, message: "Password updated. You can sign in now." });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Reset failed";
    return apiError(message, 400);
  }
}
