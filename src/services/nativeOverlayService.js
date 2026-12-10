export const OVERLAY_PREFS_KEY = 'quran_overlay_prefs_v1';
export const ADHAN_PREFS_KEY = 'quran_adhan_prefs_v1';

export const DEFAULT_OVERLAY_PHRASES = [
  'أستغفر الله العظيم الذي لا إله إلا هو الحي القيوم وأتوب إليه',
  'سبحان الله وبحمده، سبحان الله العظيم',
  'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير',
  'لا حول ولا قوة إلا بالله العلي العظيم',
  'اللهم صلِّ وسلِّم على نبينا محمد ﷺ',
];

export function loadOverlayPrefs() {
  const defaults = {
    enabled: false,
    mode: 'interval', // 'interval' | 'times'
    intervalMinutes: 30,
    times: ['09:00', '14:00', '20:00'],
    phrases: DEFAULT_OVERLAY_PHRASES,
  };
  try {
    const raw = JSON.parse(localStorage.getItem(OVERLAY_PREFS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      ...defaults,
      ...raw,
      intervalMinutes: Math.max(1, Number(raw.intervalMinutes) || 30),
      times: Array.isArray(raw.times) && raw.times.length > 0 ? raw.times : defaults.times,
      phrases: Array.isArray(raw.phrases) && raw.phrases.length > 0 ? raw.phrases : defaults.phrases,
    };
  } catch {
    return defaults;
  }
}

export function saveOverlayPrefs(prefs) {
  try {
    localStorage.setItem(OVERLAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
  syncNativeOverlaySchedule(prefs);
}

export function loadAdhanPrefs() {
  const defaults = {
    enabled: false,
    prayers: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
  };
  try {
    const raw = JSON.parse(localStorage.getItem(ADHAN_PREFS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return defaults;
    const migratedOff = localStorage.getItem('quran_adhan_default_off_v1');
    const explicitUser = localStorage.getItem('quran_adhan_explicit_v1');
    const merged = {
      ...defaults,
      ...raw,
      prayers: { ...defaults.prayers, ...(raw.prayers || {}) },
    };
    if (!migratedOff && !explicitUser) {
      merged.enabled = false;
      localStorage.setItem('quran_adhan_default_off_v1', '1');
      localStorage.setItem(ADHAN_PREFS_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveAdhanPrefs(prefs, prayerTimes = null, city = '') {
  try {
    localStorage.setItem(ADHAN_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
  syncNativeAdhanSchedule(prefs, prayerTimes, city);
}

export function canDrawNativeOverlays() {
  try {
    return Boolean(window.QuranAndroidOverlays?.canDrawOverlays?.());
  } catch {
    return false;
  }
}

export function requestNativeOverlayPermission() {
  try {
    window.QuranAndroidOverlays?.requestOverlayPermission?.();
  } catch {
    // ignore
  }
}

export function canScheduleNativeExactAlarms() {
  try {
    return Boolean(window.QuranAndroidOverlays?.canScheduleExactAlarms?.());
  } catch {
    return true;
  }
}

export function requestNativeExactAlarmPermission() {
  try {
    window.QuranAndroidOverlays?.requestExactAlarmPermission?.();
  } catch {
    // ignore
  }
}

export function syncNativeOverlaySchedule(prefs = loadOverlayPrefs()) {
  try {
    if (window.QuranAndroidOverlays?.configureOverlay) {
      window.QuranAndroidOverlays.configureOverlay(JSON.stringify(prefs));
    }
  } catch {
    // ignore outside native Android
  }
}

export function showNativeOverlayNow(dhikrText = '') {
  try {
    if (window.QuranAndroidOverlays?.showOverlayNow) {
      window.QuranAndroidOverlays.showOverlayNow(String(dhikrText || ''));
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function hideNativeOverlayNow() {
  try {
    window.QuranAndroidOverlays?.hideOverlayNow?.();
  } catch {
    // ignore
  }
}

export function getNativeOverlayTapCount() {
  try {
    return Number(window.QuranAndroidOverlays?.getOverlayTapCount?.() || 0);
  } catch {
    return 0;
  }
}

export function syncNativeAdhanSchedule(prefs = loadAdhanPrefs(), prayerTimes = null, city = '') {
  try {
    if (window.QuranAndroidOverlays?.configureAdhan) {
      const cached = prayerTimes || JSON.parse(localStorage.getItem('cached_prayers') || 'null')?.timings || null;
      const payload = {
        enabled: Boolean(prefs?.enabled),
        prayers: prefs?.prayers || { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
        timings: cached || {},
        city: city || localStorage.getItem('city') || '',
      };
      window.QuranAndroidOverlays.configureAdhan(JSON.stringify(payload));
    }
  } catch {
    // ignore outside native Android
  }
}

export function testNativeAdhanAlert(prayerName = 'صلاة المغرب', prayerTime = '', city = '') {
  try {
    if (window.QuranAndroidOverlays?.testAdhanAlert) {
      window.QuranAndroidOverlays.testAdhanAlert(prayerName, prayerTime, city);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function stopNativeAdhanNow() {
  try {
    window.QuranAndroidOverlays?.stopAdhanNow?.();
  } catch {
    // ignore
  }
}

export function isNativeAdhanPlaying() {
  try {
    return Boolean(window.QuranAndroidOverlays?.isAdhanPlaying?.());
  } catch {
    return false;
  }
}

export function canUseNativeFullScreenIntent() {
  try {
    if (window.QuranAndroidOverlays?.canUseFullScreenIntent) {
      return Boolean(window.QuranAndroidOverlays.canUseFullScreenIntent());
    }
    return true;
  } catch {
    return true;
  }
}

export function requestNativeFullScreenIntentPermission() {
  try {
    window.QuranAndroidOverlays?.requestFullScreenIntentPermission?.();
  } catch {
    // ignore
  }
}
