import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

export const ENCRYPTION_KEY_VERSION = 1;

export interface EncryptedConnection {
  ciphertext: string;
  iv: string;
  authTag: string;
}

function getEncryptionKey(): Buffer {
  const encodedKey = process.env.ANALYTICSAI_ENCRYPTION_KEY;

  if (!encodedKey) {
    throw new Error(
      "Missing ANALYTICSAI_ENCRYPTION_KEY environment variable."
    );
  }

  const key = Buffer.from(encodedKey, "base64");

  if (key.length !== 32) {
    throw new Error(
      "Invalid encryption key. A 32-byte Base64 key is required."
    );
  }

  return key;
}

export function encryptConnectionString(
  connectionString: string
): EncryptedConnection {
  if (!connectionString.trim()) {
    throw new Error("Connection string cannot be empty.");
  }

  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(connectionString, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptConnectionString(
  encrypted: EncryptedConnection
): string {
  const key = getEncryptionKey();

  const iv = Buffer.from(encrypted.iv, "base64");
  const ciphertext = Buffer.from(
    encrypted.ciphertext,
    "base64"
  );
  const authTag = Buffer.from(
    encrypted.authTag,
    "base64"
  );

  if (
    iv.length !== IV_LENGTH ||
    authTag.length !== AUTH_TAG_LENGTH
  ) {
    throw new Error("Invalid encrypted connection data.");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}