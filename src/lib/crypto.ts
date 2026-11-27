import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const V2_PREFIX = "v2:";

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_SECRET environment variable is required for encryption",
    );
  }
  return secret;
}

function getLegacyEncryptionKey(): Buffer {
  // Derive a 32-byte key from AUTH_SECRET using SHA-256 (legacy format)
  return crypto.createHash("sha256").update(getSecret()).digest();
}

function deriveKey(salt: Buffer): Buffer {
  return Buffer.from(
    crypto.hkdfSync("sha256", getSecret(), salt, "mikhmon-aes-gcm", 32),
  );
}

/**
 * Encrypt a string using AES-256-GCM with a per-message HKDF-derived key
 */
export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveKey(salt);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  const combined = Buffer.concat([salt, iv, tag, encrypted]);
  return V2_PREFIX + combined.toString("base64");
}

/**
 * Decrypt a string encrypted with encrypt() (supports both v2 HKDF and legacy SHA-256 formats)
 */
export function decrypt(encryptedData: string): string {
  const isV2 = encryptedData.startsWith(V2_PREFIX);
  const payload = isV2
    ? encryptedData.slice(V2_PREFIX.length)
    : encryptedData;
  const combined = Buffer.from(payload, "base64");

  const salt = combined.subarray(0, SALT_LENGTH);
  const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const tag = combined.subarray(
    SALT_LENGTH + IV_LENGTH,
    SALT_LENGTH + IV_LENGTH + TAG_LENGTH,
  );
  const ciphertext = combined.subarray(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);

  const key = isV2 ? deriveKey(salt) : getLegacyEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

/**
 * Hash a password using PBKDF2
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512");
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

/**
 * Verify a password against a hash
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const [saltHex, hashHex] = storedHash.split(":");
  if (!saltHex || !hashHex) return false;

  const salt = Buffer.from(saltHex, "hex");
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512");
  return crypto.timingSafeEqual(
    Buffer.from(hash.toString("hex"), "hex"),
    Buffer.from(hashHex, "hex"),
  );
}

/**
 * Encrypt sensitive session data for cookie storage
 */
export function encryptSessionData(data: object): string {
  return encrypt(JSON.stringify(data));
}

/**
 * Decrypt session data from cookie
 */
export function decryptSessionData<T = unknown>(
  encryptedData: string,
): T | null {
  try {
    const decrypted = decrypt(encryptedData);
    return JSON.parse(decrypted) as T;
  } catch {
    return null;
  }
}
