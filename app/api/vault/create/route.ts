import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { encryptThreeLayer, bufferToB64 } from "@/lib/encryption";
import { parseBody, vaultSecretSchema } from "@/lib/validation";
import { auditLog } from "@/lib/audit";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const parsed = parseBody(vaultSecretSchema, body);

  const encrypted = encryptThreeLayer(parsed.value, session.user.id);
  const encryptedValue = {
    ciphertext: bufferToB64(encrypted.ciphertext),
    iv: bufferToB64(encrypted.iv),
    authTag: bufferToB64(encrypted.authTag),
    wrappedDek: bufferToB64(encrypted.wrappedDek),
    kekIv: bufferToB64(encrypted.kekIv),
    kekAuthTag: bufferToB64(encrypted.kekAuthTag),
    userWrappedDek: bufferToB64(encrypted.userWrappedDek),
    userIv: bufferToB64(encrypted.userIv),
    userAuthTag: bufferToB64(encrypted.userAuthTag),
  };

  const last4 = parsed.value.length >= 4 ? parsed.value.slice(-4) : "****";
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const { insertedId } = await db.collection(COLLECTIONS.vaultSecrets).insertOne({
    userId: new ObjectId(session.user.id),
    name: parsed.name,
    category: parsed.category,
    encryptedValue,
    keyVersion: encrypted.keyVersion,
    last4Chars: last4,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await auditLog(session.user.id, "vault_create", { name: parsed.name });
  return NextResponse.json({ id: insertedId.toString() });
}
