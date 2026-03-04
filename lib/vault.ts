import { getDb } from "./db";
import { COLLECTIONS } from "./db";
import { decryptThreeLayer, b64ToBuffer } from "./encryption";
import type { ObjectId } from "mongodb";

export interface VaultSecretDoc {
  _id: ObjectId;
  userId: ObjectId;
  name: string;
  category: string;
  encryptedValue: {
    ciphertext: string;
    iv: string;
    authTag: string;
    wrappedDek: string;
    kekIv: string;
    kekAuthTag: string;
    userWrappedDek: string;
    userIv: string;
    userAuthTag: string;
  };
  keyVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

function fromStored(p: VaultSecretDoc["encryptedValue"]) {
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

/** Get plaintext secret value by id. Caller must ensure userId matches. */
export async function getVaultSecretValue(
  secretId: string,
  userId: string
): Promise<string | null> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const doc = await db
    .collection<VaultSecretDoc>(COLLECTIONS.vaultSecrets)
    .findOne({ _id: new ObjectId(secretId), userId: new ObjectId(userId) });
  if (!doc) return null;
  const stored = fromStored(doc.encryptedValue);
  return decryptThreeLayer(stored, userId);
}
