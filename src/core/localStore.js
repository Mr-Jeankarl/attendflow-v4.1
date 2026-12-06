/**
 * IndexedDB foundation for MyChord (initial scaffold).
 * Not yet connected to UI or remote sync.
 */
const DB_NAME = 'mychord-local';
const DB_VERSION = 1;
let dbPromise;

function openDB() {
  if (!window.indexedDB) return Promise.reject(new Error('IndexedDB indisponible'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('records')) {
        const s = db.createObjectStore('records', {keyPath:'id'});
        s.createIndex('entity','entity');
        s.createIndex('updatedAt','updatedAt');
      }
      if (!db.objectStoreNames.contains('outbox')) {
        const s = db.createObjectStore('outbox', {keyPath:'operationId'});
        s.createIndex('queuedAt','queuedAt');
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta',{keyPath:'key'});
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}
function tx(store, mode, action) {
  return openDB().then(db => new Promise((resolve,reject) => {
    const t=db.transaction(store,mode); let result;
    try { result=action(t.objectStore(store)); } catch(e){reject(e);return;}
    t.oncomplete=()=>resolve(result);
    t.onerror=()=>reject(t.error);
    t.onabort=()=>reject(t.error);
  }));
}
export function putRecord(record) {
  if(!record?.id || !record?.entity) throw new Error('Enregistrement incomplet');
  return tx('records','readwrite',s=>s.put({...record,updatedAt:record.updatedAt||new Date().toISOString(),syncState:record.syncState||'pending'}));
}
export function getRecord(id) {
  return openDB().then(db=>new Promise((resolve,reject)=>{
    const r=db.transaction('records','readonly').objectStore('records').get(id);
    r.onsuccess=()=>resolve(r.result||null); r.onerror=()=>reject(r.error);
  }));
}
export function listRecords(entity) {
  return openDB().then(db=>new Promise((resolve,reject)=>{
    const s=db.transaction('records','readonly').objectStore('records');
    const r=entity?s.index('entity').getAll(entity):s.getAll();
    r.onsuccess=()=>resolve(r.result||[]); r.onerror=()=>reject(r.error);
  }));
}
export function enqueueOperation(op) {
  if(!op?.operationId || !op?.entity || !op?.recordId || !op?.type) throw new Error('Opération incomplète');
  return tx('outbox','readwrite',s=>s.put({...op,queuedAt:op.queuedAt||new Date().toISOString(),attempts:op.attempts||0}));
}
export function listOutbox() {
  return openDB().then(db=>new Promise((resolve,reject)=>{
    const r=db.transaction('outbox','readonly').objectStore('outbox').getAll();
    r.onsuccess=()=>resolve((r.result||[]).sort((a,b)=>a.queuedAt.localeCompare(b.queuedAt))); r.onerror=()=>reject(r.error);
  }));
}
export function removeQueuedOperation(operationId) { return tx('outbox','readwrite',s=>s.delete(operationId)); }
export function setMeta(key,value) { if(!key) throw new Error('Clé requise'); return tx('meta','readwrite',s=>s.put({key,value})); }
export function getMeta(key) {
  return openDB().then(db=>new Promise((resolve,reject)=>{
    const r=db.transaction('meta','readonly').objectStore('meta').get(key);
    r.onsuccess=()=>resolve(r.result?.value??null); r.onerror=()=>reject(r.error);
  }));
}
export async function closeLocalDB(){ if(dbPromise){const db=await dbPromise;db.close();dbPromise=null;} }
