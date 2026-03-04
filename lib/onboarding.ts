import { getDb } from "./db";
import { COLLECTIONS } from "./db";
import type { ObjectId } from "mongodb";

export interface OnboardingRecord {
  userId: ObjectId;
  companyName: string;
  industry: string;
  developerHeadcount: string;
  userDesignation: string;
  completedAt: Date;
  updatedAt: Date;
}

export async function getOnboarding(userId: string): Promise<OnboardingRecord | null> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  return db
    .collection<OnboardingRecord>(COLLECTIONS.onboarding)
    .findOne({ userId: new ObjectId(userId) });
}

export async function isOnboardingComplete(userId: string): Promise<boolean> {
  const record = await getOnboarding(userId);
  return !!record?.completedAt;
}

export async function saveOnboardingStep(
  userId: string,
  step: Partial<Omit<OnboardingRecord, "userId" | "completedAt" | "updatedAt">>
): Promise<void> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const oid = new ObjectId(userId);
  await db.collection(COLLECTIONS.onboarding).updateOne(
    { userId: oid },
    {
      $set: {
        ...step,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );
}

export async function completeOnboarding(
  userId: string,
  data: Omit<OnboardingRecord, "userId" | "completedAt" | "updatedAt">
): Promise<void> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  await db.collection(COLLECTIONS.onboarding).updateOne(
    { userId: new ObjectId(userId) },
    {
      $set: {
        ...data,
        completedAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );
}
