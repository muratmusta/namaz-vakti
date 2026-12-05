/**
 * IndexedDB tabanlı kalıcı özel ezan sesi deposu.
 * Kullanıcının seçtiği .mp3/.wav/.ogg dosyasını tarayıcı ve Electron userData altında
 * uygulama kapatılıp açılsa bile kalıcı olarak saklar.
 */
const DB_NAME = 'namaz_vakti_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'custom_audio';
const PRIMARY_KEY = 'primary_adhan';

interface StoredAudioRecord {
  fileName: string;
  mimeType: string;
  data: ArrayBuffer;
  updatedAt: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB bu ortamda desteklenmiyor.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB açılamadı.'));
  });
}

export async function saveCustomAudioToDb(
  file: File,
): Promise<{ fileName: string; blobUrl: string }> {
  const arrayBuffer = await file.arrayBuffer();
  const mimeType = file.type || 'audio/mpeg';
  const record: StoredAudioRecord = {
    fileName: file.name,
    mimeType,
    data: arrayBuffer,
    updatedAt: Date.now(),
  };

  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record, PRIMARY_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Ses dosyası kaydedilemedi.'));
    });
  } finally {
    db.close();
  }

  const blob = new Blob([arrayBuffer], { type: mimeType });
  return {
    fileName: file.name,
    blobUrl: URL.createObjectURL(blob),
  };
}

export async function loadCustomAudioFromDb(): Promise<{
  fileName: string;
  blobUrl: string;
} | null> {
  try {
    const db = await openMediaDb();
    try {
      const record = await new Promise<StoredAudioRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PRIMARY_KEY);
        req.onsuccess = () => resolve(req.result as StoredAudioRecord | undefined);
        req.onerror = () => reject(req.error ?? new Error('Kayıtlı ses okunamadı.'));
      });

      if (!record || !(record.data instanceof ArrayBuffer)) {
        return null;
      }

      const blob = new Blob([record.data], { type: record.mimeType || 'audio/mpeg' });
      return {
        fileName: record.fileName,
        blobUrl: URL.createObjectURL(blob),
      };
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function clearCustomAudioFromDb(): Promise<void> {
  try {
    const db = await openMediaDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(PRIMARY_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Kayıtlı ses silinemedi.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Temizleme hatası uygulamanın akışını bozmamalı.
  }
}
