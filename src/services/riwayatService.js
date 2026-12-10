import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { getAllRiwayat, getRiwayaById } from '../data/riwayatRegistry';
import { SURAH_META } from '../data/surahMeta';

const DB_NAME = 'QuranKarimRiwayatDB';
const DB_VERSION = 1;
const STORE_COMPLETE = 'riwayat_complete';
const STORE_PARTIAL = 'riwayat_partial';

const activeControllers = new Map();
const memorySurahsByRiwaya = new Map(); // `${riwayaId}` -> Map(surahId -> formattedSurah)

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_COMPLETE)) {
        db.createObjectStore(STORE_COMPLETE);
      }
      if (!db.objectStoreNames.contains(STORE_PARTIAL)) {
        db.createObjectStore(STORE_PARTIAL);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(storeName, key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPut(storeName, key, val) {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(val, key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(storeName, key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export async function sha256HexFromBuffer(uint8Array) {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const hashBuf = await crypto.subtle.digest('SHA-256', uint8Array);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return '';
}

function stripTrailingVerseNumber(rawText) {
  // KFGQPC JSON suffixes verse text with NBSP + Arabic-Indic digits (e.g. " ... ١")
  return String(rawText || '')
    .replace(/[\u00A0\s]+[\u0660-\u06690-9]+\s*$/g, '')
    .trim();
}

function buildSurahIndexFromKfgqpcArray(versesArray) {
  const map = new Map();
  for (const row of versesArray) {
    const surahId = Number(row.sura_no ?? row.sora ?? row.chapter);
    const ayahNum = Number(row.aya_no ?? row.verse);
    if (!surahId || !ayahNum) continue;
    if (!map.has(surahId)) {
      const meta = SURAH_META[String(surahId)];
      map.set(surahId, {
        revelationType: meta?.rev || 'Meccan',
        numberOfAyahs: 0,
        ayahs: [],
      });
    }
    const entry = map.get(surahId);
    entry.ayahs.push({
      number: Number(row.id || ayahNum),
      numberInSurah: ayahNum,
      surah_number: surahId,
      ayah_number: ayahNum,
      text: stripTrailingVerseNumber(row.aya_text ?? row.text),
      page: row.page ? Number(row.page) : null,
      jozz: row.jozz ? Number(row.jozz) : null,
    });
  }
  for (const [, val] of map) {
    val.ayahs.sort((a, b) => a.numberInSurah - b.numberInSurah);
    val.numberOfAyahs = val.ayahs.length;
  }
  return map;
}

async function saveNativeRiwayaFile(riwayaId, jsonString) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.mkdir({
      path: 'IslamicApp/Riwayat',
      directory: Directory.Data,
      recursive: true,
    }).catch(() => {});
    await Filesystem.writeFile({
      path: `IslamicApp/Riwayat/${riwayaId}.json`,
      data: jsonString,
      directory: Directory.Data,
      encoding: 'utf8',
    });
  } catch {
    // IndexedDB copy remains intact as primary offline store
  }
}

async function readNativeRiwayaFile(riwayaId) {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await Filesystem.readFile({
      path: `IslamicApp/Riwayat/${riwayaId}.json`,
      directory: Directory.Data,
      encoding: 'utf8',
    });
    return res?.data || null;
  } catch {
    return null;
  }
}

export async function getRiwayaDownloadStatus(riwayaId) {
  const def = getRiwayaById(riwayaId);
  if (def.bundledOffline && def.localUrl) {
    return {
      riwayaId,
      downloaded: true,
      verified: true,
      bundledOffline: true,
      paused: false,
      percent: 100,
      bytesLoaded: def.expectedBytes,
      totalBytes: def.expectedBytes,
      sha256: def.expectedSha256,
    };
  }
  const completed = await idbGet(STORE_COMPLETE, riwayaId);
  if (completed && completed.verified && Array.isArray(completed.verses)) {
    return {
      riwayaId,
      downloaded: true,
      verified: true,
      paused: false,
      percent: 100,
      bytesLoaded: completed.bytes || def.expectedBytes,
      totalBytes: completed.bytes || def.expectedBytes,
      sha256: completed.sha256 || def.expectedSha256,
    };
  }
  const partial = await idbGet(STORE_PARTIAL, riwayaId);
  if (partial && partial.receivedBytes > 0) {
    const total = partial.totalBytes || def.expectedBytes || 2800000;
    return {
      riwayaId,
      downloaded: false,
      verified: false,
      paused: !activeControllers.has(riwayaId),
      percent: Math.min(99, Math.round((partial.receivedBytes * 100) / total)),
      bytesLoaded: partial.receivedBytes,
      totalBytes: total,
      sha256: '',
    };
  }
  return {
    riwayaId,
    downloaded: false,
    verified: Boolean(def.bundledOffline),
    paused: false,
    percent: def.bundledOffline ? 100 : 0,
    bytesLoaded: 0,
    totalBytes: def.expectedBytes || 2800000,
    sha256: '',
  };
}

export async function getAllRiwayatStatuses() {
  const all = getAllRiwayat();
  const map = {};
  for (const r of all) {
    map[r.id] = await getRiwayaDownloadStatus(r.id);
  }
  return map;
}

export function pauseRiwayaDownload(riwayaId) {
  const ctrl = activeControllers.get(riwayaId);
  if (ctrl) {
    ctrl.abort();
    activeControllers.delete(riwayaId);
  }
}

function concatUint8Arrays(arrays) {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

export async function downloadRiwayaPackage(riwayaId, onProgress) {
  const def = getRiwayaById(riwayaId);
  if (!def?.dataUrl) throw new Error('invalid_riwaya');

  // Avoid re-downloading already verified Riwaya data
  const existing = await idbGet(STORE_COMPLETE, riwayaId);
  if (existing && existing.verified && Array.isArray(existing.verses)) {
    const status = await getRiwayaDownloadStatus(riwayaId);
    if (onProgress) onProgress({ ...status, downloading: false });
    return { ok: true, alreadyCached: true, status };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const err = new Error('offline');
    err.code = 'offline';
    throw err;
  }

  const prevPartial = await idbGet(STORE_PARTIAL, riwayaId);
  let chunks = Array.isArray(prevPartial?.chunks)
    ? prevPartial.chunks.map((c) => (c instanceof Uint8Array ? c : new Uint8Array(c)))
    : [];
  let receivedBytes = Number(prevPartial?.receivedBytes || 0);
  let totalBytes = Number(prevPartial?.totalBytes || def.expectedBytes || 2800000);

  const controller = new AbortController();
  activeControllers.set(riwayaId, controller);

  try {
    const headers = {};
    if (receivedBytes > 0) {
      headers.Range = `bytes=${receivedBytes}-`;
    }

    const res = await fetch(def.dataUrl, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!res.ok && res.status !== 206) {
      throw new Error(`HTTP ${res.status}`);
    }

    // If server ignored Range and returned full 200 stream, reset chunks cleanly
    if (res.status === 200) {
      chunks = [];
      receivedBytes = 0;
      const contentLen = Number(res.headers.get('content-length') || 0);
      totalBytes = contentLen > 0 ? contentLen : (def.expectedBytes || 2800000);
    } else if (res.status === 206) {
      const cr = res.headers.get('content-range') || '';
      const totalMatch = cr.match(/\/(\d+)/);
      if (totalMatch) {
        totalBytes = Number(totalMatch[1]);
      }
    }

    const reader = res.body?.getReader?.();
    if (reader) {
      let lastPersistBytes = receivedBytes;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.length > 0) {
          chunks.push(value);
          receivedBytes += value.length;
          const pct = Math.min(99, Math.round((receivedBytes * 100) / Math.max(receivedBytes, totalBytes)));
          if (onProgress) {
            onProgress({
              riwayaId,
              downloaded: false,
              verified: false,
              paused: false,
              downloading: true,
              percent: pct,
              bytesLoaded: receivedBytes,
              totalBytes: Math.max(receivedBytes, totalBytes),
            });
          }
          // Persist partial progress periodically (~180KB) for seamless resume across interruptions
          if (receivedBytes - lastPersistBytes >= 180000) {
            lastPersistBytes = receivedBytes;
            await idbPut(STORE_PARTIAL, riwayaId, {
              chunks: chunks.map((u) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)),
              receivedBytes,
              totalBytes: Math.max(receivedBytes, totalBytes),
            });
          }
        }
      }
    } else {
      const ab = await res.arrayBuffer();
      const u8 = new Uint8Array(ab);
      chunks = [u8];
      receivedBytes = u8.length;
    }

    const combined = concatUint8Arrays(chunks);
    const actualSha = await sha256HexFromBuffer(combined);

    if (def.expectedSha256 && actualSha && actualSha !== def.expectedSha256) {
      await idbDelete(STORE_PARTIAL, riwayaId);
      const integrityErr = new Error('sha256_mismatch');
      integrityErr.code = 'integrity_failed';
      throw integrityErr;
    }

    const decodedText = new TextDecoder('utf-8').decode(combined);
    const parsedVerses = JSON.parse(decodedText);
    if (!Array.isArray(parsedVerses) || parsedVerses.length < 6000) {
      const schemaErr = new Error('invalid_quran_schema');
      schemaErr.code = 'integrity_failed';
      throw schemaErr;
    }

    const surahMap = buildSurahIndexFromKfgqpcArray(parsedVerses);
    memorySurahsByRiwaya.set(riwayaId, surahMap);

    await idbPut(STORE_COMPLETE, riwayaId, {
      riwayaId,
      verified: true,
      sha256: actualSha || def.expectedSha256,
      bytes: combined.length,
      verseCount: parsedVerses.length,
      downloadedAt: new Date().toISOString(),
      verses: parsedVerses,
    });
    await idbDelete(STORE_PARTIAL, riwayaId);
    await saveNativeRiwayaFile(riwayaId, decodedText);

    const doneStatus = await getRiwayaDownloadStatus(riwayaId);
    if (onProgress) onProgress({ ...doneStatus, downloading: false });
    return { ok: true, alreadyCached: false, status: doneStatus };
  } catch (err) {
    if (err.name === 'AbortError') {
      // Save partial progress immediately when user pauses
      if (chunks.length > 0) {
        await idbPut(STORE_PARTIAL, riwayaId, {
          chunks: chunks.map((u) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)),
          receivedBytes,
          totalBytes: Math.max(receivedBytes, totalBytes),
        });
      }
      const pausedStatus = await getRiwayaDownloadStatus(riwayaId);
      if (onProgress) onProgress({ ...pausedStatus, paused: true, downloading: false });
      return { ok: false, paused: true, status: pausedStatus };
    }
    throw err;
  } finally {
    activeControllers.delete(riwayaId);
  }
}

