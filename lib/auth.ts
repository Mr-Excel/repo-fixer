import argon2 from "argon2";
import { createHash } from "node:crypto";
import { getDb } from "./db";
import { COLLECTIONS } from "./db";
import type { ObjectId } from "mongodb";

const PEPPER = process.env.AUTH_PEPPER ?? "";
const OTP_TTL_MS = 10 * 60 * 1000; // 10 min
const OTP_ATTEMPT_LIMIT = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 1 per 60s

export interface User {
  _id: ObjectId;
  email: string;
  emailVerified: Date | null;
  passwordHash: string | null;
  name: string | null;
  image: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export async function hashPassword(password: string): Promise<string> {
  const peppered = password + PEPPER;
  return argon2.hash(peppered, {
    memoryCost: 19456,
    timeCost: 2,
    type: argon2.argon2id,
  });
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  const peppered = password + PEPPER;
  return argon2.verify(passwordHash, peppered);
}

export function hashOtp(code: string): string {
  return createHash("sha256").update(code + PEPPER).digest("hex");
}

export async function createOtp(email: string): Promise<{ code: string; expiresAt: Date }> {
  const db = await getDb();
  const col = db.collection(COLLECTIONS.otps);
  const last = await col.findOne(
    { email },
    { sort: { createdAt: -1 }, projection: { createdAt: 1 } }
  );
  if (last && Date.now() - (last.createdAt as Date).getTime() < OTP_RESEND_COOLDOWN_MS) {
    throw new Error("Please wait 60 seconds before requesting another code.");
  }
  const code = Math.random().toString().slice(2, 8);
  const hashed = hashOtp(code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);
  await col.insertOne({
    email,
    hash: hashed,
    expiresAt,
    attempts: 0,
    createdAt: new Date(),
  });
  return { code, expiresAt };
}

export async function verifyOtp(email: string, code: string): Promise<User | null> {
  const db = await getDb();
  const col = db.collection(COLLECTIONS.otps);
  const doc = await col.findOne({
    email,
    expiresAt: { $gt: new Date() },
  });
  if (!doc) return null;
  const attempts = (doc.attempts as number) ?? 0;
  if (attempts >= OTP_ATTEMPT_LIMIT) {
    await col.deleteOne({ _id: doc._id });
    return null;
  }
  const hashed = hashOtp(code);
  if (hashed !== doc.hash) {
    await col.updateOne({ _id: doc._id }, { $inc: { attempts: 1 } });
    return null;
  }
  await col.deleteOne({ _id: doc._id });
  const users = db.collection<User>(COLLECTIONS.users);
  let user = await users.findOne({ email });
  if (!user) {
    const { insertedId } = await users.insertOne({
      email,
      emailVerified: new Date(),
      passwordHash: null,
      name: null,
      image: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as User);
    user = (await users.findOne({ _id: insertedId })) as User;
  }
  return user;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const db = await getDb();
  return db.collection<User>(COLLECTIONS.users).findOne({ email });
}

export async function getUserById(id: string): Promise<User | null> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  return db.collection<User>(COLLECTIONS.users).findOne({ _id: new ObjectId(id) });
}
