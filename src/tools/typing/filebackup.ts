// Backup file kept up to date by the browser (File System Access API, Chrome and Edge on desktop).
// The handle lives in IndexedDB so it survives a reload. Every failure resolves quietly: the in-browser store stays the source of truth.

export interface BackupHandle {
  name: string;
  createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }>;
  queryPermission?(o: { mode: 'readwrite' }): Promise<string>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<string>;
}

const DB = 'galuin-typing-file', STORE = 'kv', KEY = 'handle';

export const fileBackupSupported = () => typeof window !== 'undefined' && typeof (window as any).showSaveFilePicker === 'function' && typeof indexedDB !== 'undefined';

/** Opens the save picker once. Null when cancelled or unsupported. */
export async function pickBackupFile(): Promise<BackupHandle | null> {
  if (!fileBackupSupported()) return null;
  try {
    return await (window as any).showSaveFilePicker({ suggestedName: 'galuin-typing.json', types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] });
  } catch { return null; }
}

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve((req.result ?? null) as T | null); };
      tx.onerror = tx.onabort = () => { db.close(); resolve(null); };
    } catch { db.close(); resolve(null); }
  });
}

export const saveHandle = async (h: BackupHandle): Promise<void> => { await idb('readwrite', (s) => s.put(h, KEY)); };
export const loadHandle = (): Promise<BackupHandle | null> => (typeof indexedDB === 'undefined' ? Promise.resolve(null) : idb<BackupHandle>('readonly', (s) => s.get(KEY)));
export const forgetHandle = async (): Promise<void> => { if (typeof indexedDB !== 'undefined') await idb('readwrite', (s) => s.delete(KEY)); };

/** Whether the file can be written now. With `ask` the browser may show its permission prompt, which needs a click. */
export async function canWrite(h: BackupHandle, ask: boolean): Promise<boolean> {
  try {
    const o = { mode: 'readwrite' } as const;
    if (!h.queryPermission) return true;
    if ((await h.queryPermission(o)) === 'granted') return true;
    return ask && !!h.requestPermission && (await h.requestPermission(o)) === 'granted';
  } catch { return false; }
}

/** False on any failure (file deleted, permission gone, disk full). Never throws. */
export async function writeBackup(h: BackupHandle, text: string): Promise<boolean> {
  try {
    const w = await h.createWritable();
    await w.write(text);
    await w.close();
    return true;
  } catch { return false; }
}
