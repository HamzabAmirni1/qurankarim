import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { supabase } from '../supabase';
import {
  ACTION_TYPE_OPEN_SNOOZE,
  ensureNotificationChannelsAndActions,
  getChannelIdForPrefs,
  loadNotificationPrefs,
} from '../notifications/notificationEngine';

export const CURRENT_APK_VERSION_CODE = 11;
export const CURRENT_APK_VERSION_NAME = '4.1';
export const EXPECTED_SIGNING_CERT_SHA256 = '7df8ef84e0ae3aeca98fe09356b683224ede021faf452590dc9a0d97380aac75';
export const ADMIN_EMAIL = 'hamzaamirni451@gmail.com';
export const DEFAULT_APPS_UPDATE_URL = 'https://hamzaamirni.netlify.app/#apps';
export const DIRECT_APK_DOWNLOAD_URL = 'https://qurankarimapp.netlify.app/QuranKarim.apk';
const REMOTE_CONFIG_URL = 'https://qurankarimapp.netlify.app/app-config.json';
const SEEN_BROADCASTS_KEY = 'quran_seen_broadcasts_v1';
const NOTIFIED_BROADCASTS_KEY = 'quran_notified_broadcasts_v1';
const NOTIFIED_VERSION_KEY = 'quran_notified_update_ver_v1';

// In-memory dismissed versions for the current app launch only (resets on next app launch)
const dismissedUpdateVersionsThisSession = new Set();
let cachedEffectiveVersionInfo = null;

export function dismissUpdateForSession(versionCode) {
  if (versionCode !== undefined && versionCode !== null) {
    dismissedUpdateVersionsThisSession.add(Number(versionCode));
  }
}

export function isUpdateDismissedForSession(versionCode) {
  return dismissedUpdateVersionsThisSession.has(Number(versionCode));
}

