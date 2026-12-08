import { supabase } from '../supabase';

const SYNC_PENDING_KEY = 'quran_cloud_sync_pending_v1';
const SYNC_LAST_AT_KEY = 'quran_cloud_sync_last_at_v1';
const SYNC_SCHEMA_FALLBACK_KEY = 'quran_cloud_sync_legacy_only_v1';
let isApplyingRemoteSync = false;
let storageHookInstalled = false;

// Exact user state keys persisted locally and synchronized with Supabase `user_data`
export const CLOUD_SYNC_KEYS = [
  'local_favorites',
  'favorite_ayahs',
  'lastRead',
  'lastReadBook',
  'reading_bookmarks',
  'reading_pinned_marks',
  'personal_notes',
  'khatmaPlan',
  'completedKhatmaDays',
  'ibadah_log',
  'activity_stats',
  'hifz_plans',
  'tasbih_target',
  'tasbih_totals',
  'tasbih_history',
  'calendar_reminders',
  'ramadan_fasting',
  'ramadan_last_ten',
  'completed_challenges_days',
  'favorite_hadiths',
  'favorite_prophets',
  'read_prophets',
  'favorite_names99',
  'quiz_history',
  'quran_ai_conversations_v1',
  'quran_ai_quiz_history_v1',
  'quran_ai_settings_v1',
  'quran_notif_prefs_v1',
  'quran_overlay_prefs_v1',
  'quran_adhan_prefs_v1',
  'city',
  'prayerMethod',
  'themeMode',
  'readingTheme',
  'readingFontSize',
  'readingFontFamily',
  'quran_selected_riwaya_v1',
  'quran_line_height_v1',
  'quran_text_contrast_v1',
  'language',
  'continuousPlay',
  'playbackPreference',
];

const ARRAY_UNION_KEYS = new Set([
  'local_favorites',
  'completedKhatmaDays',
  'ramadan_fasting',
  'ramadan_last_ten',
  'completed_challenges_days',
  'favorite_hadiths',
  'favorite_prophets',
  'read_prophets',
  'favorite_names99',
]);

const ID_ARRAY_KEYS = new Set([
  'reading_bookmarks',
  'personal_notes',
  'hifz_plans',
  'tasbih_history',
  'calendar_reminders',
  'quiz_history',
  'quran_ai_quiz_history_v1',
  'quran_ai_conversations_v1',
]);

function safeJsonParse(raw, fallback = null) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function collectLocalSyncSnapshot() {
  const data = {};
  for (const key of CLOUD_SYNC_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        data[key] = raw;
      }
    } catch {
      // ignore storage errors
    }
  }
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    keys: data,
  };
}

