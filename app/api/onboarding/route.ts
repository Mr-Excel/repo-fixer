import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { completeOnboarding, saveOnboardingStep, getOnboarding } from "@/lib/onboarding";
import { parseBody, onboardingSchema, apiError } from "@/lib/validation";

export const GET = auth(async (req) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  const record = await getOnboarding(req.auth.user.id);
  return NextResponse.json(record ?? null);
});

export const POST = auth(async (req) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  try {
    const body = await req.json();
    const data = parseBody(onboardingSchema, body);
    await completeOnboarding(req.auth.user.id, data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid data";
    return apiError(message, 400);
  }
});

export const PATCH = auth(async (req) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  try {
    const body = await req.json();
    const data = parseBody(onboardingSchema.partial(), body);
    await saveOnboardingStep(req.auth.user.id, data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid data";
    return apiError(message, 400);
  }
});
