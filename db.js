/*
 * db.js — small IndexedDB helper for browser-side persistence.
 * Exposes window.DB.notes: add(value), getAll(), get(id), remove(id), clear().
 */
(function (global) {
  'use strict';

  const DB_NAME = 'pwa-pro-database';
  const DB_VERSION = 1;
  const STORE_NOTES = 'notes';
  let connectionPromise;

  function openDatabase() {
    if (!('indexedDB' in global)) {
      return Promise.reject(new Error('این مرورگر از IndexedDB پشتیبانی نمی‌کند.'));
    }
    if (connectionPromise) return connectionPromise;

    connectionPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NOTES)) {
          db.createObjectStore(STORE_NOTES, { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connectionPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error('باز کردن پایگاه داده ناموفق بود.'));
      request.onblocked = () => reject(new Error('باز کردن پایگاه داده مسدود شده است؛ تب‌های قدیمی را ببندید.'));
    }).catch((error) => {
      connectionPromise = null;
      throw error;
    });
    return connectionPromise;
  }

  async function runRequest(mode, operation) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NOTES, mode);
      const store = transaction.objectStore(STORE_NOTES);
      let request;
      try {
        request = operation(store);
      } catch (error) {
        reject(error);
        return;
      }
      let result;
      if (request) {
        request.onsuccess = () => { result = request.result; };
        request.onerror = () => reject(request.error || new Error('درخواست IndexedDB ناموفق بود.'));
      }
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error || new Error('تراکنش IndexedDB ناموفق بود.'));
      transaction.onabort = () => reject(transaction.error || new Error('تراکنش IndexedDB لغو شد.'));
    });
  }

  const notes = {
    async add(value) {
      if (!value || typeof value !== 'object') throw new TypeError('داده باید یک شیء باشد.');
      const id = await runRequest('readwrite', (store) => store.add({ ...value }));
      return id;
    },
    getAll() {
      return runRequest('readonly', (store) => store.getAll());
    },
    get(id) {
      return runRequest('readonly', (store) => store.get(id));
    },
    remove(id) {
      return runRequest('readwrite', (store) => store.delete(id));
    },
    clear() {
      return runRequest('readwrite', (store) => store.clear());
    }
  };

  global.DB = Object.freeze({ notes, open: openDatabase });
})(window);