function mergeSerializedKey(key, localRaw, remoteRaw) {
  if (remoteRaw === undefined || remoteRaw === null) return localRaw;
  if (localRaw === undefined || localRaw === null) return remoteRaw;
  if (localRaw === remoteRaw) return localRaw;

  if (ARRAY_UNION_KEYS.has(key)) {
    const a = safeJsonParse(localRaw, []);
    const b = safeJsonParse(remoteRaw, []);
    if (Array.isArray(a) && Array.isArray(b)) {
      return JSON.stringify(Array.from(new Set([...a, ...b])));
    }
  }

  if (ID_ARRAY_KEYS.has(key)) {
    const a = safeJsonParse(localRaw, []);
    const b = safeJsonParse(remoteRaw, []);
    if (Array.isArray(a) && Array.isArray(b)) {
      const map = new Map();
      for (const item of [...b, ...a]) {
        const idKey =
          item?.id ??
          (item?.surahId !== undefined && item?.ayahNumber !== undefined
            ? `${item.surahId}:${item.ayahNumber}`
            : JSON.stringify(item));
        const existing = map.get(idKey);
        if (!existing) {
          map.set(idKey, item);
        } else if (Array.isArray(item?.messages) && Array.isArray(existing?.messages)) {
          map.set(idKey, item.messages.length >= existing.messages.length ? item : existing);
        }
      }
      return JSON.stringify(Array.from(map.values()).slice(0, 60));
    }
  }

  if (key === 'favorite_ayahs') {
    const a = safeJsonParse(localRaw, []);
    const b = safeJsonParse(remoteRaw, []);
    if (Array.isArray(a) && Array.isArray(b)) {
      const map = new Map();
      for (const item of [...b, ...a]) {
        map.set(`${item?.surahId}:${item?.ayahNumber}`, item);
      }
      return JSON.stringify(Array.from(map.values()));
    }
  }

  if (key === 'reading_pinned_marks' || key === 'tasbih_totals') {
    const a = safeJsonParse(localRaw, {});
    const b = safeJsonParse(remoteRaw, {});
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      const merged = { ...b };
      for (const [k, v] of Object.entries(a)) {
        if (key === 'tasbih_totals') {
          merged[k] = Math.max(Number(merged[k] || 0), Number(v || 0));
        } else {
          merged[k] = v;
        }
      }
      return JSON.stringify(merged);
    }
  }

  if (key === 'ibadah_log') {
    const a = safeJsonParse(localRaw, {});
    const b = safeJsonParse(remoteRaw, {});
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      const merged = { ...b };
      for (const [dayKey, dayObj] of Object.entries(a)) {
        merged[dayKey] = { ...(merged[dayKey] || {}), ...(dayObj || {}) };
      }
      return JSON.stringify(merged);
    }
  }

  if (key === 'activity_stats') {
    const a = safeJsonParse(localRaw, {});
    const b = safeJsonParse(remoteRaw, {});
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      return JSON.stringify({
        ...b,
        ...a,
        surahsOpened: Array.from(new Set([...(b.surahsOpened || []), ...(a.surahsOpened || [])])),
        readingDays: Array.from(new Set([...(b.readingDays || []), ...(a.readingDays || [])])),
        totalPagesRead: Math.max(Number(a.totalPagesRead || 0), Number(b.totalPagesRead || 0)),
        totalTasbih: Math.max(Number(a.totalTasbih || 0), Number(b.totalTasbih || 0)),
        adhkarToday: Math.max(Number(a.adhkarToday || 0), Number(b.adhkarToday || 0)),
        pagesToday: Math.max(Number(a.pagesToday || 0), Number(b.pagesToday || 0)),
      });
    }
  }

  // Scalar settings or lastRead: keep local when pending changes exist, otherwise caller picks direction
  return localRaw;
}

