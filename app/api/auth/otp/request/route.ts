import { NextResponse } from "next/server";
import { createOtp } from "@/lib/auth";
import { parseBody, requestOtpSchema, apiError } from "@/lib/validation";

const RATE_LIMIT = new Map<string, number>();
const RATE_WINDOW_MS = 60 * 1000;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email } = parseBody(requestOtpSchema, body);
    const key = email.toLowerCase();
    const now = Date.now();
    const last = RATE_LIMIT.get(key);
    if (last != null && now - last < RATE_WINDOW_MS) {
      return apiError("Please wait 60 seconds before requesting another code.", 429);
    }
    RATE_LIMIT.set(key, now);
    const { code, expiresAt } = await createOtp(key);
    // In production, send email. For dev, log to server.
    if (process.env.NODE_ENV === "development") {
      console.log("[OTP]", key, "code:", code, "expires:", expiresAt);
    } else {
      // TODO: send email via Resend/SendGrid etc.
      await sendOtpEmail(key, code);
    }
    return NextResponse.json({
      ok: true,
      message: "We sent a code to your email.",
      expiresAt: expiresAt.toISOString(),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed";
    return apiError(message, 400);
  }
}

async function sendOtpEmail(email: string, code: string): Promise<void> {
  // Placeholder: integrate with your email provider
  console.log("Send OTP to", email, "code:", code);
}
