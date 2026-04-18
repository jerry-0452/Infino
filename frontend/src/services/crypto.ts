/**
 * E2E Encryption Module
 * Uses Web Crypto API: RSA-OAEP for key exchange, AES-GCM for message encryption.
 * Private keys NEVER leave the client.
 */

// ─── CONSTANTS ──────────────────────────────────────────────────
const RSA_ALGORITHM = 'RSA-OAEP';
const RSA_HASH = 'SHA-256';
const RSA_MODULUS_LENGTH = 2048;
const AES_ALGORITHM = 'AES-GCM';
const AES_KEY_LENGTH = 256;
const IV_LENGTH = 12;

// Salt for local storage obfuscation (Derived from userId later)
const STORAGE_SALT = 'infino_system_v1_secure_salt';

// ─── HELPERS: ArrayBuffer ↔ Base64 ─────────────────────────────
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function isValidBase64(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  const normalized = value.trim();
  if (!normalized || normalized.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/=]+$/.test(normalized);
}

// ─── RSA KEY PAIR GENERATION ────────────────────────────────────
export async function generateKeyPair(): Promise<{
  publicKey: string;
  privateKey: string;
}> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: RSA_ALGORITHM,
      modulusLength: RSA_MODULUS_LENGTH,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: RSA_HASH
    },
    true,
    ['encrypt', 'decrypt']
  );

  const publicKeyBuffer = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const privateKeyBuffer = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    publicKey: arrayBufferToBase64(publicKeyBuffer),
    privateKey: arrayBufferToBase64(privateKeyBuffer)
  };
}

// ─── IMPORT KEYS FROM BASE64 ───────────────────────────────────
export async function importPublicKey(base64: string): Promise<CryptoKey> {
  const keyBuffer = base64ToArrayBuffer(base64);
  return await crypto.subtle.importKey(
    'spki',
    keyBuffer,
    { name: RSA_ALGORITHM, hash: RSA_HASH },
    false,
    ['encrypt']
  );
}

export async function importPrivateKey(base64: string): Promise<CryptoKey> {
  const keyBuffer = base64ToArrayBuffer(base64);
  return await crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    { name: RSA_ALGORITHM, hash: RSA_HASH },
    false,
    ['decrypt']
  );
}