export function hasPendingCloudSync() {
  try {
    return localStorage.getItem(SYNC_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCloudSyncPending() {
  try {
    localStorage.setItem(SYNC_PENDING_KEY, '1');
  } catch {
    // ignore
  }
}

export function installLocalStorageSyncHook() {
  if (storageHookInstalled || typeof window === 'undefined' || !window.localStorage) return;
  storageHookInstalled = true;
  const syncKeySet = new Set(CLOUD_SYNC_KEYS);
  const originalSetItem = window.localStorage.setItem.bind(window.localStorage);

  window.localStorage.setItem = function patchedSetItem(key, value) {
    originalSetItem(key, value);
    if (!isApplyingRemoteSync && syncKeySet.has(key)) {
      markCloudSyncPending();
      window.dispatchEvent(new CustomEvent('quran-cloud-sync-dirty', { detail: { key } }));
    }
  };
}

export function clearCloudSyncPending() {
  try {
    localStorage.removeItem(SYNC_PENDING_KEY);
    localStorage.setItem(SYNC_LAST_AT_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}

export function getCloudSyncStatusInfo() {
  try {
    return {
      pending: localStorage.getItem(SYNC_PENDING_KEY) === '1',
      lastSyncedAt: localStorage.getItem(SYNC_LAST_AT_KEY) || '',
      needsSchemaUpgrade: localStorage.getItem(SYNC_SCHEMA_FALLBACK_KEY) === '1',
    };
  } catch {
    return { pending: false, lastSyncedAt: '', needsSchemaUpgrade: false };
  }
}

export async function pushCloudSyncState(user) {
  if (!user?.id) return { ok: false, reason: 'no_user' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    markCloudSyncPending();
    return { ok: false, reason: 'offline' };
  }

  const snapshot = collectLocalSyncSnapshot();
  const favs = safeJsonParse(snapshot.keys.local_favorites || '[]', []);
  const lastRead = safeJsonParse(snapshot.keys.lastRead || 'null', null);
  const aiConvs = safeJsonParse(snapshot.keys.quran_ai_conversations_v1 || '[]', []);

  try {
    const { error } = await supabase.from('user_data').upsert(
      {
        user_id: user.id,
        favorites: Array.isArray(favs) ? favs : [],
        last_read: lastRead,
        ai_conversations: Array.isArray(aiConvs) ? aiConvs.slice(0, 25) : [],
        app_state: snapshot,
        updated_at: snapshot.updatedAt,
      },
      { onConflict: 'user_id' }
    );

    if (!error) {
      localStorage.removeItem(SYNC_SCHEMA_FALLBACK_KEY);
      clearCloudSyncPending();
      return { ok: true, full: true };
    }

    // Fallback cleanly if `app_state` / `updated_at` columns were not added in Supabase SQL yet
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('column') || error.code === 'PGRST204') {
      localStorage.setItem(SYNC_SCHEMA_FALLBACK_KEY, '1');
      const { error: legacyErr } = await supabase.from('user_data').upsert(
        {
          user_id: user.id,
          favorites: Array.isArray(favs) ? favs : [],
          last_read: lastRead,
        },
        { onConflict: 'user_id' }
      );
      if (!legacyErr) {
        clearCloudSyncPending();
        return { ok: true, full: false };
      }
    }

    markCloudSyncPending();
    return { ok: false, reason: error.message || 'upsert_failed' };
  } catch {
    markCloudSyncPending();
    return { ok: false, reason: 'network_error' };
  }
}

export async function pullAndMergeCloudState(user) {
  if (!user?.id) return { ok: false, restored: {} };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, restored: {} };
  }

  const hadPendingLocalEdits = hasPendingCloudSync();

  try {
    const { data, error } = await supabase
      .from('user_data')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      return { ok: false, restored: {} };
    }

    if (!data) {
      // First time this user signs in on cloud: upload current local data immediately
      await pushCloudSyncState(user);
      return { ok: true, restored: {} };
    }

    const remoteKeys = data.app_state?.keys && typeof data.app_state.keys === 'object'
      ? { ...data.app_state.keys }
      : {};

    if (!remoteKeys.local_favorites && data.favorites) {
      remoteKeys.local_favorites = JSON.stringify(data.favorites);
    }
    if (!remoteKeys.lastRead && data.last_read) {
      remoteKeys.lastRead = JSON.stringify(data.last_read);
    }
    if (!remoteKeys.quran_ai_conversations_v1 && Array.isArray(data.ai_conversations)) {
      remoteKeys.quran_ai_conversations_v1 = JSON.stringify(data.ai_conversations);
    }

    const restored = {};
    isApplyingRemoteSync = true;
    try {
      for (const key of CLOUD_SYNC_KEYS) {
        const localRaw = localStorage.getItem(key);
        const remoteRaw = remoteKeys[key];
        if (remoteRaw === undefined && localRaw === null) continue;

        let chosenRaw;
        if (localRaw === null) {
          chosenRaw = remoteRaw;
        } else if (remoteRaw === undefined) {
          chosenRaw = localRaw;
        } else if (ARRAY_UNION_KEYS.has(key) || ID_ARRAY_KEYS.has(key) || ['favorite_ayahs', 'reading_pinned_marks', 'tasbih_totals', 'ibadah_log', 'activity_stats'].includes(key)) {
          chosenRaw = mergeSerializedKey(key, localRaw, remoteRaw);
        } else {
          // Scalar preference or lastRead: prefer remote unless local has unsynced offline edits
          chosenRaw = hadPendingLocalEdits ? localRaw : remoteRaw;
        }

        if (chosenRaw !== undefined && chosenRaw !== null && chosenRaw !== localRaw) {
          localStorage.setItem(key, chosenRaw);
          restored[key] = chosenRaw;
        }
      }
    } finally {
      isApplyingRemoteSync = false;
    }

    // Push merged result back up so both cloud and current device stay identical
    await pushCloudSyncState(user);
    return { ok: true, restored };
  } catch {
    return { ok: false, restored: {} };
  }
}