export async function loadRiwayaSurahMap(riwayaId) {
  if (memorySurahsByRiwaya.has(riwayaId)) {
    return memorySurahsByRiwaya.get(riwayaId);
  }

  const def = getRiwayaById(riwayaId);
  if (def?.localUrl) {
    try {
      const res = await fetch(def.localUrl);
      if (res.ok) {
        const arr = await res.json();
        if (Array.isArray(arr) && arr.length >= 6000) {
          const map = buildSurahIndexFromKfgqpcArray(arr);
          memorySurahsByRiwaya.set(riwayaId, map);
          return map;
        }
      }
    } catch {
      // Fall through to IDB / native storage
    }
  }

  const stored = await idbGet(STORE_COMPLETE, riwayaId);
  if (stored && Array.isArray(stored.verses)) {
    const map = buildSurahIndexFromKfgqpcArray(stored.verses);
    memorySurahsByRiwaya.set(riwayaId, map);
    return map;
  }

  const nativeRaw = await readNativeRiwayaFile(riwayaId);
  if (nativeRaw) {
    try {
      const arr = JSON.parse(nativeRaw);
      if (Array.isArray(arr) && arr.length >= 6000) {
        const map = buildSurahIndexFromKfgqpcArray(arr);
        memorySurahsByRiwaya.set(riwayaId, map);
        return map;
      }
    } catch {
      // fall through
    }
  }

  return null;
}

