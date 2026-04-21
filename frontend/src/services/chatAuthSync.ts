import { 
  generateKeyPair, 
  maskKeyForStorage,
  unmaskKeyFromStorage
} from './crypto';
import { chatDb } from './chatDb';
import api from './api';

/**
 * Simplified Chat Key Sync — Server-Side Identity Management
 * 
 * Architecture:
 *   - Server stores the RAW privateKey (base64) in the User document.
 *   - On login, the backend sends { privateKey, publicKey } with the user data.
 *   - Frontend receives the key, masks it, and saves to local IndexedDB.
 *   - No password-derived encryption. Keys survive password changes.
 *   - No user-facing errors. Everything is silent.
 */
export const chatAuthSync = {

  /**
   * Called during SIGNUP — generates a fresh RSA keypair.
   * Returns the keys to be sent to the backend along with registration data.
   */
  async initializeKeys(_password: string, _email: string) {
    const { publicKey, privateKey } = await generateKeyPair();

    return {
      publicKey,
      privateKey, // raw base64 — stored as-is in MongoDB
      // Legacy fields kept for backward compat with signup form
      encryptedPrivateKey: privateKey,
      chatKeySalt: 'server-managed',
      _rawPrivateKey: privateKey
    };
  },

  /**
   * Called during LOGIN — receives keys from server and saves to local IndexedDB.
   * This NEVER throws. All failures are silently self-healed.
   */
  async syncKeysOnLogin(userId: string, _password: string, _email: string, syncData: {
    publicKey?: string;
    privateKey?: string;
    // Legacy fields from old architecture
    encryptedPrivateKey?: string;
    chatKeySalt?: string;
  }) {
    try {
      const { publicKey, privateKey } = syncData;

      // ── CASE 1: Server has privateKey ──
      if (privateKey && publicKey) {
        let rawPrivKey = privateKey;

        // Legacy Fallback: If this is an existing user, their key in the database is currently 
        // encrypted with their password. We must decrypt it first, then upgrade them to the new architecture.
        if (syncData.chatKeySalt && syncData.chatKeySalt !== 'server-managed') {
          try {
            const cryptoModule = await import('./crypto');
            const masterKey = await cryptoModule.deriveMasterKey(_password, _email, syncData.chatKeySalt);
            const decrypted = await cryptoModule.decryptPrivateKeyFromSync(privateKey, masterKey);
            if (decrypted) {
              rawPrivKey = decrypted;
              console.log('[ChatSync] Legacy encrypted key detected. Successfully decrypted.');
              
              // Push the raw key to the server to permanently upgrade this user
              // so they never need their password for decryption again.
              try {
                await api.put('/keys/sync-keys', {
                  publicKey,
                  privateKey: rawPrivKey,
                  encryptedPrivateKey: rawPrivKey,
                  chatKeySalt: 'server-managed'
                });
                console.log('[ChatSync] Successfully migrated user to Server-Side Key Management.');
              } catch (pushErr) {
                console.warn('[ChatSync] Migrated key to raw, but failed to push to server:', pushErr);
              }
            }
          } catch (legacyErr) {
            console.warn('[ChatSync] Legacy decryption attempt failed, assuming key is already raw.');
          }
        }

        const masked = await maskKeyForStorage(rawPrivKey, userId);
        await chatDb.savePrivateKey(userId, masked);
        await chatDb.savePublicKey(userId, publicKey);
        console.log('[ChatSync] Keys restored from server successfully.');
        return;
      }

      // ── CASE 2: Server has publicKey but no privateKey ──
      // Check if we have a local key we can push to the server
      if (publicKey && !privateKey) {
        const localMasked = await chatDb.getPrivateKey(userId);
        if (localMasked) {
          const localRaw = await unmaskKeyFromStorage(localMasked, userId);
          if (localRaw) {
            // Push local key to server for future devices
            try {
              await api.put('/keys/sync-keys', {
                publicKey,
                privateKey: localRaw,
                encryptedPrivateKey: localRaw,
                chatKeySalt: 'server-managed'
              });
              console.log('[ChatSync] Migrated local key → server (new architecture).');
            } catch (e) {
              console.warn('[ChatSync] Failed to push local key to server:', e);
            }
            return;
          }
        }
      }

      // ── CASE 3: No keys at all — first time / fresh start ──
      // Generate new keypair silently
      const keyPair = await generateKeyPair();
      const masked = await maskKeyForStorage(keyPair.privateKey, userId);
      await chatDb.savePrivateKey(userId, masked);
      await chatDb.savePublicKey(userId, keyPair.publicKey);

      // Push to server
      try {
        await api.put('/keys/sync-keys', {
          publicKey: keyPair.publicKey,
          privateKey: keyPair.privateKey,
          encryptedPrivateKey: keyPair.privateKey,
          chatKeySalt: 'server-managed'
        });
        await api.put('/keys/public-key', { publicKey: keyPair.publicKey });
      } catch (e) {
        console.warn('[ChatSync] Failed to push new keys to server:', e);
      }

      console.log('[ChatSync] Fresh keypair generated and synced.');
    } catch (err) {
      // NEVER block login. Silently log and continue.
      console.error('[ChatSync] Sync failed (non-blocking):', err);
    }
  },

  /**
   * Called when user changes password in Settings.
   * With server-side key management, password changes don't affect keys.
   * This is now a no-op but kept for backward compatibility.
   */
  async syncLocalKeyAfterPasswordChange(_params: {
    userId: string;
    email: string;
    newPassword: string;
  }) {
    // No-op: Keys are no longer derived from password.
    // Server stores them independently. Nothing to re-encrypt.
    console.log('[ChatSync] Password changed — no key re-encryption needed (server-side management).');
    return;
  }
};
