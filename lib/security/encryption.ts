import crypto from "crypto";

const ALGO = "aes-256-gcm";

function getEncryptionKey(): Buffer {
  const raw = process.env.PAYOUT_ENCRYPTION_KEY;
  if (raw && raw.trim().length >= 32) {
    return crypto.createHash("sha256").update(raw.trim()).digest();
  }
  if (process.env.NODE_ENV === "production" && process.env.MOCK_SERVICES === "false") {
    throw new Error("PAYOUT_ENCRYPTION_KEY is required in production.");
  }
  return crypto.createHash("sha256").update("gradedge-dev-payout-encryption-key").digest();
}

export function encryptField(plainText: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptField(cipherText: string): string {
  const parts = cipherText.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted field format.");
  }
  const key = getEncryptionKey();
  const iv = Buffer.from(parts[0], "base64");
  const tag = Buffer.from(parts[1], "base64");
  const data = Buffer.from(parts[2], "base64");
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function maskAccountNumber(accountNumberOrLast4: string): string {
  const clean = accountNumberOrLast4.replace(/\s+/g, "");
  const last4 = clean.slice(-4);
  return `******${last4}`;
}