export async function getSurahForRiwaya(riwayaId, surahId, onProgress) {
  const sId = Number(surahId);
  const def = getRiwayaById(riwayaId);

  // Check if full offline package for this exact Riwaya is already stored (strictly isolated by riwayaId!)
  let map = await loadRiwayaSurahMap(riwayaId);
  if (map && map.has(sId)) {
    return { surahData: map.get(sId), riwaya: def, offlineVerified: true };
  }

  // If online and not yet downloaded, download the verified Riwaya package cleanly once
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      await downloadRiwayaPackage(riwayaId, onProgress);
      map = await loadRiwayaSurahMap(riwayaId);
      if (map && map.has(sId)) {
        return { surahData: map.get(sId), riwaya: def, offlineVerified: true };
      }
    } catch {
      // Fall through only for bundled Hafs
    }
  }

  // Fallback ONLY for Hafs bundled `./data/quran.json` (never mix another riwaya's text into Warsh/Qalun!)
  if (riwayaId === 'hafs') {
    const res = await fetch('./data/quran.json');
    const json = await res.json();
    const found = json?.data?.surahs?.find((s) => Number(s.number) === sId);
    if (found) {
      return {
        riwaya: def,
        offlineVerified: false,
        surahData: {
          revelationType: found.revelationType,
          numberOfAyahs: found.ayahs.length,
          ayahs: found.ayahs.map((v) => ({
            number: v.number,
            numberInSurah: v.numberInSurah,
            surah_number: sId,
            ayah_number: v.numberInSurah,
            text: v.text,
            page: v.page || null,
            jozz: v.juz || null,
          })),
        },
      };
    }
  }

  const err = new Error('riwaya_offline_not_downloaded');
  err.code = 'riwaya_offline_not_downloaded';
  throw err;
}

