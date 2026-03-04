import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { z } from "zod";
import { decryptThreeLayer, b64ToBuffer } from "@/lib/encryption";
import { parseEnvString } from "@/lib/env-file";
import { buildEnvString } from "@/lib/env-file";
import { getVaultSecretValue } from "@/lib/vault";
import { encryptThreeLayer, bufferToB64 } from "@/lib/encryption";

const envVarSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  fromVaultId: z.string().optional(),
});

const updateSchema = z.object({
  envVars: z.array(envVarSchema),
});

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
  const d = doc as {
    _id: unknown;
    provider: string;
    metadata: { fullName?: string; name?: string; htmlUrl?: string; defaultBranch?: string; updatedAt?: Date };
    envFileEncrypted?: { ciphertext: string; iv: string; authTag: string; wrappedDek: string; kekIv: string; kekAuthTag: string; userWrappedDek: string; userIv: string; userAuthTag: string };
    updatedAt: Date;
  };
  let envVars: Array<{ key: string; value: string; fromVaultId?: string }> = [];
  if (d.envFileEncrypted) {
    try {
      const plain = decryptThreeLayer(fromStored(d.envFileEncrypted), session.user.id);
      const entries = parseEnvString(plain);
      envVars = entries.map((e) => ({ key: e.key, value: e.value }));
    } catch {
      envVars = [];
    }
  }
  return NextResponse.json({
    id: (d._id as { toString(): string }).toString(),
    provider: d.provider,
    metadata: d.metadata,
    envVars,
    updatedAt: d.updatedAt,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid body", 400);

  const entries: Array<{ key: string; value: string }> = [];
  for (const row of parsed.data.envVars) {
    let value = row.value;
    if (row.fromVaultId) {
      const resolved = await getVaultSecretValue(row.fromVaultId, session.user.id);
      value = resolved ?? row.value;
    }
    entries.push({ key: row.key, value });
  }
  const envContent = buildEnvString(entries);
  const encrypted = encryptThreeLayer(envContent, session.user.id);
  const envFileEncrypted = {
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

  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const result = await db.collection(COLLECTIONS.repositories).updateOne(
    { _id: new ObjectId(id), userId: new ObjectId(session.user.id) },
    {
      $set: {
        envFileEncrypted,
        envKeyVersion: encrypted.keyVersion,
        "metadata.updatedAt": new Date(),
        updatedAt: new Date(),
      },
    }
  );
  if (result.matchedCount === 0) return apiError("Not found", 404);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const result = await db.collection(COLLECTIONS.repositories).deleteOne({
    _id: new ObjectId(id),
    userId: new ObjectId(session.user.id),
  });
  if (result.deletedCount === 0) return apiError("Not found", 404);
  return NextResponse.json({ ok: true });
}
