import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Geolocation } from '@capacitor/geolocation';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export const isNativePlatform = () => Capacitor.isNativePlatform();

export const OAUTH_REDIRECT_URL = 'com.hamzaamirni.qurankarim://login-callback';

const BASE_FOLDER = 'QuranKarim';

export function sanitizeSegment(name, fallback = 'item') {
  const cleaned = String(name || fallback)
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function getReciterFolderPath(reciter) {
  const reciterName = sanitizeSegment(reciter?.name, `reciter_${reciter?.id || 'default'}`);
  return `${BASE_FOLDER}/${reciterName}`;
}

export function getSurahFileName(surah) {
  const padded = String(surah.id).padStart(3, '0');
  const surahName = sanitizeSegment(surah?.name, `surah_${surah.id}`);
  return `${padded}_${surahName}.mp3`;
}

export function getSurahRelativePath(reciter, surah) {
  return `${getReciterFolderPath(reciter)}/${getSurahFileName(surah)}`;
}

export function syncStatusBar(theme) {
  if (!isNativePlatform()) return;
  const isDark = theme === 'dark';
  requestAnimationFrame(() => {
    try {
      if (window.QuranAndroidSystem?.setDark) {
        window.QuranAndroidSystem.setDark(isDark);
      }
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({
        color: isDark ? '#07130f' : '#f7fbf9',
      }).catch(() => {});
    } catch {
      // Ignored on platforms/OS versions where status bar color is edge-to-edge managed
    }
  });
}

export async function shareTextContent({ title, text, url }) {
  if (isNativePlatform()) {
    try {
      await Share.share({ title, text, url, dialogTitle: title });
      return true;
    } catch {
      return false;
    }
  }
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return true;
    } catch {
      return false;
    }
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text || url || '');
    return true;
  }
  return false;
}

export async function shareCanvasDataUrl({ dataUrl, fileName = 'ayah_card.png', title = '', text = '' }) {
  if (!dataUrl) return false;
  if (isNativePlatform()) {
    try {
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const safeName = sanitizeSegment(fileName, 'ayah_card.png');
      const written = await Filesystem.writeFile({
        path: safeName,
        data: base64,
        directory: Directory.Cache,
      });
      await Share.share({
        title: title || 'بطاقة آية قرآنية',
        text,
        files: [written.uri],
      });
      return true;
    } catch {
      return shareTextContent({ title, text });
    }
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.click();
  return true;
}

export async function hideSplashScreen() {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if already hidden
  }
}

export function registerMobileListeners({ onBackButton, onAppUrlOpen }) {
  if (!isNativePlatform()) return () => {};

  const handles = [];

  if (onBackButton) {
    CapApp.addListener('backButton', ({ canGoBack }) => {
      onBackButton({ canGoBack, exitApp: () => CapApp.exitApp() });
    }).then((h) => handles.push(h));
  }

  if (onAppUrlOpen) {
    CapApp.addListener('appUrlOpen', (event) => {
      onAppUrlOpen(event.url);
    }).then((h) => handles.push(h));
  }

  return () => {
    handles.forEach((h) => h.remove());
  };
}

export async function getDeviceCoordinates() {
  if (!isNativePlatform()) {
    if (navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 7000,
            maximumAge: 120000,
          });
        });
        return pos.coords;
      } catch {
        try {
          const coarse = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: false,
              timeout: 10000,
              maximumAge: 600000,
            });
          });
          return coarse.coords;
        } catch {
          // Fall through to network geolocation fallback below
        }
      }
    }
  } else {
    try {
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        const req = await Geolocation.requestPermissions();
        if (req.location !== 'granted' && req.coarseLocation !== 'granted') {
          throw new Error('Location permission denied');
        }
      }
      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 7000,
          maximumAge: 120000,
        });
        if (pos?.coords) return pos.coords;
      } catch {
        const coarse = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 600000,
        });
        if (coarse?.coords) return coarse.coords;
      }
    } catch (nativeErr) {
      if (String(nativeErr?.message || '').toLowerCase().includes('denied')) {
        throw nativeErr;
      }
    }
  }

  // Last-resort HTTPS IP geolocation fallback so GPS indoors / disabled hardware never hard-fails when online
  const res = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=ar', {
    signal: AbortSignal.timeout(7000),
  });
  if (res.ok) {
    const info = await res.json();
    if (Number.isFinite(info?.latitude) && Number.isFinite(info?.longitude)) {
      return {
        latitude: info.latitude,
        longitude: info.longitude,
        approximateCity: info.city || info.locality || info.principalSubdivision || '',
      };
    }
  }
  throw new Error('Location unavailable');
}

