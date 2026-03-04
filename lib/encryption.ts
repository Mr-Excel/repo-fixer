import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
  createHash,
  type BinaryLike,
} from "node:crypto";

const ALG = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;
const KEY_LEN = 32;
const SALT_LEN = 32;
const HKDF_INFO = "repofixer-v1";

function hkdf(key: Buffer, salt: BinaryLike, info: string, length: number): Buffer {
  const prk = createHash("sha256").update(Buffer.concat([salt, key])).digest();
  let prev = Buffer.alloc(0);
  const blocks: Buffer[] = [];
  for (let i = 1; blocks.join("").length < length; i++) {
    prev = createHash("sha256").update(Buffer.concat([prev, Buffer.from(info), Buffer.from([i])])).digest();
    blocks.push(prev);
  }
  return Buffer.concat(blocks).subarray(0, length);
}

/** Layer A: Encrypt plaintext with a random DEK (data encryption key). */
export function encryptWithDek(plaintext: string): {
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  dek: Buffer;
} {
  const dek = randomBytes(KEY_LEN);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALG, dek, iv, { authTagLength: TAG_LEN });
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return { ciphertext: encrypted, iv, authTag, dek };
}

/** Layer A: Decrypt with DEK. */
export function decryptWithDek(
  ciphertext: Buffer,
  iv: Buffer,
  authTag: Buffer,
  dek: Buffer
): string {
  const decipher = createDecipheriv(ALG, dek, iv, { authTagLength: TAG_LEN });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

/** Layer B: Wrap DEK with KEK derived from ENCRYPTION_MASTER_KEY_1. */
export function wrapDekWithKek(dek: Buffer): {
  wrappedDek: Buffer;
  iv: Buffer;
  authTag: Buffer;
  keyVersion: number;
} {
  const master1 = process.env.ENCRYPTION_MASTER_KEY_1;
  if (!master1) throw new Error("ENCRYPTION_MASTER_KEY_1 is not set");
  const salt = randomBytes(SALT_LEN);
  const kek = hkdf(Buffer.from(master1, "utf8"), salt, HKDF_INFO + "-kek1", KEY_LEN);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALG, kek, iv, { authTagLength: TAG_LEN });
  const wrapped = Buffer.concat([cipher.update(dek), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    wrappedDek: Buffer.concat([salt, wrapped]),
    iv,
    authTag,
    keyVersion: 1,
  };
}

/** Layer B: Unwrap DEK with KEK from master key 1. */
export function unwrapDekWithKek(
  wrappedDek: Buffer,
  iv: Buffer,
  authTag: Buffer
): Buffer {
  const master1 = process.env.ENCRYPTION_MASTER_KEY_1;
  if (!master1) throw new Error("ENCRYPTION_MASTER_KEY_1 is not set");
  const salt = wrappedDek.subarray(0, SALT_LEN);
  const encrypted = wrappedDek.subarray(SALT_LEN);
  const kek = hkdf(Buffer.from(master1, "utf8"), salt, HKDF_INFO + "-kek1", KEY_LEN);
  const decipher = createDecipheriv(ALG, kek, iv, { authTagLength: TAG_LEN });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

/** Layer C: User-bound wrap — derive per-user KEK from master 2 + 3 and userId. */
export function wrapDekForUser(dek: Buffer, userId: string): {
  userWrappedDek: Buffer;
  userIv: Buffer;
  userAuthTag: Buffer;
  keyVersion: number;
} {
  const master2 = process.env.ENCRYPTION_MASTER_KEY_2;
  const master3 = process.env.ENCRYPTION_MASTER_KEY_3;
  if (!master2 || !master3) throw new Error("ENCRYPTION_MASTER_KEY_2/3 are not set");
  const userSalt = createHash("sha256").update(userId + master3).digest();
  const userKek = hkdf(Buffer.from(master2, "utf8"), userSalt, HKDF_INFO + "-user", KEY_LEN);
  const userIv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALG, userKek, userIv, { authTagLength: TAG_LEN });
  const wrapped = Buffer.concat([cipher.update(dek), cipher.final()]);
  const userAuthTag = cipher.getAuthTag();
  return {
    userWrappedDek: wrapped,
    userIv,
    userAuthTag,
    keyVersion: 1,
  };
}

/** Layer C: Unwrap user-bound DEK. */
export function unwrapDekForUser(
  userWrappedDek: Buffer,
  userIv: Buffer,
  userAuthTag: Buffer,
  userId: string
): Buffer {
  const master2 = process.env.ENCRYPTION_MASTER_KEY_2;
  const master3 = process.env.ENCRYPTION_MASTER_KEY_3;
  if (!master2 || !master3) throw new Error("ENCRYPTION_MASTER_KEY_2/3 are not set");
  const userSalt = createHash("sha256").update(userId + master3).digest();
  const userKek = hkdf(Buffer.from(master2, "utf8"), userSalt, HKDF_INFO + "-user", KEY_LEN);
  const decipher = createDecipheriv(ALG, userKek, userIv, { authTagLength: TAG_LEN });
  decipher.setAuthTag(userAuthTag);
  return Buffer.concat([decipher.update(userWrappedDek), decipher.final()]);
}

/** Full 3-layer encrypt: plaintext -> DEK -> wrap with KEK -> wrap for user. Returns all stored blobs. */
export function encryptThreeLayer(plaintext: string, userId: string): {
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  wrappedDek: Buffer;
  kekIv: Buffer;
  kekAuthTag: Buffer;
  userWrappedDek: Buffer;
  userIv: Buffer;
  userAuthTag: Buffer;
  keyVersion: number;
} {
  const { ciphertext, iv, authTag, dek } = encryptWithDek(plaintext);
  const { wrappedDek, iv: kekIv, authTag: kekAuthTag } = wrapDekWithKek(dek);
  const { userWrappedDek, userIv, userAuthTag } = wrapDekForUser(dek, userId);
  return {
    ciphertext,
    iv,
    authTag,
    wrappedDek,
    kekIv,
    kekAuthTag,
    userWrappedDek,
    userIv,
    userAuthTag,
    keyVersion: 1,
  };
}

/** Full 3-layer decrypt: user unwrap -> KEK unwrap -> DEK decrypt. */
export function decryptThreeLayer(
  stored: {
    ciphertext: Buffer;
    iv: Buffer;
    authTag: Buffer;
    wrappedDek: Buffer;
    kekIv: Buffer;
    kekAuthTag: Buffer;
    userWrappedDek: Buffer;
    userIv: Buffer;
    userAuthTag: Buffer;
  },
  userId: string
): string {
  const dek = unwrapDekForUser(stored.userWrappedDek, stored.userIv, stored.userAuthTag, userId);
  const unwrappedDek = unwrapDekWithKek(stored.wrappedDek, stored.kekIv, stored.kekAuthTag);
  if (!unwrappedDek.equals(dek)) throw new Error("Key mismatch");
  return decryptWithDek(stored.ciphertext, stored.iv, stored.authTag, dek);
}

/** Buffer to base64 for MongoDB storage. */
export function bufferToB64(b: Buffer): string {
  return b.toString("base64");
}

/** Base64 to Buffer. */
export function b64ToBuffer(s: string): Buffer {
  return Buffer.from(s, "base64");
}
