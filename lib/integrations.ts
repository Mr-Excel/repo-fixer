import { getDb } from "./db";
import { COLLECTIONS } from "./db";
import {
  encryptThreeLayer,
  decryptThreeLayer,
  bufferToB64,
  b64ToBuffer,
} from "./encryption";
import type { ObjectId } from "mongodb";

export interface IntegrationDoc {
  _id: ObjectId;
  userId: ObjectId;
  provider: "github";
  accountId: string;
  accountDisplayName: string | null;
  encryptedToken: EncryptedPayload;
  keyVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
  wrappedDek: string;
  kekIv: string;
  kekAuthTag: string;
  userWrappedDek: string;
  userIv: string;
  userAuthTag: string;
}

function toStored(p: ReturnType<typeof encryptThreeLayer>): EncryptedPayload {
  return {
    ciphertext: bufferToB64(p.ciphertext),
    iv: bufferToB64(p.iv),
    authTag: bufferToB64(p.authTag),
    wrappedDek: bufferToB64(p.wrappedDek),
    kekIv: bufferToB64(p.kekIv),
    kekAuthTag: bufferToB64(p.kekAuthTag),
    userWrappedDek: bufferToB64(p.userWrappedDek),
    userIv: bufferToB64(p.userIv),
    userAuthTag: bufferToB64(p.userAuthTag),
  };
}

function fromStored(p: EncryptedPayload) {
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

export async function storeIntegrationToken(
  userId: string,
  provider: "github",
  accountId: string,
  accountDisplayName: string | null,
  token: string
): Promise<string> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const encrypted = encryptThreeLayer(token, userId);
  const { insertedId } = await db.collection<IntegrationDoc>(COLLECTIONS.integrations).insertOne({
    userId: new ObjectId(userId),
    provider,
    accountId,
    accountDisplayName,
    encryptedToken: toStored(encrypted),
    keyVersion: encrypted.keyVersion,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return insertedId.toString();
}

export async function getDecryptedToken(
  integrationId: string,
  userId: string
): Promise<string> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const doc = await db.collection<IntegrationDoc>(COLLECTIONS.integrations).findOne({
    _id: new ObjectId(integrationId),
    userId: new ObjectId(userId),
  });
  if (!doc) throw new Error("Integration not found");
  const stored = fromStored(doc.encryptedToken);
  return decryptThreeLayer(stored, userId);
}

export async function listIntegrationsByUser(userId: string): Promise<
  { id: string; provider: string; accountId: string; accountDisplayName: string | null }[]
> {
  const db = await getDb();
  const docs = await db
    .collection<IntegrationDoc>(COLLECTIONS.integrations)
    .find({ userId: new ObjectId(userId) })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map((d) => ({
    id: d._id.toString(),
    provider: d.provider,
    accountId: d.accountId,
    accountDisplayName: d.accountDisplayName,
  }));
}

export async function deleteIntegration(integrationId: string, userId: string): Promise<boolean> {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const result = await db.collection(COLLECTIONS.integrations).deleteOne({
    _id: new ObjectId(integrationId),
    userId: new ObjectId(userId),
  });
  return result.deletedCount === 1;
}
