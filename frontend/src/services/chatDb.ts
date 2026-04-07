export class ChatDB {
  private db: IDBDatabase | null = null;
  private dbName = 'infino_chat_db';
  private version = 2;

  async init() {
    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('messages')) {
          const store = db.createObjectStore('messages', { keyPath: 'localId' });
          store.createIndex('chatId', 'chatId', { unique: false });
          store.createIndex('ownerId', 'ownerId', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('msg_id', '_id', { unique: false }); // MongoDB _id
        }
        if (!db.objectStoreNames.contains('chats')) {
          const store = db.createObjectStore('chats', { keyPath: '_id' });
          store.createIndex('ownerId', 'ownerId', { unique: false });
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

  async saveMessage(message: any, ownerId: string) {
    if (!this.db) await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['messages'], 'readwrite');
      const store = transaction.objectStore('messages');
      // localId ensures uniqueness across devices until sync
      const data = { 
        ...message, 
        ownerId, 
        localId: message._id || message.tempId 
      };
      store.put(data);
      transaction.oncomplete = () => resolve();
      transaction.onerror = (e: any) => reject(e.target.error);
    });
  }

  async saveMessages(messages: any[], ownerId: string) {
    if (!this.db) await this.init();
    const transaction = this.db!.transaction(['messages'], 'readwrite');
    const store = transaction.objectStore('messages');
    messages.forEach(m => {
      store.put({ ...m, ownerId, localId: m._id || m.tempId });
    });
  }

  async getMessages(chatId: string, ownerId: string, limit = 50) {
    if (!this.db) await this.init();
    return new Promise<any[]>((resolve) => {
      const transaction = this.db!.transaction(['messages'], 'readonly');
      const store = transaction.objectStore('messages');
      const request = store.getAll(); // Simplified for now, index logic could be added

      request.onsuccess = () => {
        const results = request.result
          .filter(m => m.chatId === chatId && m.ownerId === ownerId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(results.slice(0, limit));
      };
    });
  }

  async saveChats(chats: any[], ownerId: string) {
    if (!this.db) await this.init();
    const transaction = this.db!.transaction(['chats'], 'readwrite');
    const store = transaction.objectStore('chats');
    chats.forEach(c => store.put({ ...c, ownerId }));
  }

  async getChats(ownerId: string) {
    if (!this.db) await this.init();
    return new Promise<any[]>((resolve) => {
      const transaction = this.db!.transaction(['chats'], 'readonly');
      const store = transaction.objectStore('chats');
      const request = store.getAll();
      request.onsuccess = () => {
        resolve(request.result.filter(c => c.ownerId === ownerId));
      };
    });
  }
}

export const chatDb = new ChatDB();
