import { QURAN_FONTS } from '../data/quranFonts';
import { sha256HexFromBuffer } from './riwayatService';

const FONT_DB_NAME = 'QuranKarimFontsDB';
const FONT_DB_VERSION = 1;
const FONT_STORE = 'downloaded_fonts';
const loadedFamilies = new Set();

function openFontDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(FONT_DB_NAME, FONT_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(FONT_STORE)) {
        db.createObjectStore(FONT_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function fontIdbGet(key) {
  try {
    const db = await openFontDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(FONT_STORE, 'readonly');
      const req = tx.objectStore(FONT_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function fontIdbPut(key, value) {
  const db = await openFontDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(FONT_STORE, 'readwrite');
    const req = tx.objectStore(FONT_STORE).put(value, key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

async function registerFontFaceBinary(fontFamilyKey, arrayBuffer) {
  if (!fontFamilyKey || !arrayBuffer || typeof FontFace === 'undefined') return false;
  if (loadedFamilies.has(fontFamilyKey)) return true;
  const face = new FontFace(fontFamilyKey, arrayBuffer);
  const loaded = await face.load();
  document.fonts.add(loaded);
  loadedFamilies.add(fontFamilyKey);
  return true;
}

export async function restoreOfflineDownloadedFonts() {
  for (const f of QURAN_FONTS) {
    if (f.bundledOffline) continue;
    const saved = await fontIdbGet(f.fontFamilyKey);
    if (saved?.buffer) {
      try {
        await registerFontFaceBinary(f.fontFamilyKey, saved.buffer);
      } catch {
        // ignore broken cache
      }
    }
  }
}

export async function getDownloadedFontsStatusMap() {
  const map = {};
  for (const f of QURAN_FONTS) {
    if (f.bundledOffline) {
      map[f.id] = { downloaded: true, verified: true, percent: 100 };
    } else {
      const saved = await fontIdbGet(f.fontFamilyKey);
      const isOk = Boolean(saved?.buffer && saved?.verified);
      map[f.id] = {
        downloaded: isOk,
        verified: isOk,
        percent: isOk ? 100 : 0,
      };
    }
  }
  return map;
}

export async function downloadAndInstallQuranFont(fontDef, onProgress) {
  if (!fontDef || fontDef.bundledOffline || !fontDef.downloadUrl) {
    return { ok: true, alreadyCached: true };
  }

  // Never re-download fonts already saved & SHA-256 verified
  const existing = await fontIdbGet(fontDef.fontFamilyKey);
  if (existing?.buffer && existing?.verified) {
    await registerFontFaceBinary(fontDef.fontFamilyKey, existing.buffer);
    if (onProgress) onProgress(100);
    return { ok: true, alreadyCached: true };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const err = new Error('offline');
    err.code = 'offline';
    throw err;
  }

  const res = await fetch(fontDef.downloadUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const totalBytes = Number(res.headers.get('content-length') || fontDef.expectedBytes || 90000);
  const reader = res.body?.getReader?.();
  let u8;

  if (reader) {
    const chunks = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        if (onProgress) {
          onProgress(Math.min(99, Math.round((loaded * 100) / Math.max(loaded, totalBytes))));
        }
      }
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    u8 = merged;
  } else {
    u8 = new Uint8Array(await res.arrayBuffer());
  }

  const actualSha = await sha256HexFromBuffer(u8);
  if (fontDef.expectedSha256 && actualSha && actualSha !== fontDef.expectedSha256) {
    const integrityErr = new Error('font_sha256_mismatch');
    integrityErr.code = 'integrity_failed';
    throw integrityErr;
  }

  const ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  await registerFontFaceBinary(fontDef.fontFamilyKey, ab);
  await fontIdbPut(fontDef.fontFamilyKey, {
    fontFamilyKey: fontDef.fontFamilyKey,
    sha256: actualSha || fontDef.expectedSha256,
    bytes: u8.length,
    verified: true,
    buffer: ab,
  });

  if (onProgress) onProgress(100);
  return { ok: true, alreadyCached: false };
}
