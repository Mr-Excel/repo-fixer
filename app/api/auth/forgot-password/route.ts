import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { parseBody, forgotPasswordSchema, apiError } from "@/lib/validation";
import { randomBytes } from "node:crypto";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email } = parseBody(forgotPasswordSchema, body);
    const db = await getDb();
    const user = await db.collection(COLLECTIONS.users).findOne({
      email: email.toLowerCase(),
    });
    if (!user) {
      return NextResponse.json({
        ok: true,
        message: "If that email exists, we sent a reset link.",
      });
    }
    const token = randomBytes(32).toString("hex");
    await db.collection("password_reset_tokens").updateOne(
      { userId: user._id },
      {
        $set: {
          token,
          expiresAt: new Date(Date.now() + RESET_TTL_MS),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
    if (process.env.NODE_ENV === "development") {
      console.log("[Reset link]", `${process.env.NEXTAUTH_URL}/auth/reset?token=${token}`);
    }
    return NextResponse.json({
      ok: true,
      message: "If that email exists, we sent a reset link.",
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed";
    return apiError(message, 400);
  }
}