// ─── AES KEY GENERATION ─────────────────────────────────────────
export async function generateAESKey(): Promise<CryptoKey> {
  return await crypto.subtle.generateKey(
    { name: AES_ALGORITHM, length: AES_KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportAESKey(key: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', key);
  return arrayBufferToBase64(raw);
}

export async function importAESKey(base64: string): Promise<CryptoKey> {
  const raw = base64ToArrayBuffer(base64);
  return await crypto.subtle.importKey(
    'raw',
    raw,
    { name: AES_ALGORITHM, length: AES_KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

// ─── AES ENCRYPT / DECRYPT ─────────────────────────────────────
export async function encryptAES(
  plaintext: string,
  aesKey: CryptoKey
): Promise<{ ciphertext: string; iv: string }> {
  const encoder = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encrypted = await crypto.subtle.encrypt(
    { name: AES_ALGORITHM, iv },
    aesKey,
    encoder.encode(plaintext)
  );
  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv.buffer)
  };
}

export async function decryptAES(
  ciphertext: string,
  iv: string,
  aesKey: CryptoKey
): Promise<string> {
  const decoder = new TextDecoder();
  const decrypted = await crypto.subtle.decrypt(
    { name: AES_ALGORITHM, iv: base64ToArrayBuffer(iv) },
    aesKey,
    base64ToArrayBuffer(ciphertext)
  );
  return decoder.decode(decrypted);
}

// ─── RSA ENCRYPT / DECRYPT (for AES key exchange) ──────────────
export async function encryptWithPublicKey(
  data: string,
  publicKey: CryptoKey
): Promise<string> {
  const encoder = new TextEncoder();
  const encrypted = await crypto.subtle.encrypt(
    { name: RSA_ALGORITHM },
    publicKey,
    encoder.encode(data)
  );
  return arrayBufferToBase64(encrypted);
}

export async function decryptWithPrivateKey(
  encryptedData: string,
  privateKey: CryptoKey
): Promise<string> {
  const decoder = new TextDecoder();
  const decrypted = await crypto.subtle.decrypt(
    { name: RSA_ALGORITHM },
    privateKey,
    base64ToArrayBuffer(encryptedData)
  );
  return decoder.decode(decrypted);
}

// ─── HIGH-LEVEL: Encrypt message for DIRECT chat ────────────────
// Generates a random AES key, encrypts message, encrypts AES key for receiver
export async function encryptDirectMessage(
  plaintext: string,
  receiverPublicKeyBase64: string,
  senderPublicKeyBase64: string
): Promise<{
  encryptedMessage: string;
  iv: string;
  encryptedKeyForReceiver: string;
  encryptedKeyForSender: string;
}> {
  const aesKey = await generateAESKey();
  const { ciphertext, iv } = await encryptAES(plaintext, aesKey);
  const aesKeyBase64 = await exportAESKey(aesKey);

  const receiverPubKey = await importPublicKey(receiverPublicKeyBase64);
  const senderPubKey = await importPublicKey(senderPublicKeyBase64);

  const encryptedKeyForReceiver = await encryptWithPublicKey(aesKeyBase64, receiverPubKey);
  const encryptedKeyForSender = await encryptWithPublicKey(aesKeyBase64, senderPubKey);

  return { encryptedMessage: ciphertext, iv, encryptedKeyForReceiver, encryptedKeyForSender };
}

// ─── HIGH-LEVEL: Decrypt message using own private key ──────────
export async function decryptMessage(
  encryptedMessage: string,
  iv: string,
  encryptedAESKey: string,
  privateKeyBase64: string
): Promise<string> {
  if (
    !isValidBase64(encryptedMessage) ||
    !isValidBase64(iv) ||
    !isValidBase64(encryptedAESKey) ||
    !isValidBase64(privateKeyBase64)
  ) {
    throw new Error('INVALID_ENCRYPTED_PAYLOAD');
  }

  const ivBytes = new Uint8Array(base64ToArrayBuffer(iv));
  if (ivBytes.length !== IV_LENGTH) {
    throw new Error('INVALID_IV_LENGTH');
  }

  const privateKey = await importPrivateKey(privateKeyBase64);
  const aesKeyBase64 = await decryptWithPrivateKey(encryptedAESKey, privateKey);
  const aesKey = await importAESKey(aesKeyBase64);
  return await decryptAES(encryptedMessage, iv, aesKey);
}

// ─── HIGH-LEVEL: Encrypt message for GROUP chat ─────────────────
// Uses a shared group AES key (already known to all members)
export async function encryptGroupMessage(
  plaintext: string,
  groupAESKeyBase64: string
): Promise<{ encryptedMessage: string; iv: string }> {
  const aesKey = await importAESKey(groupAESKeyBase64);
  const { ciphertext, iv } = await encryptAES(plaintext, aesKey);
  return { encryptedMessage: ciphertext, iv };
}

// ─── HIGH-LEVEL: Decrypt group message ──────────────────────────
export async function decryptGroupMessage(
  encryptedMessage: string,
  iv: string,
  groupAESKeyBase64: string
): Promise<string> {
  const aesKey = await importAESKey(groupAESKeyBase64);
  return await decryptAES(encryptedMessage, iv, aesKey);
}

// ─── HIGH-LEVEL: Encrypt group AES key for a specific member ────
export async function encryptGroupKeyForMember(
  groupAESKeyBase64: string,
  memberPublicKeyBase64: string
): Promise<string> {
  const memberPubKey = await importPublicKey(memberPublicKeyBase64);
  return await encryptWithPublicKey(groupAESKeyBase64, memberPubKey);
}

// ─── HIGH-LEVEL: Decrypt group AES key using own private key ────
export async function decryptGroupKey(
  encryptedGroupKey: string,
  privateKeyBase64: string
): Promise<string> {
  const privateKey = await importPrivateKey(privateKeyBase64);
  return await decryptWithPrivateKey(encryptedGroupKey, privateKey);
}

// ─── GROUP KEY ROTATION ─────────────────────────────────────────
// Called when a member leaves: generate new group key, re-encrypt for remaining members
export async function rotateGroupKey(
  remainingMemberPublicKeys: { userId: string; publicKey: string }[]
): Promise<{
  newGroupKeyBase64: string;
  encryptedKeysForMembers: { userId: string; encryptedKey: string }[];
}> {
  const newAESKey = await generateAESKey();
  const newGroupKeyBase64 = await exportAESKey(newAESKey);

  const encryptedKeysForMembers = await Promise.all(
    remainingMemberPublicKeys.map(async (member) => {
      const encryptedKey = await encryptGroupKeyForMember(newGroupKeyBase64, member.publicKey);
      return { userId: member.userId, encryptedKey };
    })
  );

  return { newGroupKeyBase64, encryptedKeysForMembers };
}

// ─── LOCAL STORAGE OBFUSCATION ──────────────────────────────────
// Mask raw private keys before saving to IndexedDB to avoid disclosure
export async function maskKeyForStorage(rawKeyBase64: string, userId: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(userId + STORAGE_SALT),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  // Use userId-derived salt (not static) + high iteration count for brute-force resistance
  const derivedSalt = encoder.encode(`infino_kdf_${userId.slice(-8)}`);
  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: derivedSalt,
      iterations: 100000, // Industry-standard PBKDF2 iteration count
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    encoder.encode(rawKeyBase64)
  );

  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);

  return arrayBufferToBase64(combined.buffer);
}

export async function unmaskKeyFromStorage(maskedKeyBase64: string, userId: string): Promise<string | null> {
  try {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const combined = new Uint8Array(base64ToArrayBuffer(maskedKeyBase64));
    
    if (combined.length < 13) return null;

    const iv = combined.slice(0, 12);
    const encryptedData = combined.slice(12);

    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(userId + STORAGE_SALT),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    // Must use same per-user derived salt and iteration count as maskKeyForStorage
    const derivedSalt = encoder.encode(`infino_kdf_${userId.slice(-8)}`);
    const derivedKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: derivedSalt,
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      derivedKey,
      encryptedData
    );

    return decoder.decode(decrypted);
  } catch (err) {
    // If unmask fails (e.g., legacy key with old salt), return null
    // Caller should handle by treating as legacy plain key or regenerating
    console.error('Failed to unmask key:', err);
    return null;
  }
}

// ─── E2E: INVISIBLE CROSS-DEVICE SYNC (Password Derived) ──────
// Uses user's login password + email + salt to derive a master key
// that encrypts the actual RSA private key for server storage.

export async function deriveMasterKey(password: string, email: string, salt: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password + email.toLowerCase()),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPrivateKeyForSync(privateKeyBase64: string, masterKey: CryptoKey): Promise<string> {
  const encoder = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    masterKey,
    encoder.encode(privateKeyBase64)
  );

  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  return arrayBufferToBase64(combined.buffer);
}

export async function decryptPrivateKeyFromSync(encryptedKeyBase64: string, masterKey: CryptoKey): Promise<string> {
  const decoder = new TextDecoder();
  const combined = new Uint8Array(base64ToArrayBuffer(encryptedKeyBase64));
  const iv = combined.slice(0, 12);
  const data = combined.slice(12);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    masterKey,
    data
  );
  return decoder.decode(decrypted);
}
