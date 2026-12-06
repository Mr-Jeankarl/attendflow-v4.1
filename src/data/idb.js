// Petit coffre clé-valeur dans IndexedDB (repli sur localStorage) pour le cache hors ligne.
const DB = 'mychord-cache';
const STORE = 'kv';
let opening;

const open = () => {
  if (!window.indexedDB) return Promise.reject(new Error('IndexedDB indisponible'));
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return opening;
};

const run = async (mode, fn) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error || new Error('Transaction IndexedDB échouée'));
    tx.onabort = () => reject(tx.error || new Error('Transaction IndexedDB annulée'));
  });
};

export const kvGet = async (key) => {
  try {
    const value = await run('readonly', s => s.get(key));
    if (value !== undefined) return value;
  } catch { /* repli localStorage ci-dessous */ }
  try { return JSON.parse(localStorage.getItem(`${DB}:${key}`)); } catch { return undefined; }
};
export const kvSet = async (key, value) => {
  try {
    await run('readwrite', s => s.put(value, key));
    try { localStorage.removeItem(`${DB}:${key}`); } catch { /* IndexedDB reste la source durable */ }
  } catch (indexedDbError) {
    try { localStorage.setItem(`${DB}:${key}`, JSON.stringify(value)); } catch (localStorageError) {
      const error = new Error('Impossible de sauvegarder les données hors ligne sur cet appareil.');
      error.cause = localStorageError || indexedDbError;
      throw error;
    }
  }
};
export const kvDel = async (key) => {
  try { await run('readwrite', s => s.delete(key)); } catch { /* repli ci-dessous */ }
  try { localStorage.removeItem(`${DB}:${key}`); } catch { /* suppression locale best-effort */ }
};
