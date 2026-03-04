import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getUserById, verifyPassword, hashPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { parseBody, changePasswordSchema, apiError } from "@/lib/validation";
import { auditLog } from "@/lib/audit";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const parsed = parseBody(changePasswordSchema, body);
  const user = await getUserById(session.user.id);
  if (!user?.passwordHash) return apiError("Password sign-in not set", 400);
  const valid = await verifyPassword(parsed.currentPassword, user.passwordHash);
  if (!valid) return apiError("Current password is incorrect", 401);
  const hashed = await hashPassword(parsed.newPassword);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  await db.collection(COLLECTIONS.users).updateOne(
    { _id: new ObjectId(session.user.id) },
    { $set: { passwordHash: hashed, updatedAt: new Date() } }
  );
  await auditLog(session.user.id, "password_change");
  return NextResponse.json({ ok: true });
}
