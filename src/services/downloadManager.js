import {
  downloadSurahToPrivateAppStorage,
  verifyAudioFileOnDisk,
  deleteSingleSurahOfflineFile,
  deleteReciterDownloads,
  deleteAllPrivateAudioStorage,
  writeAudioMetadataFile,
  isNativePlatform,
} from '../mobile';
import { Directory } from '@capacitor/filesystem';

const AUDIO_META_KEY = 'quran_downloaded_audio_meta_v1';
const DOWNLOAD_SETTINGS_KEY = 'quran_download_settings_v1';

export function getDefaultDownloadSettings() {
  return {
    autoDownloadOnPlay: true,
    wifiOnly: true,
    allowMobileData: false,
    chargingOnly: false,
    maxConcurrent: 1,
    preferredReciterIds: [],
  };
}

export function loadDownloadSettings() {
  const defaults = getDefaultDownloadSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(DOWNLOAD_SETTINGS_KEY) || '{}');
    return { ...defaults, ...raw };
  } catch {
    return defaults;
  }
}

export function saveDownloadSettings(settings) {
  try {
    localStorage.setItem(DOWNLOAD_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadAudioMetadataIndex() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_META_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export async function saveAudioMetadataIndex(entries) {
  try {
    localStorage.setItem(AUDIO_META_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
  await writeAudioMetadataFile({ updatedAt: new Date().toISOString(), items: entries });
}

export function makeAudioEntryKey(reciterId, surahId) {
  return `${reciterId}_${surahId}`;
}

export async function canAutoDownloadNow(settings) {
  if (typeof navigator === 'undefined') return false;
  if (navigator.onLine === false) return false;
  if (!settings.autoDownloadOnPlay) return false;

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && settings.wifiOnly && !settings.allowMobileData) {
    if (conn.type === 'cellular') return false;
  }

  if (settings.chargingOnly && typeof navigator.getBattery === 'function') {
    try {
      const bat = await navigator.getBattery();
      if (bat && bat.charging === false) return false;
    } catch {
      // ignore if battery API restricted
    }
  }

  return true;
}

export async function verifyAndPruneMetadataIndex() {
  const index = loadAudioMetadataIndex();
  if (!isNativePlatform()) return index;

  const verifiedList = [];
  for (const entry of index) {
    if (entry.status !== 'completed' || !entry.relativePath) continue;
    const dir = entry.directory === 'documents' ? Directory.Documents : Directory.Data;
    const ok = await verifyAudioFileOnDisk(entry.relativePath, dir);
    if (ok) {
      verifiedList.push({ ...entry, sizeBytes: ok.sizeBytes });
    }
  }
  if (verifiedList.length !== index.length) {
    await saveAudioMetadataIndex(verifiedList);
  }
  return verifiedList;
}

export function upsertMetadataEntry(currentList, newEntry) {
  const key = makeAudioEntryKey(newEntry.reciterId, newEntry.surahId);
  const filtered = currentList.filter((item) => makeAudioEntryKey(item.reciterId, item.surahId) !== key);
  const next = [newEntry, ...filtered];
  saveAudioMetadataIndex(next);
  return next;
}

export async function executeManagedDownload({ url, reciter, surah, durationSec = 0 }) {
  const result = await downloadSurahToPrivateAppStorage({ url, reciter, surah });
  const entry = {
    key: makeAudioEntryKey(reciter.id, surah.id),
    surahId: surah.id,
    surahName: surah.name,
    reciterId: reciter.id,
    reciterName: reciter.name,
    relativePath: result.path || '',
    directory: result.mode || 'data',
    sizeBytes: Number(result.sizeBytes || 0),
    durationSec: Number(durationSec || 0),
    downloadedAt: new Date().toISOString(),
    status: 'completed',
    sourceUrl: url,
  };
  const next = upsertMetadataEntry(loadAudioMetadataIndex(), entry);
  return { entry, index: next, skipped: Boolean(result.skipped), playableSrc: result.playableSrc };
}

export async function removeDownloadedEntry(entry) {
  await deleteSingleSurahOfflineFile({
    reciter: { id: entry.reciterId, name: entry.reciterName },
    surah: { id: entry.surahId, name: entry.surahName },
    sourceUrl: entry.sourceUrl,
  });
  const current = loadAudioMetadataIndex();
  const next = current.filter(
    (x) => !(Number(x.reciterId) === Number(entry.reciterId) && Number(x.surahId) === Number(entry.surahId))
  );
  await saveAudioMetadataIndex(next);
  try {
    const key = `downloaded_ids_${entry.reciterId}`;
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) {
      localStorage.setItem(key, JSON.stringify(saved.filter((id) => Number(id) !== Number(entry.surahId))));
    }
  } catch { /* ignore */ }
  return next;
}

export async function removeReciterEntries(reciter) {
  await deleteReciterDownloads(reciter);
  const current = loadAudioMetadataIndex();
  const next = current.filter((x) => Number(x.reciterId) !== Number(reciter.id));
  await saveAudioMetadataIndex(next);
  try {
    localStorage.removeItem(`downloaded_ids_${reciter.id}`);
  } catch { /* ignore */ }
  return next;
}

export async function clearAllOfflineDownloads() {
  await deleteAllPrivateAudioStorage();
  await saveAudioMetadataIndex([]);
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('downloaded_ids_'))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
  return [];
}

export function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
