import { 
  generateKeyPair, 
  deriveMasterKey, 
  encryptPrivateKeyForSync, 
  decryptPrivateKeyFromSync,
  maskKeyForStorage,
  unmaskKeyFromStorage
} from './crypto';
import { chatDb } from './chatDb';
import api from './api';

export const chatAuthSync = {
  async pushSyncKeysFromLocalPrivateKey(params: {
    userId: string;
    email: string;
    password: string;
    privateKey: string;
    publicKey?: string | null;
  }) {
    const { userId, email, password, privateKey } = params;
    let resolvedPublicKey = params.publicKey || null;

    if (!resolvedPublicKey) {
      resolvedPublicKey = await chatDb.getPublicKey(userId);
    }

    if (!resolvedPublicKey) {
      const pubRes: any = await api.get(`/keys/public-key/${userId}`);
      if (pubRes?.success && pubRes?.data?.publicKey) {
        resolvedPublicKey = pubRes.data.publicKey;
      }
    }

    if (!resolvedPublicKey) {
      const keyPair = await generateKeyPair();
      resolvedPublicKey = keyPair.publicKey;
      await api.put('/keys/public-key', { publicKey: resolvedPublicKey });
      await chatDb.savePublicKey(userId, resolvedPublicKey);
    }

    const chatKeySalt = crypto.randomUUID();
    const masterKey = await deriveMasterKey(password, email, chatKeySalt);
    const encryptedPrivateKey = await encryptPrivateKeyForSync(privateKey, masterKey);

    await api.put('/keys/sync-keys', {
      publicKey: resolvedPublicKey,
      encryptedPrivateKey,
      chatKeySalt
    });

    const masked = await maskKeyForStorage(privateKey, userId);
    await chatDb.savePrivateKey(userId, masked);
    await chatDb.savePublicKey(userId, resolvedPublicKey);

    return { publicKey: resolvedPublicKey, encryptedPrivateKey, chatKeySalt };
  },

  async syncLocalKeyAfterPasswordChange(params: {
    userId: string;
    email: string;
    newPassword: string;
  }) {
    const { userId, email, newPassword } = params;
    const maskedLocal = await chatDb.getPrivateKey(userId);
    if (!maskedLocal) {
      throw new Error('No local chat key found on this device. Please restore chat history first.');
    }

    const localPrivate = await unmaskKeyFromStorage(maskedLocal, userId);
    if (!localPrivate) {
      throw new Error('Local chat key could not be unlocked. Please restore history before changing key sync.');
    }

    return this.pushSyncKeysFromLocalPrivateKey({
      userId,
      email,
      password: newPassword,
      privateKey: localPrivate
    });
  },

  /**
   * Initializes chat keys for a new user/migration.
   * Generates RSA pair, encrypts private key with master key (password-derived).
   */
  async initializeKeys(password: string, email: string) {
    const salt = crypto.randomUUID();
    const { publicKey, privateKey } = await generateKeyPair();
    
    const masterKey = await deriveMasterKey(password, email, salt);
    const encryptedPrivateKey = await encryptPrivateKeyForSync(privateKey, masterKey);

    return {
      publicKey,
      encryptedPrivateKey,
      chatKeySalt: salt,
      _rawPrivateKey: privateKey // internal use for quick local save
    };
  },

  /**
   * Synchronizes chat keys from the server during login.
   * Derives master key, decrypts private key, MASKS IT, and stores in local IndexedDB.
   */
  async syncKeysOnLogin(userId: string, password: string, email: string, syncData: {
    publicKey?: string;
    encryptedPrivateKey?: string;
    chatKeySalt?: string;
  }) {
    const { publicKey, encryptedPrivateKey, chatKeySalt } = syncData;
    
    // Case: User exists but hasn't migrated to E2EE Sync yet (no keys on server)
    if (!encryptedPrivateKey || !chatKeySalt) {
      const storedKey = await chatDb.getPrivateKey(userId);
      if (storedKey) {
        const unmasked = await unmaskKeyFromStorage(storedKey, userId);
        if (unmasked) {
          await this.pushSyncKeysFromLocalPrivateKey({
            userId,
            email,
            password,
            privateKey: unmasked,
            publicKey
          });
          console.log('[ChatSync] Migrated existing local key to server sync.');
          return;
        }
      }

      if (publicKey) {
        throw new Error('Encrypted chat history exists but this device cannot restore the private key. Please restore from your previous device first.');
      }

      console.log('[ChatSync] No server keys found. Initializing first device keys...');
      const keys = await this.initializeKeys(password, email);
      await api.put('/keys/sync-keys', {
        publicKey: keys.publicKey,
        encryptedPrivateKey: keys.encryptedPrivateKey,
        chatKeySalt: keys.chatKeySalt
      });
      const masked = await maskKeyForStorage(keys._rawPrivateKey, userId);
      await chatDb.savePrivateKey(userId, masked);
      await chatDb.savePublicKey(userId, keys.publicKey);
      return;
    }

    // Case: Sync data exists, perform decryption and local storage
    try {
      const masterKey = await deriveMasterKey(password, email, chatKeySalt);
      const privateKeyBase64 = await decryptPrivateKeyFromSync(encryptedPrivateKey, masterKey);
      
      const maskedPrivateKey = await maskKeyForStorage(privateKeyBase64, userId);
      await chatDb.savePrivateKey(userId, maskedPrivateKey);
      await chatDb.savePublicKey(userId, publicKey!);

      console.log('[ChatSync] Keys synchronized and restored successfully.');
    } catch (error) {
      console.error('[ChatSync] Sync decryption failed:', error);
      throw new Error('Encryption synchronization failed. Password change might be required.');
    }
  }
};