export async function openExternalUrl(url) {
  if (isNativePlatform()) {
    try {
      await Browser.open({ url });
      return;
    } catch {
      // Fall through to window.open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function closeExternalBrowser() {
  if (!isNativePlatform()) return;
  try {
    await Browser.close();
  } catch {
    // Ignore if not open
  }
}

async function ensureStoragePermissions() {
  try {
    const perm = await Filesystem.checkPermissions();
    if (perm.publicStorage !== 'granted') {
      await Filesystem.requestPermissions();
    }
  } catch {
    // On Android 11+ scoped storage doesn't require publicStorage permission for app-created Documents
  }
}

export async function downloadSurahToFolder({ url, reciter, surah, skipIfExists = true }) {
  const fileName = getSurahFileName(surah);

  if (!isNativePlatform()) {
    const res = await fetch(url);
    const blob = await res.blob();
    const link = document.body.appendChild(document.createElement('a'));
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    document.body.removeChild(link);
    return { mode: 'web', skipped: false };
  }

  await ensureStoragePermissions();
  const relPath = getSurahRelativePath(reciter, surah);

  if (skipIfExists) {
    try {
      const stat = await Filesystem.stat({ path: relPath, directory: Directory.Documents });
      if (stat && stat.size > 1024) {
        const uriRes = await Filesystem.getUri({ path: relPath, directory: Directory.Documents });
        return {
          mode: 'documents',
          path: `Documents/${relPath}`,
          uri: uriRes.uri,
          playableSrc: Capacitor.convertFileSrc(uriRes.uri),
          skipped: true,
        };
      }
    } catch {
      // Not downloaded yet
    }
  }

  try {
    const result = await Filesystem.downloadFile({
      url,
      path: relPath,
      directory: Directory.Documents,
      recursive: true,
    });
    const uriRes = await Filesystem.getUri({ path: relPath, directory: Directory.Documents });
    return {
      mode: 'documents',
      path: result.path || `Documents/${relPath}`,
      uri: uriRes.uri,
      playableSrc: Capacitor.convertFileSrc(uriRes.uri),
      skipped: false,
    };
  } catch (err) {
    // Fallback to Cache + Share only for single manual downloads
    if (!skipIfExists) {
      const cacheResult = await Filesystem.downloadFile({
        url,
        path: fileName,
        directory: Directory.Cache,
        recursive: true,
      });
      if (cacheResult.path) {
        await Share.share({
          title: `سورة ${surah.name}`,
          files: [cacheResult.path],
          dialogTitle: 'حفظ أو مشاركة السورة',
        });
        return { mode: 'share', path: cacheResult.path, skipped: false };
      }
    }
    throw err;
  }
}

export function getPrivateReciterFolder(reciter) {
  const idPart = sanitizeSegment(reciter?.id, 'default');
  return `IslamicApp/Quran/Reciters/Reciter_${idPart}`;
}

export function getPrivateSurahPath(reciter, surah) {
  return `${getPrivateReciterFolder(reciter)}/${getSurahFileName(surah)}`;
}

export async function verifyAudioFileOnDisk(relPath, directory = Directory.Data) {
  if (!isNativePlatform() || !relPath) return null;
  try {
    const stat = await Filesystem.stat({ path: relPath, directory });
    if (stat && Number(stat.size || 0) > 4096) {
      const uriRes = await Filesystem.getUri({ path: relPath, directory });
      return {
        uri: uriRes.uri,
        playableSrc: Capacitor.convertFileSrc(uriRes.uri),
        sizeBytes: Number(stat.size),
        directory: directory === Directory.Data ? 'data' : 'documents',
        relPath,
      };
    }
    // Incomplete/corrupted tiny file: remove silently
    await Filesystem.deleteFile({ path: relPath, directory }).catch(() => {});
  } catch {
    // file absent
  }
  return null;
}

export async function downloadSurahToPrivateAppStorage({ url, reciter, surah }) {
  const fileName = getSurahFileName(surah);
  if (!isNativePlatform()) {
    // Web browser fallback using Cache Storage when supported
    if ('caches' in window) {
      const cache = await caches.open('qurankarim-audio-v1');
      const cachedMatch = await cache.match(url);
      if (cachedMatch) {
        const blob = await cachedMatch.blob();
        return { mode: 'cache', playableSrc: url, sizeBytes: blob.size || 0, skipped: true };
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const clone = response.clone();
      const blob = await response.blob();
      if (blob.size < 4096) throw new Error('corrupted_audio');
      await cache.put(url, clone);
      return { mode: 'cache', playableSrc: url, sizeBytes: blob.size, skipped: false };
    }
    const res = await fetch(url);
    const blob = await res.blob();
    return { mode: 'web', playableSrc: URL.createObjectURL(blob), sizeBytes: blob.size || 0, skipped: false };
  }

  const relPath = getPrivateSurahPath(reciter, surah);
  const existingPrivate = await verifyAudioFileOnDisk(relPath, Directory.Data);
  if (existingPrivate) {
    return {
      mode: 'data',
      path: existingPrivate.relPath,
      uri: existingPrivate.uri,
      playableSrc: existingPrivate.playableSrc,
      sizeBytes: existingPrivate.sizeBytes,
      skipped: true,
    };
  }

  const docRelPath = getSurahRelativePath(reciter, surah);
  const existingDoc = await verifyAudioFileOnDisk(docRelPath, Directory.Documents);
  if (existingDoc) {
    return {
      mode: 'documents',
      path: `Documents/${docRelPath}`,
      uri: existingDoc.uri,
      playableSrc: existingDoc.playableSrc,
      sizeBytes: existingDoc.sizeBytes,
      skipped: true,
    };
  }

  await Filesystem.mkdir({
    path: getPrivateReciterFolder(reciter),
    directory: Directory.Data,
    recursive: true,
  }).catch(() => {});

  await Filesystem.downloadFile({
    url,
    path: relPath,
    directory: Directory.Data,
    recursive: true,
  });

  const verified = await verifyAudioFileOnDisk(relPath, Directory.Data);
  if (!verified) {
    throw new Error('download_incomplete');
  }

  return {
    mode: 'data',
    path: verified.relPath,
    uri: verified.uri,
    playableSrc: verified.playableSrc,
    sizeBytes: verified.sizeBytes,
    fileName,
    skipped: false,
  };
}

export async function getPlayableAudioSource({ surah, reciter, onlineUrl }) {
  if (!reciter || !surah) {
    return { src: onlineUrl, isOffline: false };
  }

  if (!isNativePlatform()) {
    if ('caches' in window && onlineUrl) {
      try {
        const cache = await caches.open('qurankarim-audio-v1');
        const hit = await cache.match(onlineUrl);
        if (hit) {
          const blob = await hit.blob();
          return { src: URL.createObjectURL(blob), isOffline: true, localPath: 'BrowserCache' };
        }
      } catch {
        // ignore cache lookup errors
      }
    }
    return { src: onlineUrl, isOffline: false };
  }

  // 1. Check private IslamicApp storage first
  const privateRel = getPrivateSurahPath(reciter, surah);
  const privateVerified = await verifyAudioFileOnDisk(privateRel, Directory.Data);
  if (privateVerified) {
    return {
      src: privateVerified.playableSrc,
      nativeUri: privateVerified.uri,
      isOffline: true,
      localPath: privateVerified.relPath,
      sizeBytes: privateVerified.sizeBytes,
    };
  }

  // 2. Fallback check Documents/QuranKarim storage
  const relPath = getSurahRelativePath(reciter, surah);
  const docVerified = await verifyAudioFileOnDisk(relPath, Directory.Documents);
  if (docVerified) {
    return {
      src: docVerified.playableSrc,
      nativeUri: docVerified.uri,
      isOffline: true,
      localPath: `Documents/${docVerified.relPath}`,
      sizeBytes: docVerified.sizeBytes,
    };
  }

  return { src: onlineUrl, isOffline: false };
}

export async function listDownloadedSurahsForReciter(reciter) {
  if (!isNativePlatform() || !reciter) return [];
  const idSet = new Set();

  for (const [dir, folder] of [
    [Directory.Data, getPrivateReciterFolder(reciter)],
    [Directory.Documents, getReciterFolderPath(reciter)],
  ]) {
    try {
      const res = await Filesystem.readdir({ path: folder, directory: dir });
      for (const entry of res.files || []) {
        const name = typeof entry === 'string' ? entry : entry.name;
        const size = typeof entry === 'string' ? 5000 : Number(entry.size || 0);
        const match = /^(\d{3})(?:_.*)?\.mp3$/i.exec(name);
        if (match && size > 4096) {
          idSet.add(parseInt(match[1], 10));
        }
      }
    } catch {
      // folder absent
    }
  }

  return Array.from(idSet).sort((a, b) => a - b);
}

export async function deleteSingleSurahOfflineFile({ reciter, surah, sourceUrl }) {
  if (!isNativePlatform()) {
    if ('caches' in window && sourceUrl) {
      try {
        const cache = await caches.open('qurankarim-audio-v1');
        await cache.delete(sourceUrl);
      } catch {
        // ignore
      }
    }
    return;
  }

  if (reciter && surah) {
    await Filesystem.deleteFile({ path: getPrivateSurahPath(reciter, surah), directory: Directory.Data }).catch(() => {});
    await Filesystem.deleteFile({ path: getSurahRelativePath(reciter, surah), directory: Directory.Documents }).catch(() => {});
  }
}

export async function deleteReciterDownloads(reciter) {
  if (!isNativePlatform() || !reciter) return;
  await Filesystem.rmdir({ path: getPrivateReciterFolder(reciter), directory: Directory.Data, recursive: true }).catch(() => {});
  await Filesystem.rmdir({ path: getReciterFolderPath(reciter), directory: Directory.Documents, recursive: true }).catch(() => {});
}

export async function deleteAllPrivateAudioStorage() {
  if (!isNativePlatform()) {
    if ('caches' in window) {
      await caches.delete('qurankarim-audio-v1').catch(() => {});
    }
    return;
  }
  await Filesystem.rmdir({ path: 'IslamicApp/Quran/Reciters', directory: Directory.Data, recursive: true }).catch(() => {});
  await Filesystem.rmdir({ path: BASE_FOLDER, directory: Directory.Documents, recursive: true }).catch(() => {});
}

export async function writeAudioMetadataFile(metadata) {
  if (!isNativePlatform()) return;
  try {
    await Filesystem.mkdir({ path: 'IslamicApp/Metadata', directory: Directory.Data, recursive: true }).catch(() => {});
    await Filesystem.writeFile({
      path: 'IslamicApp/Metadata/downloaded_audio.json',
      directory: Directory.Data,
      data: JSON.stringify(metadata, null, 2),
      encoding: 'utf8',
    });
  } catch {
    // non-fatal
  }
}

export function updateMediaSession({
  surahName,
  reciterName,
  isPlaying,
  onPlay,
  onPause,
  onSeekBackward,
  onSeekForward,
  onPreviousTrack,
  onNextTrack,
}) {
  if (!('mediaSession' in navigator) || !surahName) return;

  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `سورة ${surahName}`,
      artist: reciterName || 'القرآن الكريم',
      album: 'تطبيق القرآن الكريم — الاستماع والتلاوة',
      artwork: [
        { src: '/favicon.png', sizes: '512x512', type: 'image/png' },
      ],
    });
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('play', onPlay);
    navigator.mediaSession.setActionHandler('pause', onPause);
    navigator.mediaSession.setActionHandler('seekbackward', onSeekBackward);
    navigator.mediaSession.setActionHandler('seekforward', onSeekForward);
    if (onPreviousTrack) navigator.mediaSession.setActionHandler('previoustrack', onPreviousTrack);
    if (onNextTrack) navigator.mediaSession.setActionHandler('nexttrack', onNextTrack);
  } catch {
    // Ignore unsupported MediaSession actions
  }
}
