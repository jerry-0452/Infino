export class ChatDB {
  private db: IDBDatabase | null = null;
  private dbName = 'infino_chat_db';
  private version = 6;

  async init() {
    if (this.db) return;
    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result;

        // Messages store
        let messageStore;
        if (!db.objectStoreNames.contains('messages')) {
          messageStore = db.createObjectStore('messages', { keyPath: 'localId' });
        } else {
          messageStore = event.target.transaction.objectStore('messages');
        }

        if (!messageStore.indexNames.contains('chatId')) messageStore.createIndex('chatId', 'chatId', { unique: false });
        if (!messageStore.indexNames.contains('ownerId')) messageStore.createIndex('ownerId', 'ownerId', { unique: false });
        if (!messageStore.indexNames.contains('createdAt')) messageStore.createIndex('createdAt', 'createdAt', { unique: false });
        if (!messageStore.indexNames.contains('chatId_ownerId')) messageStore.createIndex('chatId_ownerId', ['chatId', 'ownerId'], { unique: false });

        // Chats store
        let chatStore;
        if (!db.objectStoreNames.contains('chats')) {
          chatStore = db.createObjectStore('chats', { keyPath: 'localKey' });
        } else {
          chatStore = event.target.transaction.objectStore('chats');
        }

        if (!chatStore.indexNames.contains('ownerId')) chatStore.createIndex('ownerId', 'ownerId', { unique: false });
        if (!chatStore.indexNames.contains('chatId')) chatStore.createIndex('chatId', '_id', { unique: false });

        // Deleted chats store
        let deletedStore;
        if (!db.objectStoreNames.contains('deletedChats')) {
          deletedStore = db.createObjectStore('deletedChats', { keyPath: 'key' });
        } else {
          deletedStore = event.target.transaction.objectStore('deletedChats');
        }
        if (!deletedStore.indexNames.contains('ownerId')) deletedStore.createIndex('ownerId', 'ownerId', { unique: false });

        // E2E: Private key store
        if (!db.objectStoreNames.contains('keyStore')) {
          db.createObjectStore('keyStore', { keyPath: 'userId' });
        }

        if (!db.objectStoreNames.contains('groupKeys')) {
          db.createObjectStore('groupKeys', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('media')) {
          db.createObjectStore('media', { keyPath: 'url' });
        }
      };

      request.onsuccess = (event: any) => {
        this.db = event.target.result;
        resolve();
      };

      request.onerror = (event: any) => {
        reject(event.target.error);
      };
    });
  }

  // ─── MESSAGES ──────────────────────────────────────────────

  async saveMessage(message: any, ownerId: string) {
    await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['messages'], 'readwrite');
      const store = transaction.objectStore('messages');
      const localId = message._id || message.tempId;
      
      // If we now have an _id, cleanup the old tempId entry to prevent duplicates
      if (message._id && message.tempId && message._id !== message.tempId) {
        store.delete(message.tempId);
      }
      
      store.put({ ...message, ownerId, localId });
      transaction.oncomplete = () => resolve();
      transaction.onerror = (e: any) => reject(e.target.error);
    });
  }

  async saveMessages(messages: any[], ownerId: string) {
    await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['messages'], 'readwrite');
      const store = transaction.objectStore('messages');
      messages.forEach(m => {
        const localId = m._id || m.tempId;
        // cleanup temp duplicates
        if (m._id && m.tempId && m._id !== m.tempId) {
          store.delete(m.tempId);
        }
        store.put({ ...m, ownerId, localId });
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = (e: any) => reject(e.target.error);
    });
  }

  async getMessages(chatId: string, ownerId: string, limit = 100): Promise<any[]> {
    await this.init();
    return new Promise<any[]>((resolve) => {
      const transaction = this.db!.transaction(['messages'], 'readonly');
      const store = transaction.objectStore('messages');
      const index = store.index('chatId_ownerId');
      const request = index.getAll([chatId, ownerId]);

      request.onsuccess = () => {
        const results = request.result
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(results.slice(0, limit));
      };

      request.onerror = () => resolve([]);
    });
  }

  async getAllPendingMessages(ownerId: string): Promise<any[]> {
    await this.init();
    return new Promise<any[]>((resolve) => {
      const transaction = this.db!.transaction(['messages'], 'readonly');
      const store = transaction.objectStore('messages');
      const index = store.index('ownerId');
      const request = index.getAll(ownerId);

      request.onsuccess = () => {
        const pending = (request.result || []).filter((m: any) => m.status === 'pending');
        resolve(pending);
      };

      request.onerror = () => resolve([]);
    });
  }

  async updateMessage(localId: string, updates: Partial<any>) {
    await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['messages'], 'readwrite');
      const store = transaction.objectStore('messages');
      const getReq = store.get(localId);
      getReq.onsuccess = () => {
        if (getReq.result) {
          store.put({ ...getReq.result, ...updates });
        }
        resolve();
      };
      getReq.onerror = (e: any) => reject(e.target.error);
    });
  }

  async deleteMessage(localId: string) {
    await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['messages'], 'readwrite');
      const store = transaction.objectStore('messages');
      const request = store.delete(localId);
      request.onsuccess = () => resolve();
      request.onerror = (e: any) => reject(e.target.error);
    });
  }

  async deleteMessagesForChat(chatId: string, ownerId: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['messages'], 'readwrite');
      const store = transaction.objectStore('messages');
      const index = store.index('chatId_ownerId');
      const request = index.openCursor([chatId, ownerId]);
      request.onsuccess = (event: any) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      request.onerror = () => resolve();
    });
  }

  // ─── CHATS ─────────────────────────────────────────────────

  async saveChats(chats: any[], ownerId: string) {
    await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['chats'], 'readwrite');
      const store = transaction.objectStore('chats');
      chats.forEach(c => {
        store.put({ ...c, ownerId, localKey: `${ownerId}_${c._id}` });
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = (e: any) => reject(e.target.error);
    });
  }

  async getChats(ownerId: string): Promise<any[]> {
    await this.init();
    return new Promise<any[]>((resolve) => {
      const transaction = this.db!.transaction(['chats'], 'readonly');
      const store = transaction.objectStore('chats');
      const index = store.index('ownerId');
      const request = index.getAll(ownerId);
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => resolve([]);
    });
  }

  async syncChats(serverChats: any[], ownerId: string) {
    await this.init();
    const serverIds = new Set(serverChats.map(c => String(c._id)));
    
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['chats'], 'readwrite');
      const store = transaction.objectStore('chats');
      const index = store.index('ownerId');
      const getReq = index.getAll(ownerId);

      getReq.onsuccess = () => {
        const localChats = getReq.result || [];
        // Delete orphans
        localChats.forEach((lc: any) => {
          if (!serverIds.has(String(lc._id))) {
            store.delete(lc.localKey);
          }
        });
        // Put newest
        serverChats.forEach(c => {
          store.put({ ...c, ownerId, localKey: `${ownerId}_${c._id}` });
        });
      };

      transaction.oncomplete = () => resolve();
      transaction.onerror = (e: any) => reject(e.target.error);
    });
  }

  async removeChat(chatId: string, ownerId: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['chats'], 'readwrite');
      const store = transaction.objectStore('chats');
      store.delete(`${ownerId}_${chatId}`);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  // ─── DELETED CHATS (per-user) ──────────────────────────────

  async markChatDeleted(chatId: string, ownerId: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['deletedChats'], 'readwrite');
      const store = transaction.objectStore('deletedChats');
      store.put({ key: `${ownerId}_${chatId}`, ownerId, chatId, deletedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  async isChatDeleted(chatId: string, ownerId: string): Promise<boolean> {
    await this.init();
    return new Promise<boolean>((resolve) => {
      const transaction = this.db!.transaction(['deletedChats'], 'readonly');
      const store = transaction.objectStore('deletedChats');
      const request = store.get(`${ownerId}_${chatId}`);
      request.onsuccess = () => resolve(!!request.result);
      request.onerror = () => resolve(false);
    });
  }

  async unmarkChatDeleted(chatId: string, ownerId: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['deletedChats'], 'readwrite');
      const store = transaction.objectStore('deletedChats');
      store.delete(`${ownerId}_${chatId}`);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  async getDeletedChatIds(ownerId: string): Promise<string[]> {
    await this.init();
    return new Promise<string[]>((resolve) => {
      const transaction = this.db!.transaction(['deletedChats'], 'readonly');
      const store = transaction.objectStore('deletedChats');
      const index = store.index('ownerId');
      const request = index.getAll(ownerId);
      request.onsuccess = () => resolve((request.result || []).map((r: any) => r.chatId));
      request.onerror = () => resolve([]);
    });
  }
  // ─── E2E: PRIVATE KEY STORE ──────────────────────────────────

  async savePrivateKey(userId: string, privateKey: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['keyStore'], 'readwrite');
      const store = transaction.objectStore('keyStore');
      store.put({ userId, privateKey, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  async getPrivateKey(userId: string): Promise<string | null> {
    await this.init();
    return new Promise<string | null>((resolve) => {
      const transaction = this.db!.transaction(['keyStore'], 'readonly');
      const store = transaction.objectStore('keyStore');
      const request = store.get(userId);
      request.onsuccess = () => resolve(request.result?.privateKey || null);
      request.onerror = () => resolve(null);
    });
  }

  async deletePrivateKey(userId: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['keyStore'], 'readwrite');
      const store = transaction.objectStore('keyStore');
      store.delete(userId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  async savePublicKey(userId: string, publicKey: string): Promise<void> {
    await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['keyStore'], 'readwrite');
      const store = transaction.objectStore('keyStore');
      const request = store.put({ userId: `pub_${userId}`, keyString: publicKey });
      request.onsuccess = () => resolve();
      request.onerror = (e: any) => reject(e.target.error);
    });
  }

  async getPublicKey(userId: string): Promise<string | null> {
    await this.init();
    return new Promise<string | null>((resolve) => {
      const transaction = this.db!.transaction(['keyStore'], 'readonly');
      const store = transaction.objectStore('keyStore');
      const request = store.get(`pub_${userId}`);
      request.onsuccess = () => resolve(request.result?.keyString || null);
      request.onerror = () => resolve(null);
    });
  }

  // ─── E2E: GROUP AES KEY STORE ────────────────────────────────

  async saveGroupKey(chatId: string, ownerId: string, encryptedGroupKey: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['groupKeys'], 'readwrite');
      const store = transaction.objectStore('groupKeys');
      store.put({ key: `${ownerId}_${chatId}`, ownerId, chatId, encryptedGroupKey, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  async getGroupKey(chatId: string, ownerId: string): Promise<string | null> {
    await this.init();
    return new Promise<string | null>((resolve) => {
      const transaction = this.db!.transaction(['groupKeys'], 'readonly');
      const store = transaction.objectStore('groupKeys');
      const request = store.get(`${ownerId}_${chatId}`);
      request.onsuccess = () => resolve(request.result?.encryptedGroupKey || null);
      request.onerror = () => resolve(null);
    });
  }

  async deleteGroupKey(chatId: string, ownerId: string) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['groupKeys'], 'readwrite');
      const store = transaction.objectStore('groupKeys');
      store.delete(`${ownerId}_${chatId}`);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  // ─── MEDIA CACHE STORE ───────────────────────────────────────

  async saveMediaBlob(url: string, blob: Blob) {
    await this.init();
    return new Promise<void>((resolve) => {
      const transaction = this.db!.transaction(['media'], 'readwrite');
      const store = transaction.objectStore('media');
      store.put({ url, blob, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }

  async getMediaBlob(url: string): Promise<Blob | null> {
    await this.init();
    return new Promise<Blob | null>((resolve) => {
      try {
        const transaction = this.db!.transaction(['media'], 'readonly');
        const store = transaction.objectStore('media');
        const request = store.get(url);
        request.onsuccess = () => resolve(request.result?.blob || null);
        request.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }
}

export const chatDb = new ChatDB();