import riwayaHafsMap from '../data/riwayaHafsMap.json';

export function getHafsAyahNumbersForRiwaya(riwayaId, surahId, ayahNumber) {
  const rId = String(riwayaId || 'warsh');
  const aNum = Number(ayahNumber);
  if (!aNum || rId === 'hafs') return [aNum];
  const mapped = riwayaHafsMap?.[rId]?.[String(surahId)]?.[String(aNum)];
  if (Array.isArray(mapped) && mapped.length > 0) return mapped.map(Number);
  if (Number.isFinite(Number(mapped)) && Number(mapped) > 0) return [Number(mapped)];
  return [aNum];
}

export function matchReciterForRiwaya(reciters, riwayaId, currentReciterId = null) {
  const def = getRiwayaById(riwayaId);
  const compatible = [];
  for (const rec of reciters || []) {
    const matchingMoshaf = (rec.moshaf || []).filter((m) =>
      def.rewayaIds.includes(Number(m.rewaya_id))
    );
    if (matchingMoshaf.length > 0) {
      // Pick the moshaf with highest surah_total for this Riwaya first!
      const sortedMoshaf = [...matchingMoshaf].sort(
        (a, b) => Number(b.surah_total || 0) - Number(a.surah_total || 0)
      );
      compatible.push({
        ...rec,
        moshaf: [sortedMoshaf[0], ...(rec.moshaf || []).filter((m) => m.id !== sortedMoshaf[0].id)],
        activeRewayaId: Number(sortedMoshaf[0].rewaya_id),
        activeMoshafName: sortedMoshaf[0].name,
      });
    }
  }

  if (compatible.length === 0) return { compatible: reciters || [], chosen: reciters?.[0] || null };

  // Keep user's current reciter ONLY if they genuinely recite the target Riwaya
  const keepCurrent = compatible.find((r) => Number(r.id) === Number(currentReciterId));
  if (keepCurrent) return { compatible, chosen: keepCurrent };

  // Otherwise pick the preferred flagship reciter for this Riwaya (e.g. Al-Kouchi for Warsh)
  for (const namePart of def.preferredReciterNames || []) {
    const pref = compatible.find((r) => r.name?.includes(namePart) && Number(r.moshaf?.[0]?.surah_total || 0) >= 110);
    if (pref) return { compatible, chosen: pref };
  }

  const fullQuran = compatible.find((r) => Number(r.moshaf?.[0]?.surah_total || 0) >= 114);
  return { compatible, chosen: fullQuran || compatible[0] };
}
