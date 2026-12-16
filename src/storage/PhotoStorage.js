// Persistent photo store: IndexedDB on the web/Capacitor WebView, memory fallback when unavailable.

const DB_NAME = 'cybershot-w800';
const DB_VERSION = 1;
const STORE = 'photos';

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}

export class PhotoStorage {
  constructor({ indexedDB = globalThis.indexedDB } = {}) {
    this.indexedDB = indexedDB;
    this.dbPromise = null;
    this.memory = new Map();
    this.useMemory = !indexedDB;
  }

  open() {
    if (this.useMemory) return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      let request;
      try {
        request = this.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        this.useMemory = true;
        resolve(null);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        this.useMemory = true;
        resolve(null);
      };
    });
    return this.dbPromise;
  }

  async put(record) {
    if (this.useMemory) {
      this.memory.set(record.id, record);
      return record;
    }
    const db = await this.open();
    if (!db) {
      this.useMemory = true;
      this.memory.set(record.id, record);
      return record;
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('บันทึกภาพไม่สำเร็จ'));
      tx.onabort = () => reject(tx.error || new Error('บันทึกภาพไม่สำเร็จ'));
    });
    return record;
  }

  async list() {
    if (this.useMemory) {
      return [...this.memory.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    const db = await this.open();
    if (!db) return [...this.memory.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const rows = await requestToPromise(db.transaction(STORE, 'readonly').objectStore(STORE).getAll());
    return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async get(id) {
    if (this.useMemory) return this.memory.get(id) || null;
    const db = await this.open();
    if (!db) return this.memory.get(id) || null;
    return (await requestToPromise(db.transaction(STORE, 'readonly').objectStore(STORE).get(id))) || null;
  }

  async remove(id) {
    if (this.useMemory) {
      this.memory.delete(id);
      return;
    }
    const db = await this.open();
    if (!db) {
      this.memory.delete(id);
      return;
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('ลบภาพไม่สำเร็จ'));
    });
  }
}

export function createPhotoId() {
  const random = Math.random().toString(36).slice(2, 10);
  return `photo-${Date.now().toString(36)}-${random}`;
}