export function compareVersionNames(a, b) {
  const cleanA = String(a || '').replace(/[^0-9.]/g, '');
  const cleanB = String(b || '').replace(/[^0-9.]/g, '');
  if (!cleanA || !cleanB) return 0;
  const pa = cleanA.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = cleanB.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function getEffectiveApkVersionInfo() {
  if (cachedEffectiveVersionInfo !== null) return cachedEffectiveVersionInfo;
  let code = CURRENT_APK_VERSION_CODE;
  let name = CURRENT_APK_VERSION_NAME;
  if (Capacitor.isNativePlatform()) {
    try {
      const info = await CapApp.getInfo();
      const nativeBuild = Number(info?.build || 0);
      if (Number.isFinite(nativeBuild) && nativeBuild > code) {
        code = nativeBuild;
      }
      if (info?.version && compareVersionNames(info.version, name) > 0) {
        name = String(info.version).trim();
      }
    } catch {
      // ignore if App.getInfo unavailable
    }
  }
  cachedEffectiveVersionInfo = { code, name };
  return cachedEffectiveVersionInfo;
}

export async function getEffectiveApkVersionCode() {
  const info = await getEffectiveApkVersionInfo();
  return info.code;
}

export function getOrCreateClientId() {
  try {
    let cid = localStorage.getItem('quran_client_id');
    if (!cid) {
      cid = `qk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('quran_client_id', cid);
    }
    return cid;
  } catch {
    return 'mobile-user';
  }
}

export const SUPABASE_BROADCAST_SQL = `create table if not exists public.app_broadcasts (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  body text not null,
  kind text default 'broadcast',
  version_code integer default 5,
  version_name text default '3.2',
  apk_url text default 'https://hamzaamirni.netlify.app/#apps',
  force_update boolean default false,
  min_supported_version integer default 1,
  min_android_sdk integer default 26,
  file_size_bytes bigint default 0,
  sha256 text,
  signing_cert_sha256 text,
  release_date text,
  target_section text default 'home',
  target_email text,
  target_client_id text,
  target_label text,
  active boolean default true,
  created_at timestamptz default now()
);
alter table public.app_broadcasts add column if not exists min_supported_version integer default 1;
alter table public.app_broadcasts add column if not exists min_android_sdk integer default 26;
alter table public.app_broadcasts add column if not exists file_size_bytes bigint default 0;
alter table public.app_broadcasts add column if not exists sha256 text;
alter table public.app_broadcasts add column if not exists signing_cert_sha256 text;
alter table public.app_broadcasts add column if not exists release_date text;
alter table public.app_broadcasts add column if not exists target_email text;
alter table public.app_broadcasts add column if not exists target_client_id text;
alter table public.app_broadcasts add column if not exists target_label text;
alter table public.app_broadcasts enable row level security;
drop policy if exists "Anyone can read active broadcasts" on public.app_broadcasts;
create policy "Anyone can read active broadcasts" on public.app_broadcasts for select using (active = true);
drop policy if exists "Admin insert broadcasts" on public.app_broadcasts;
create policy "Admin insert broadcasts" on public.app_broadcasts for insert with check (auth.jwt() ->> 'email' = '${ADMIN_EMAIL}');
drop policy if exists "Admin update broadcasts" on public.app_broadcasts;
create policy "Admin update broadcasts" on public.app_broadcasts for update using (auth.jwt() ->> 'email' = '${ADMIN_EMAIL}');
drop policy if exists "Admin delete broadcasts" on public.app_broadcasts;
create policy "Admin delete broadcasts" on public.app_broadcasts for delete using (auth.jwt() ->> 'email' = '${ADMIN_EMAIL}');

create table if not exists public.app_users (
  client_id text primary key,
  user_id uuid,
  email text,
  full_name text,
  city text,
  app_version text,
  last_seen timestamptz default now(),
  created_at timestamptz default now()
);
alter table public.app_users enable row level security;
drop policy if exists "Users can register presence" on public.app_users;
create policy "Users can register presence" on public.app_users for insert with check (true);
drop policy if exists "Users can update presence" on public.app_users;
create policy "Users can update presence" on public.app_users for update using (true);
drop policy if exists "Admin read app users" on public.app_users;
create policy "Admin read app users" on public.app_users for select using (auth.jwt() ->> 'email' = '${ADMIN_EMAIL}');

create or replace function public.upsert_app_presence(
  p_client_id text,
  p_user_id uuid default null,
  p_email text default null,
  p_full_name text default null,
  p_city text default null,
  p_app_version text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.app_users (client_id, user_id, email, full_name, city, app_version, last_seen, created_at)
  values (p_client_id, p_user_id, p_email, p_full_name, p_city, p_app_version, now(), now())
  on conflict (client_id) do update set
    user_id = coalesce(excluded.user_id, public.app_users.user_id),
    email = coalesce(excluded.email, public.app_users.email),
    full_name = coalesce(excluded.full_name, public.app_users.full_name),
    city = coalesce(excluded.city, public.app_users.city),
    app_version = coalesce(excluded.app_version, public.app_users.app_version),
    last_seen = now();
end;
$$;
grant execute on function public.upsert_app_presence(text, uuid, text, text, text, text) to anon, authenticated;

create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  favorites jsonb default '[]'::jsonb,
  last_read jsonb,
  ai_conversations jsonb default '[]'::jsonb,
  app_state jsonb,
  updated_at timestamptz default now()
);
alter table public.user_data add column if not exists ai_conversations jsonb default '[]'::jsonb;
alter table public.user_data add column if not exists app_state jsonb;
alter table public.user_data add column if not exists updated_at timestamptz default now();
alter table public.user_data enable row level security;
drop policy if exists "Users read own data" on public.user_data;
create policy "Users read own data" on public.user_data for select using (auth.uid() = user_id);
drop policy if exists "Users insert own data" on public.user_data;
create policy "Users insert own data" on public.user_data for insert with check (auth.uid() = user_id);
drop policy if exists "Users update own data" on public.user_data;
create policy "Users update own data" on public.user_data for update using (auth.uid() = user_id);`;

function getStoredIdList(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function addStoredId(key, id) {
  if (!id) return;
  const list = getStoredIdList(key);
  if (!list.includes(id)) {
    try {
      localStorage.setItem(key, JSON.stringify([id, ...list].slice(0, 60)));
    } catch {
      // ignore
    }
  }
}

export function markBroadcastSeen(id) {
  addStoredId(SEEN_BROADCASTS_KEY, id);
}

function wasBroadcastNotified(id) {
  return getStoredIdList(NOTIFIED_BROADCASTS_KEY).includes(id);
}

function markBroadcastNotified(id) {
  addStoredId(NOTIFIED_BROADCASTS_KEY, id);
}

async function fireImmediateSystemNotification({ title, body, section = 'home', tagId = 950001 }) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const prefs = loadNotificationPrefs();
    await ensureNotificationChannelsAndActions(prefs);
    const channelId = getChannelIdForPrefs('quran', prefs);
    const sound = !prefs.soundEnabled || prefs.soundChoice === 'silent' ? undefined : `${prefs.soundChoice}.wav`;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: tagId,
          title,
          body,
          largeBody: body,
          summaryText: 'إشعار تطبيق القرآن الكريم',
          channelId,
          smallIcon: 'ic_stat_quran',
          iconColor: '#047857',
          actionTypeId: ACTION_TYPE_OPEN_SNOOZE,
          foreground: true,
          isExactNotification: true,
          ...(sound ? { sound } : {}),
          extra: { section, title, body },
          schedule: { at: new Date(Date.now() + 1200), allowWhileIdle: true },
        },
      ],
    });
  } catch {
    // non-fatal
  }
}

export async function trackAppUserPresence({ user = null, city = '' } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const clientId = getOrCreateClientId();
  const platformTag = Capacitor.isNativePlatform() ? 'APK' : 'Web';
  const versionLabel = `${CURRENT_APK_VERSION_NAME} (${platformTag})`;
  const userId = user?.id || null;
  const email = user?.email || null;
  const fullName = user?.user_metadata?.full_name || user?.user_metadata?.name || null;
  const cleanCity = city || null;

  const payload = {
    client_id: clientId,
    user_id: userId,
    email,
    full_name: fullName,
    city: cleanCity,
    app_version: versionLabel,
    last_seen: new Date().toISOString(),
  };

  try {
    // 1. Prefer SECURITY DEFINER RPC so guest devices update reliably on repeat visits despite strict SELECT RLS
    const { error: rpcErr } = await supabase.rpc('upsert_app_presence', {
      p_client_id: clientId,
      p_user_id: userId,
      p_email: email,
      p_full_name: fullName,
      p_city: cleanCity,
      p_app_version: versionLabel,
    });
    if (!rpcErr) return;

    // 2. Fallback to direct upsert / insert if RPC has not been installed yet
    const { error: upsertErr } = await supabase
      .from('app_users')
      .upsert(payload, { onConflict: 'client_id' });
    if (upsertErr) {
      await supabase.from('app_users').insert(payload).catch(() => {});
    }
  } catch {
    // Table may not exist yet in Supabase; fail silently without blocking offline/startup
  }
}

export async function fetchAdminUsersStats() {
  const { data, count, error } = await supabase
    .from('app_users')
    .select('*', { count: 'exact' })
    .order('last_seen', { ascending: false })
    .limit(1000);

  if (error) throw error;
  const list = Array.isArray(data) ? data : [];
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const signedInCount = list.filter((u) => Boolean(u.email)).length;
  const guestCount = list.filter((u) => !u.email).length;
  const todayActiveCount = list.filter((u) => String(u.last_seen || '').startsWith(todayPrefix)).length;

  return {
    totalCount: typeof count === 'number' ? count : list.length,
    signedInCount,
    guestCount,
    todayActiveCount,
    users: list,
  };
}

function matchesTargetAudience(row, userEmail, clientId) {
  const tEmail = row.target_email ? String(row.target_email).trim().toLowerCase() : '';
  const tClient = row.target_client_id ? String(row.target_client_id).trim() : '';
  if (!tEmail && !tClient) return true; // Global broadcast
  if (tEmail && userEmail && tEmail === userEmail) return true;
  if (tClient && clientId && tClient === clientId) return true;
  return false;
}

export async function checkRemoteUpdatesAndBroadcasts({ user = null } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { updateInfo: null, announcement: null };
  }

  let updateInfo = null;
  let announcement = null;
  const seenIds = getStoredIdList(SEEN_BROADCASTS_KEY);
  const userEmail = user?.email ? user.email.trim().toLowerCase() : '';
  const clientId = getOrCreateClientId();
  const { code: effectiveVersionCode, name: effectiveVersionName } = await getEffectiveApkVersionInfo();
  const isNative = Capacitor.isNativePlatform();

  const isStrictlyNewerRelease = (remoteCode, remoteName) => {
    const rCode = Number(remoteCode || 0);
    if (!Number.isFinite(rCode) || rCode <= effectiveVersionCode) return false;
    const cleanRemote = String(remoteName || '').trim();
    if (cleanRemote && /[0-9]/.test(cleanRemote)) {
      return compareVersionNames(cleanRemote, effectiveVersionName) > 0;
    }
    return true;
  };

  // 1. Check Supabase `app_broadcasts` table (supports global + targeted user notifications)
  try {
    const { data, error } = await supabase
      .from('app_broadcasts')
      .select('*')
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(15);

    if (!error && Array.isArray(data) && data.length > 0) {
      for (const row of data) {
        if (!matchesTargetAudience(row, userEmail, clientId)) continue;

        if (
          isNative &&
          row.kind === 'update' &&
          isStrictlyNewerRelease(row.version_code, row.version_name) &&
          !updateInfo
        ) {
          const minSupported = Number(row.min_supported_version || 1);
          const isForce = Boolean(row.force_update) || effectiveVersionCode < minSupported;
          updateInfo = {
            versionCode: Number(row.version_code),
            versionName: row.version_name || 'جديد',
            currentVersionCode: effectiveVersionCode,
            currentVersionName: effectiveVersionName,
            releaseNotes: row.body || '',
            title: row.title || 'يتوفر تحديث جديد لتطبيق القرآن الكريم',
            apkDownloadUrl: row.apk_url || DIRECT_APK_DOWNLOAD_URL,
            fileSizeBytes: Number(row.file_size_bytes || 0),
            sha256: row.sha256 || '',
            signingCertSha256: row.signing_cert_sha256 || EXPECTED_SIGNING_CERT_SHA256,
            minAndroidSdk: Number(row.min_android_sdk || 26),
            minSupportedVersion: minSupported,
            releaseDate: row.release_date || String(row.created_at || '').slice(0, 10),
            forceUpdate: isForce,
          };
        } else if (row.kind !== 'update' && !announcement && !seenIds.includes(row.id)) {
          announcement = {
            id: row.id,
            title: row.title,
            body: row.body,
            section: row.target_section || 'home',
            createdAt: row.created_at,
            isTargeted: Boolean(row.target_email || row.target_client_id),
          };
        }
      }
    }
  } catch {
    // Table may not be created yet; fall back cleanly to Netlify app-config.json
  }

  // 2. Check Netlify static `app-config.json` fallback
  try {
    const res = await fetch(`${REMOTE_CONFIG_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const cfg = await res.json();
      if (
        isNative &&
        !updateInfo &&
        cfg.active !== false &&
        isStrictlyNewerRelease(cfg.latestVersionCode, cfg.latestVersionName)
      ) {
        const minSupported = Number(cfg.minSupportedVersionCode || 1);
        const isForce = Boolean(cfg.forceUpdate) || effectiveVersionCode < minSupported;
        updateInfo = {
          versionCode: Number(cfg.latestVersionCode),
          versionName: cfg.latestVersionName || 'جديد',
          currentVersionCode: effectiveVersionCode,
          currentVersionName: effectiveVersionName,
          releaseNotes: cfg.releaseNotes || '',
          title: 'يتوفر تحديث جديد لتطبيق القرآن الكريم',
          apkDownloadUrl: cfg.apkDownloadUrl || DIRECT_APK_DOWNLOAD_URL,
          fileSizeBytes: Number(cfg.apkSizeBytes || 0),
          sha256: cfg.sha256 || '',
          signingCertSha256: cfg.signingCertSha256 || EXPECTED_SIGNING_CERT_SHA256,
          minAndroidSdk: Number(cfg.minAndroidSdk || 26),
          minSupportedVersion: minSupported,
          releaseDate: cfg.releaseDate || '',
          forceUpdate: isForce,
        };
      }
      if (!announcement && cfg.broadcast?.active && cfg.broadcast?.id && !seenIds.includes(cfg.broadcast.id)) {
        announcement = {
          id: cfg.broadcast.id,
          title: cfg.broadcast.title || 'رسالة من المطور',
          body: cfg.broadcast.body || '',
          section: cfg.broadcast.section || 'home',
        };
      }
    }
  } catch {
    // ignore network errors
  }

  // Trigger Android notification once per genuinely newer update version
  if (updateInfo && updateInfo.versionCode > effectiveVersionCode) {
    const lastNotifiedVer = Number(localStorage.getItem(NOTIFIED_VERSION_KEY) || 0);
    if (updateInfo.versionCode > lastNotifiedVer) {
      localStorage.setItem(NOTIFIED_VERSION_KEY, String(updateInfo.versionCode));
      await fireImmediateSystemNotification({
        title: `تحديث جديد (${updateInfo.versionName}) لتطبيق القرآن الكريم ✨`,
        body: updateInfo.releaseNotes || 'نسخة جديدة متاحة الآن — اضغط للتحديث.',
        section: 'home',
        tagId: 951000 + (updateInfo.versionCode % 900),
      });
    }
  }

  // Respect "لاحقاً" dismissal for the remainder of the current app session
  if (updateInfo && !updateInfo.forceUpdate && isUpdateDismissedForSession(updateInfo.versionCode)) {
    updateInfo = null;
  }

  if (announcement && !wasBroadcastNotified(announcement.id)) {
    markBroadcastNotified(announcement.id);
    await fireImmediateSystemNotification({
      title: announcement.title || 'رسالة جديدة من تطبيق القرآن الكريم 🌙',
      body: announcement.body,
      section: announcement.section || 'home',
      tagId: 952000 + Math.floor(Math.random() * 900),
    });
  }

  return { updateInfo, announcement };
}

export async function fetchAdminBroadcasts() {
  const { data, error } = await supabase
    .from('app_broadcasts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return data || [];
}

export async function deleteAdminBroadcast(id) {
  if (!id) return;
  const { error } = await supabase.from('app_broadcasts').delete().eq('id', id);
  if (error) {
    const { error: updErr } = await supabase
      .from('app_broadcasts')
      .update({ active: false })
      .eq('id', id);
    if (updErr) throw updErr;
  }
}

export async function toggleAdminBroadcastActive(id, nextActive) {
  if (!id) return;
  const { error } = await supabase
    .from('app_broadcasts')
    .update({ active: Boolean(nextActive) })
    .eq('id', id);
  if (error) throw error;
}

export async function publishRemoteBroadcast({
  title,
  body,
  kind = 'broadcast',
  versionCode = CURRENT_APK_VERSION_CODE + 1,
  versionName = '4.2',
  apkUrl = DIRECT_APK_DOWNLOAD_URL,
  forceUpdate = false,
  minSupportedVersion = 1,
  minAndroidSdk = 26,
  fileSizeBytes = 0,
  sha256 = '',
  signingCertSha256 = EXPECTED_SIGNING_CERT_SHA256,
  releaseDate = new Date().toISOString().slice(0, 10),
  targetEmail = null,
  targetClientId = null,
  targetLabel = null,
}) {
  const fullPayload = {
    title,
    body,
    kind,
    version_code: Number(versionCode),
    version_name: versionName,
    apk_url: apkUrl || DIRECT_APK_DOWNLOAD_URL,
    force_update: Boolean(forceUpdate),
    min_supported_version: Number(minSupportedVersion || 1),
    min_android_sdk: Number(minAndroidSdk || 26),
    file_size_bytes: Number(fileSizeBytes || 0),
    sha256: sha256 || null,
    signing_cert_sha256: signingCertSha256 || EXPECTED_SIGNING_CERT_SHA256,
    release_date: releaseDate || null,
    target_email: targetEmail || null,
    target_client_id: targetClientId || null,
    target_label: targetLabel || null,
    active: true,
  };

  const { error } = await supabase.from('app_broadcasts').insert([fullPayload]);

  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('column') || error.code === 'PGRST204') {
      const { error: legacyErr } = await supabase.from('app_broadcasts').insert([
        {
          title,
          body,
          kind,
          version_code: Number(versionCode),
          version_name: versionName,
          apk_url: apkUrl || DIRECT_APK_DOWNLOAD_URL,
          force_update: Boolean(forceUpdate),
          target_email: targetEmail || null,
          target_client_id: targetClientId || null,
          target_label: targetLabel || null,
          active: true,
        },
      ]);
      if (!legacyErr) return { ok: true, legacy: true };
    }
    throw error;
  }
  return { ok: true };
}
