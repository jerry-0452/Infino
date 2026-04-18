import { 
  generateKeyPair, 
  deriveMasterKey, 
  encryptPrivateKeyForSync, 
  decryptPrivateKeyFromSync,
  maskKeyForStorage
} from './crypto';
import { chatDb } from './chatDb';
import api from './api';

export const chatAuthSync = {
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
      console.log('[ChatSync] No sync keys found on server. Initializing migration...');
      const keys = await this.initializeKeys(password, email);
      
      // Push to server
      await api.put('/keys/sync-keys', {
        publicKey: keys.publicKey,
        encryptedPrivateKey: keys.encryptedPrivateKey,
        chatKeySalt: keys.chatKeySalt
      });

      // Save locally
      const masked = await maskKeyForStorage(keys._rawPrivateKey, userId);
      await chatDb.savePrivateKey(userId, masked);
      await chatDb.savePublicKey(userId, keys.publicKey);
      
      console.log('[ChatSync] Migration successful. Keys generated and synced.');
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
