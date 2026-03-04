import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { decryptThreeLayer, b64ToBuffer } from "@/lib/encryption";
import { parseEnvString } from "@/lib/env-file";
import { buildEnvString } from "@/lib/env-file";

function fromStored(p: { ciphertext: string; iv: string; authTag: string; wrappedDek: string; kekIv: string; kekAuthTag: string; userWrappedDek: string; userIv: string; userAuthTag: string }) {
  return {
    ciphertext: b64ToBuffer(p.ciphertext),
    iv: b64ToBuffer(p.iv),
    authTag: b64ToBuffer(p.authTag),
    wrappedDek: b64ToBuffer(p.wrappedDek),
    kekIv: b64ToBuffer(p.kekIv),
    kekAuthTag: b64ToBuffer(p.kekAuthTag),
    userWrappedDek: b64ToBuffer(p.userWrappedDek),
    userIv: b64ToBuffer(p.userIv),
    userAuthTag: b64ToBuffer(p.userAuthTag),
  };
}

/** Returns resolved .env content (vault refs resolved) for preview. Read-only. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const doc = await db.collection(COLLECTIONS.repositories).findOne({
    _id: new ObjectId(id),
    userId: new ObjectId(session.user.id),
  });
  if (!doc) return apiError("Not found", 404);
  const d = doc as { envFileEncrypted?: { ciphertext: string; iv: string; authTag: string; wrappedDek: string; kekIv: string; kekAuthTag: string; userWrappedDek: string; userIv: string; userAuthTag: string }; envVars?: Array<{ key: string; value: string; fromVaultId?: string }> };
  if (!d.envFileEncrypted) {
    return NextResponse.json({ content: "" });
  }
  const plain = decryptThreeLayer(fromStored(d.envFileEncrypted), session.user.id);
  const entries = parseEnvString(plain);
  const resolved: Array<{ key: string; value: string }> = [];
  for (const e of entries) {
    resolved.push({ key: e.key, value: e.value });
  }
  const content = buildEnvString(resolved);
  return NextResponse.json({ content });
}
