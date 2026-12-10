import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  DownloadCloud,
  Megaphone,
  X,
  Send,
  Copy,
  ShieldCheck,
  Trash2,
  RefreshCw,
  Users,
  UserCheck,
  Activity,
  Bell,
  Pause,
  Play,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { openExternalUrl } from '../mobile';
import { formatArabicDate, formatArabicTime } from '../utils/dateLocale';
import { ImeInput, ImeTextarea } from './ImeInput';
import {
  ADMIN_EMAIL,
  CURRENT_APK_VERSION_CODE,
  CURRENT_APK_VERSION_NAME,
  DIRECT_APK_DOWNLOAD_URL,
  EXPECTED_SIGNING_CERT_SHA256,
  SUPABASE_BROADCAST_SQL,
  publishRemoteBroadcast,
  fetchAdminBroadcasts,
  deleteAdminBroadcast,
  toggleAdminBroadcastActive,
  fetchAdminUsersStats,
} from '../services/remoteConfigService';

const MotionDiv = motion.div;

function formatBytesSize(bytes) {
  const n = Number(bytes || 0);
  if (n <= 0) return '0 MB';
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSpeed(bps) {
  const n = Number(bps || 0);
  if (n <= 0) return '';
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB/s`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB/s`;
}

function formatEta(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s < 0) return '';
  if (s < 60) return `${s} ثانية`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m} د ${rem} ث`;
}

export function UpdateAndBroadcastOverlay({
  updateInfo,
  onDismissUpdate,
  announcement,
  onDismissAnnouncement,
  onNavigate,
}) {
  const isPlayStoreBuild = (() => {
    try {
      return typeof window !== 'undefined' && Boolean(window.QuranBuildInfo?.isPlayStore?.());
    } catch {
      return false;
    }
  })();
  const hasNativeUpdater = (() => {
    try {
      return (
        typeof window !== 'undefined' &&
        Boolean(window.QuranApkUpdater) &&
        !isPlayStoreBuild &&
        Boolean(window.QuranApkUpdater?.canRequestPackageInstalls?.())
      );
    } catch {
      return false;
    }
  })();

  const [dlState, setDlState] = useState(() => {
    const initial = {
      status: 'idle', // idle | downloading | paused | verifying | ready | error | needs_perm
      percent: 0,
      bytesDownloaded: 0,
      totalBytes: Number(updateInfo?.fileSizeBytes || 0),
      speedBps: 0,
      etaSeconds: -1,
      message: '',
    };
    if (updateInfo && hasNativeUpdater) {
      try {
        const raw = window.QuranApkUpdater.getCachedStatus(
          Number(updateInfo.versionCode || 0),
          Number(updateInfo.fileSizeBytes || 0),
          updateInfo.sha256 || '',
          updateInfo.signingCertSha256 || EXPECTED_SIGNING_CERT_SHA256
        );
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            ...initial,
            status: parsed.status || 'idle',
            percent: Number(parsed.percent || 0),
            bytesDownloaded: Number(parsed.bytesDownloaded || 0),
            totalBytes: Number(parsed.totalBytes || updateInfo.fileSizeBytes || 0),
          };
        }
      } catch {
        // ignore
      }
    }
    return initial;
  });

  useEffect(() => {
    if (!updateInfo || !hasNativeUpdater) return undefined;

    const syncTimer = setTimeout(() => {
      try {
        const raw = window.QuranApkUpdater.getCachedStatus(
          Number(updateInfo.versionCode || 0),
          Number(updateInfo.fileSizeBytes || 0),
          updateInfo.sha256 || '',
          updateInfo.signingCertSha256 || EXPECTED_SIGNING_CERT_SHA256
        );
        if (raw) {
          const parsed = JSON.parse(raw);
          setDlState((prev) => ({
            ...prev,
            status: parsed.status || 'idle',
            percent: Number(parsed.percent || 0),
            bytesDownloaded: Number(parsed.bytesDownloaded || 0),
            totalBytes: Number(parsed.totalBytes || updateInfo.fileSizeBytes || 0),
          }));
        }
      } catch {
        // ignore
      }
    }, 0);

    window.__onQuranApkUpdateEvent = (ev) => {
      if (!ev || Number(ev.versionCode || 0) !== Number(updateInfo.versionCode || 0)) return;
      setDlState((prev) => ({
        ...prev,
        status: ev.status || prev.status,
        percent: Number(ev.percent ?? prev.percent),
        bytesDownloaded: Number(ev.bytesDownloaded ?? prev.bytesDownloaded),
        totalBytes: Number(ev.totalBytes ?? prev.totalBytes),
        speedBps: Number(ev.speedBps || 0),
        etaSeconds: Number(ev.etaSeconds ?? -1),
        message: ev.message || prev.message,
      }));
    };

    return () => {
      clearTimeout(syncTimer);
      delete window.__onQuranApkUpdateEvent;
    };
  }, [updateInfo, hasNativeUpdater]);

  const handleStartOrResume = () => {
    if (!updateInfo) return;
    if (isPlayStoreBuild) {
      openExternalUrl('https://play.google.com/store/apps/details?id=com.hamzaamirni.qurankarim');
      return;
    }
    const url = updateInfo.apkDownloadUrl || DIRECT_APK_DOWNLOAD_URL;
    if (!hasNativeUpdater) {
      openExternalUrl(url);
      return;
    }
    setDlState((prev) => ({
      ...prev,
      status: 'downloading',
      message: 'نعمل على تجهيز أحدث إصدار لك...',
    }));
    window.QuranApkUpdater.startDownload(
      JSON.stringify({
        versionCode: Number(updateInfo.versionCode || 0),
        apkUrl: url,
        fileSizeBytes: Number(updateInfo.fileSizeBytes || 0),
        sha256: updateInfo.sha256 || '',
        signingCertSha256: updateInfo.signingCertSha256 || EXPECTED_SIGNING_CERT_SHA256,
        minAndroidSdk: Number(updateInfo.minAndroidSdk || 26),
      })
    );
  };

  const handlePause = () => {
    if (hasNativeUpdater) {
      window.QuranApkUpdater.pauseDownload();
    }
  };

  const handleInstall = () => {
    if (!updateInfo || !hasNativeUpdater) return;
    const started = window.QuranApkUpdater.installApk(
      Number(updateInfo.versionCode || 0),
      updateInfo.sha256 || '',
      updateInfo.signingCertSha256 || EXPECTED_SIGNING_CERT_SHA256
    );
    if (!started) {
      setDlState((prev) => ({
        ...prev,
        status: 'needs_perm',
        message: 'يرجى تفعيل خيار السماح بتثبيت التطبيقات من هذا المصدر ثم الضغط مجدداً على تثبيت التحديث.',
      }));
    }
  };

  const isMandatory = Boolean(updateInfo?.forceUpdate);
  const isDownloading = dlState.status === 'downloading' || dlState.status === 'verifying';
  const isReady = dlState.status === 'ready';
  const isPaused = dlState.status === 'paused';
  const isError = dlState.status === 'error';

  return (
    <>
      {announcement && !isMandatory && (
        <div className="remote-broadcast-banner">
          <div className="remote-broadcast-icon">
            <Megaphone size={18} />
          </div>
          <div
            className="remote-broadcast-body"
            onClick={() => {
              if (announcement.section && onNavigate) onNavigate(announcement.section);
            }}
          >
            <strong>{announcement.title}</strong>
            <p>{announcement.body}</p>
          </div>
          <button
            type="button"
            className="remote-broadcast-close"
            onClick={onDismissAnnouncement}
            aria-label="إغلاق"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <AnimatePresence>
        {updateInfo && (
          <MotionDiv
            className={`apk-update-overlay ${isMandatory ? 'mandatory-lock' : ''}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!isMandatory && !isDownloading) onDismissUpdate();
            }}
          >
            <MotionDiv
              className="apk-update-emerald-card"
              initial={{ y: 40, scale: 0.96, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 30, scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="apk-update-emblem">
                {isMandatory ? <Lock size={26} /> : isReady ? <CheckCircle2 size={28} /> : <Sparkles size={26} />}
              </div>

              <span className="apk-update-kind-pill">
                {isMandatory ? 'تحديث إلزامي لحماية التطبيق' : 'تحديث متوفر اختياري'}
              </span>

              <h3>يتوفر تحديث جديد لتطبيق القرآن الكريم</h3>

              <div className="apk-update-versions-row">
                <span className="apk-ver-chip current">الإصدار الحالي: {updateInfo.currentVersionName || CURRENT_APK_VERSION_NAME}</span>
                <span className="apk-ver-arrow">←</span>
                <span className="apk-ver-chip next">الإصدار الجديد: {updateInfo.versionName}</span>
              </div>

              {(updateInfo.fileSizeBytes > 0 || updateInfo.releaseDate) && (
                <div className="apk-update-meta-row">
                  {updateInfo.fileSizeBytes > 0 && <span>الحجم: {formatBytesSize(updateInfo.fileSizeBytes)}</span>}
                  {updateInfo.releaseDate && <span>تاريخ الإصدار: {updateInfo.releaseDate}</span>}
                </div>
              )}

              <p className="apk-update-notes">
                {updateInfo.releaseNotes ||
                  'نعمل على تجهيز أحدث إصدار لك بتحسينات مهمة في الروايات والخطوط والأداء.'}
              </p>

              {/* Progress / Status Box */}
              {dlState.status !== 'idle' && (
                <div className={`apk-update-progress-panel status-${dlState.status}`}>
                  <div className="apk-progress-status-line">
                    <strong>
                      {dlState.status === 'verifying'
                        ? 'جارٍ التحقق من SHA-256 وتوقيع التطبيق...'
                        : dlState.status === 'ready'
                        ? 'تم تحميل التحديث بنجاح • التحديث جاهز للتثبيت'
                        : dlState.status === 'paused'
                        ? 'تم إيقاف التحميل مؤقتاً (محفوظ للاستكمال)'
                        : dlState.status === 'error'
                        ? dlState.message || 'تعذر الاتصال بالإنترنت، حاول مرة أخرى'
                        : dlState.status === 'needs_perm'
                        ? dlState.message
                        : 'جارٍ تحميل التحديث، المرجو الانتظار'}
                    </strong>
                    {(dlState.totalBytes > 0 && dlState.percent >= 0) ? (
                      <span className="apk-pct-badge">{dlState.percent}%</span>
                    ) : (
                      isDownloading && <span className="apk-pct-badge">جارٍ التحميل...</span>
                    )}
                  </div>

                  <div className="apk-progress-track">
                    <div
                      className={`apk-progress-fill ${isDownloading ? 'animated' : ''}`}
                      style={{
                        width:
                          dlState.totalBytes > 0 && dlState.percent >= 0
                            ? `${Math.max(4, dlState.percent)}%`
                            : isDownloading
                            ? '62%'
                            : '15%',
                      }}
                    />
                  </div>

                  <div className="apk-progress-stats">
                    <span>
                      {formatBytesSize(dlState.bytesDownloaded)}
                      {dlState.totalBytes > 0 ? ` / ${formatBytesSize(dlState.totalBytes)}` : ''}
                    </span>
                    {dlState.speedBps > 0 && isDownloading && (
                      <span>
                        {formatSpeed(dlState.speedBps)}
                        {dlState.totalBytes > 0 && dlState.etaSeconds >= 0 ? ` • متبقي ${formatEta(dlState.etaSeconds)}` : ''}
                      </span>
                    )}
                  </div>

                  {isReady && (
                    <div className="apk-verified-badges">
                      <span><ShieldCheck size={13} /> تم التحقق من SHA-256 والتوقيع الرسمي ✓</span>
                    </div>
                  )}
                </div>
              )}

              <div className="apk-update-actions">
                {isReady ? (
                  <button type="button" className="apk-update-primary-btn" onClick={handleInstall}>
                    <ShieldCheck size={18} />
                    <span>تثبيت التحديث</span>
                  </button>
                ) : isDownloading ? (
                  <button type="button" className="apk-update-secondary-btn" onClick={handlePause}>
                    <Pause size={16} />
                    <span>إيقاف التحميل مؤقتاً</span>
                  </button>
                ) : (
                  <button type="button" className="apk-update-primary-btn" onClick={handleStartOrResume}>
                    {isPaused || isError ? <Play size={18} /> : <DownloadCloud size={18} />}
                    <span>
                      {dlState.status === 'needs_perm'
                        ? 'إعادة محاولة التثبيت'
                        : isError
                        ? dlState.bytesDownloaded > 0
                          ? `استكمال التحميل (${
                              dlState.totalBytes > 0 && dlState.percent >= 0
                                ? `${dlState.percent}%`
                                : formatBytesSize(dlState.bytesDownloaded)
                            })`
                          : 'إعادة المحاولة'
                        : isPaused
                        ? `استكمال التحميل (${
                            dlState.totalBytes > 0 && dlState.percent >= 0
                              ? `${dlState.percent}%`
                              : formatBytesSize(dlState.bytesDownloaded)
                          })`
                        : 'تحديث الآن'}
                    </span>
                  </button>
                )}

                {!isMandatory && !isDownloading && (
                  <button type="button" className="apk-update-later-btn" onClick={onDismissUpdate}>
                    لاحقاً
                  </button>
                )}
              </div>

              {isMandatory && (
                <div className="apk-mandatory-footnote">
                  <AlertTriangle size={13} />
                  <span>لضمان سلامة نصوص القرآن وأمان الحساب، يلزم إكمال هذا التحديث قبل متابعة الاستخدام.</span>
                </div>
              )}
            </MotionDiv>
          </MotionDiv>
        )}
      </AnimatePresence>
    </>
  );
}

export function DeveloperBroadcastPanel({ user, notify }) {
  const [kind, setKind] = useState('broadcast'); // 'broadcast' | 'update'
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [versionCode, setVersionCode] = useState(CURRENT_APK_VERSION_CODE + 1);
  const [versionName, setVersionName] = useState('4.2');
  const [minSupportedVersion, setMinSupportedVersion] = useState(1);
  const [minAndroidSdk, setMinAndroidSdk] = useState(26);
  const [fileSizeBytes, setFileSizeBytes] = useState('');
  const [sha256Hash, setSha256Hash] = useState('');
  const [forceUpdateFlag, setForceUpdateFlag] = useState(false);
  const [apkUrl, setApkUrl] = useState(DIRECT_APK_DOWNLOAD_URL);
  const [sending, setSending] = useState(false);
  const [showSql, setShowSql] = useState(false);
  const [sentList, setSentList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [userStats, setUserStats] = useState({ totalCount: 0, signedInCount: 0, guestCount: 0, todayActiveCount: 0, users: [] });
  const [userFilter, setUserFilter] = useState('all'); // 'all' | 'guests' | 'signed'
  const [userSearch, setUserSearch] = useState('');
  const [loadingStats, setLoadingStats] = useState(false);
  const [targetUser, setTargetUser] = useState(null); // { clientId, email, label } | null
  const titleInputRef = useRef(null);
  const bodyTextareaRef = useRef(null);
  const versionNameInputRef = useRef(null);
  const apkUrlInputRef = useRef(null);

  const isDeveloper = Boolean(
    user?.email && user.email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const loadSentList = useCallback(async () => {
    if (!isDeveloper) return;
    setLoadingList(true);
    try {
      const rows = await fetchAdminBroadcasts();
      setSentList(rows);
    } finally {
      setLoadingList(false);
    }
  }, [isDeveloper]);

  const loadUsersStats = useCallback(async () => {
    if (!isDeveloper) return;
    setLoadingStats(true);
    try {
      const stats = await fetchAdminUsersStats();
      setUserStats(stats);
    } catch {
      // app_users table may need SQL setup first
    } finally {
      setLoadingStats(false);
    }
  }, [isDeveloper]);

  useEffect(() => {
    if (!isDeveloper) return;
    let cancelled = false;
    fetchAdminBroadcasts()
      .then((rows) => {
        if (!cancelled) setSentList(rows);
      })
      .catch(() => {});
    fetchAdminUsersStats()
      .then((stats) => {
        if (!cancelled) setUserStats(stats);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isDeveloper]);

  if (!isDeveloper) return null;

  const handlePublish = async () => {
    // Blur active IME field and yield briefly so Android Gboard commits the final composed Arabic word
    const activeEl = document.activeElement;
    if (activeEl && (activeEl === titleInputRef.current || activeEl === bodyTextareaRef.current)) {
      activeEl.blur();
      await new Promise((resolve) => setTimeout(resolve, 90));
    }
    const finalTitle = String(titleInputRef.current?.value ?? title).trim();
    const finalBody = String(bodyTextareaRef.current?.value ?? body).trim();
    const finalVerName = String(versionNameInputRef.current?.value ?? versionName).trim();
    const finalApkUrl = String(apkUrlInputRef.current?.value ?? apkUrl).trim();

    if (!finalTitle || !finalBody) {
      if (notify) notify('أدخل عنواناً ونصاً للرسالة أولاً', 'error');
      return;
    }
    if (kind === 'update' && !(finalApkUrl || apkUrl).startsWith('https://')) {
      if (notify) notify('يجب أن يبدأ رابط ملف APK بـ https:// لضمان الأمان', 'error');
      return;
    }
    setSending(true);
    try {
      await publishRemoteBroadcast({
        title: finalTitle,
        body: finalBody,
        kind,
        versionCode,
        versionName: finalVerName || versionName,
        apkUrl: finalApkUrl || apkUrl,
        forceUpdate: kind === 'update' ? forceUpdateFlag : false,
        minSupportedVersion: kind === 'update' ? Number(minSupportedVersion || 1) : 1,
        minAndroidSdk: kind === 'update' ? Number(minAndroidSdk || 26) : 26,
        fileSizeBytes: kind === 'update' ? Number(fileSizeBytes || 0) : 0,
        sha256: kind === 'update' ? sha256Hash.trim() : '',
        targetEmail: targetUser?.email || null,
        targetClientId: targetUser?.clientId || null,
        targetLabel: targetUser?.label || null,
      });
      setTitle('');
      setBody('');
      if (titleInputRef.current) titleInputRef.current.value = '';
      if (bodyTextareaRef.current) bodyTextareaRef.current.value = '';
      loadSentList();
      window.dispatchEvent(new CustomEvent('quran-remote-refresh'));
      if (notify) {
        notify(
          targetUser
            ? `تم إرسال الإشعار الخاص إلى ${targetUser.label} ✓`
            : 'تم إرسال الإشعار لجميع مستخدمي التطبيق بنجاح ✓',
          'success'
        );
      }
      setTargetUser(null);
    } catch {
      setShowSql(true);
      if (notify) notify('نفّذ كود إعداد Supabase المحدّث أولاً ثم أعد المحاولة', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteBroadcast = async (id) => {
    setDeletingId(id);
    try {
      await deleteAdminBroadcast(id);
      setSentList((prev) => prev.filter((item) => item.id !== id));
      window.dispatchEvent(new CustomEvent('quran-remote-refresh'));
      if (notify) notify('تم حذف الرسالة وإزالتها من التطبيق ✓', 'success');
    } catch {
      setShowSql(true);
      if (notify) notify('تأكد من تشغيل كود SQL داخل Supabase', 'error');
    } finally {
      setDeletingId('');
    }
  };

  const formatUserLabel = (u) => {
    if (u.full_name && u.email) return `${u.full_name} (${u.email})`;
    if (u.email) return u.email;
    const shortId = String(u.client_id || '').slice(-6) || 'جديد';
    if (u.city) return `زائر بدون حساب • ${u.city} (#${shortId})`;
    return `زائر بدون حساب (#${shortId})`;
  };

  const guestCount =
    typeof userStats.guestCount === 'number'
      ? userStats.guestCount
      : userStats.users.filter((u) => !u.email).length;

  const visibleUsers = userStats.users.filter((u) => {
    if (userFilter === 'guests' && u.email) return false;
    if (userFilter === 'signed' && !u.email) return false;
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return [u.full_name, u.email, u.city, u.client_id, u.app_version]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  const formatLastSeen = (iso) => {
    if (!iso) return '—';
    try {
      const dt = new Date(iso);
      return `${formatArabicDate(dt, { month: 'short', day: 'numeric' })} • ${formatArabicTime(dt)}`;
    } catch {
      return '—';
    }
  };

  return (
    <div className="card settings-group">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <ShieldCheck size={19} color="var(--primary)" />
          <h3 style={{ margin: 0 }}>لوحة المطور: الإحصائيات والتحديثات والإشعارات</h3>
        </div>
        <small style={{ color: 'var(--text-muted)' }}>v{CURRENT_APK_VERSION_NAME} ({CURRENT_APK_VERSION_CODE})</small>
      </div>

      {/* App Users Analytics Section */}
      <div
        style={{
          marginTop: '0.7rem',
          padding: '0.75rem',
          borderRadius: '12px',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
          <strong style={{ fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Users size={15} color="var(--primary)" /> إحصائيات مستخدمي التطبيق
          </strong>
          <button
            type="button"
            className="notif-mini-pill"
            disabled={loadingStats}
            onClick={loadUsersStats}
          >
            <RefreshCw size={12} /> {loadingStats ? '...' : 'تحديث'}
          </button>
        </div>

        <div className="grid-2" style={{ gap: '0.45rem', marginBottom: '0.65rem' }}>
          <div style={{ padding: '0.5rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <Users size={14} color="var(--primary)" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{userStats.totalCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>إجمالي الأجهزة (الكل)</small>
          </div>
          <div style={{ padding: '0.5rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <Users size={14} color="#d97706" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{guestCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>زوار بدون حساب</small>
          </div>
          <div style={{ padding: '0.5rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <UserCheck size={14} color="#059669" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{userStats.signedInCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>حسابات مسجلة</small>
          </div>
          <div style={{ padding: '0.5rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <Activity size={14} color="#c89b3c" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{userStats.todayActiveCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>نشطون اليوم</small>
          </div>
        </div>

        <div className="pill-choice-row" style={{ marginBottom: '0.5rem' }}>
          {[
            { id: 'all', label: `الكل (${userStats.users.length})` },
            { id: 'guests', label: `بدون حساب (${guestCount})` },
            { id: 'signed', label: `مسجلون (${userStats.signedInCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`notif-mini-pill ${userFilter === f.id ? 'active' : ''}`}
              onClick={() => setUserFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div style={{ marginBottom: '0.55rem' }}>
          <ImeInput
            type="text"
            placeholder="ابحث بالاسم، البريد، المدينة، أو رقم الجهاز..."
            value={userSearch}
            onChange={(val) => setUserSearch(val)}
          />
        </div>

        {visibleUsers.length === 0 ? (
          <small style={{ color: 'var(--text-muted)', display: 'block', padding: '0.4rem 0' }}>
            {userStats.users.length === 0
              ? 'لا يوجد مستخدمون مسجلون بعد — نفّذ كود Supabase SQL بالأسفل لتفعيل تسجيل جميع الزوار والأجهزة.'
              : 'لا توجد أجهزة مطابقة للفلتر أو البحث الحالي.'}
          </small>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '360px', overflowY: 'auto' }}>
            {visibleUsers.map((u) => {
              const label = formatUserLabel(u);
              const isSelectedTarget = targetUser?.clientId === u.client_id;
              const isGuest = !u.email;
              return (
                <div
                  key={u.client_id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                    padding: '0.5rem 0.65rem',
                    borderRadius: '9px',
                    background: 'var(--bg-card)',
                    border: isSelectedTarget ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '0.1rem 0.42rem',
                          borderRadius: '999px',
                          background: isGuest ? 'rgba(217, 119, 6, 0.14)' : 'rgba(4, 120, 87, 0.14)',
                          color: isGuest ? '#b45309' : 'var(--primary)',
                        }}
                      >
                        {isGuest ? 'بدون حساب' : 'حساب مسجل'}
                      </span>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {label}
                      </div>
                    </div>
                    <small style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {u.city || '—'} • v{u.app_version || CURRENT_APK_VERSION_NAME} • آخر ظهور: {formatLastSeen(u.last_seen)}
                    </small>
                  </div>
                  <button
                    type="button"
                    className={`notif-mini-pill ${isSelectedTarget ? 'active' : ''}`}
                    style={{ flexShrink: 0 }}
                    onClick={() => {
                      if (isSelectedTarget) {
                        setTargetUser(null);
                      } else {
                        setKind('broadcast');
                        setTargetUser({
                          clientId: u.client_id,
                          email: u.email || null,
                          label,
                        });
                      }
                    }}
                  >
                    <Bell size={12} />
                    <span>{isSelectedTarget ? 'محدد ✓' : 'إشعار خاص'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.65rem 0 0.55rem', lineHeight: 1.55 }}>
        أرسل إشعاراً لجميع المستخدمين أو لمستخدم محدد، أو انشر تنبيه إصدار APK جديد برابط صفحة التحميل.
      </p>

      {targetUser && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            padding: '0.45rem 0.7rem',
            borderRadius: '9px',
            background: 'var(--primary-light)',
            marginBottom: '0.6rem',
            fontSize: '0.78rem',
          }}
        >
          <span>إشعار خاص موجّه إلى: <strong>{targetUser.label}</strong></span>
          <button type="button" className="notif-mini-pill" onClick={() => setTargetUser(null)}>
            إرسال للجميع
          </button>
        </div>
      )}

      <div className="pill-choice-row" style={{ marginBottom: '0.7rem' }}>
        <button
          type="button"
          className={`surah-filter-pill ${kind === 'broadcast' ? 'active' : ''}`}
          onClick={() => setKind('broadcast')}
        >
          {targetUser ? 'رسالة خاصة للمستخدم المحدد' : 'رسالة عامة للجميع'}
        </button>
        <button
          type="button"
          className={`surah-filter-pill ${kind === 'update' ? 'active' : ''}`}
          onClick={() => {
            setTargetUser(null);
            setKind('update');
          }}
        >
          تنبيه بتحديث APK جديد
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        <ImeInput
          ref={titleInputRef}
          type="text"
          debounceMs={0}
          placeholder={kind === 'update' ? 'عنوان التحديث (مثلاً: تحديث 3.3 متاح الآن)' : 'عنوان الرسالة...'}
          value={title}
          onChange={(val) => setTitle(val)}
        />
        <ImeTextarea
          ref={bodyTextareaRef}
          rows={3}
          placeholder={kind === 'update' ? 'ما الجديد في التحديث؟' : 'محتوى الرسالة التي ستصل في شريط الإشعارات...'}
          value={body}
          onChange={(val) => setBody(val)}
        />

        {kind === 'update' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div className="grid-2">
              <input
                type="number"
                min={CURRENT_APK_VERSION_CODE + 1}
                value={versionCode}
                onChange={(e) => setVersionCode(parseInt(e.target.value, 10) || CURRENT_APK_VERSION_CODE + 1)}
                placeholder="رقم النسخة (Code)"
              />
              <ImeInput
                ref={versionNameInputRef}
                type="text"
                debounceMs={0}
                value={versionName}
                onChange={(val) => setVersionName(val)}
                placeholder="اسم الإصدار (مثلاً 4.1)"
              />
            </div>
            <div className="grid-2">
              <input
                type="number"
                min="1"
                value={minSupportedVersion}
                onChange={(e) => setMinSupportedVersion(parseInt(e.target.value, 10) || 1)}
                placeholder="أدنى Version Code مسموح"
                title="أي إصدار أقل من هذا الرقم سيصبح التحديث إلزامياً له"
              />
              <input
                type="number"
                min="24"
                max="37"
                value={minAndroidSdk}
                onChange={(e) => setMinAndroidSdk(parseInt(e.target.value, 10) || 26)}
                placeholder="أدنى Android SDK (26 = 8.0)"
              />
            </div>
            <div className="grid-2">
              <input
                type="number"
                min="0"
                value={fileSizeBytes}
                onChange={(e) => setFileSizeBytes(e.target.value)}
                placeholder="حجم APK بالبايت (اختياري)"
              />
              <button
                type="button"
                className={`surah-filter-pill ${forceUpdateFlag ? 'active' : ''}`}
                onClick={() => setForceUpdateFlag((p) => !p)}
              >
                {forceUpdateFlag ? '🔒 تحديث إجباري' : '✨ تحديث اختياري'}
              </button>
            </div>
            <input
              type="text"
              value={sha256Hash}
              onChange={(e) => setSha256Hash(e.target.value)}
              placeholder="قيمة SHA-256 للتحقق من سلامة APK (64 حرف hex)"
              dir="ltr"
            />
            <ImeInput
              ref={apkUrlInputRef}
              type="text"
              debounceMs={0}
              value={apkUrl}
              onChange={(val) => setApkUrl(val)}
              placeholder="رابط HTTPS لتحميل ملف APK"
              dir="ltr"
            />
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="login-btn" disabled={sending} onClick={handlePublish}>
            <Send size={15} />
            <span>
              {sending
                ? 'جاري النشر...'
                : targetUser
                ? 'إرسال الإشعار الخاص الآن'
                : 'إرسال للجميع الآن'}
            </span>
          </button>
          <button type="button" className="setting-action-pill" onClick={() => setShowSql((p) => !p)}>
            {showSql ? 'إخفاء SQL' : 'كود إعداد Supabase'}
          </button>
        </div>

        {showSql && (
          <div className="dev-sql-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <small style={{ fontWeight: 700 }}>نفّذ هذا الكود في Supabase SQL Editor لتفعيل الإحصائيات والرسائل:</small>
              <button
                type="button"
                className="notif-mini-pill active"
                onClick={async () => {
                  await navigator.clipboard.writeText(SUPABASE_BROADCAST_SQL);
                  if (notify) notify('تم نسخ كود SQL بنجاح', 'success');
                }}
              >
                <Copy size={13} /> نسخ SQL
              </button>
            </div>
            <pre dir="ltr">{SUPABASE_BROADCAST_SQL}</pre>
          </div>
        )}

        <div style={{ marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.7rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <strong style={{ fontSize: '0.84rem' }}>الرسائل والتنبيهات المرسلة ({sentList.length})</strong>
            <button
              type="button"
              className="notif-mini-pill"
              disabled={loadingList}
              onClick={loadSentList}
              title="تحديث القائمة"
            >
              <RefreshCw size={12} /> تحديث
            </button>
          </div>

          {sentList.length === 0 ? (
            <small style={{ color: 'var(--text-muted)', display: 'block' }}>
              لا توجد رسائل منشورة حالياً.
            </small>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {sentList.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.5rem 0.65rem',
                    borderRadius: '10px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.82rem' }}>{item.title}</strong>
                      <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 700 }}>
                        {item.kind === 'update'
                          ? `تحديث ${item.version_name || ''} ${item.force_update ? '(إلزامي)' : '(اختياري)'}`
                          : item.target_label
                          ? `خاص: ${item.target_label}`
                          : 'للجميع'}
                      </span>
                      {item.active === false && (
                        <span style={{ fontSize: '0.68rem', color: '#b45309', fontWeight: 800 }}>• متوقف</span>
                      )}
                    </div>
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.15rem 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.body}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="notif-mini-pill"
                      onClick={async () => {
                        try {
                          const nextState = item.active === false;
                          await toggleAdminBroadcastActive(item.id, nextState);
                          setSentList((prev) =>
                            prev.map((row) => (row.id === item.id ? { ...row, active: nextState } : row))
                          );
                          window.dispatchEvent(new CustomEvent('quran-remote-refresh'));
                          notify?.(nextState ? 'تمت إعادة تفعيل النشر ✓' : 'تم إيقاف نشر التحديث/الرسالة ✓', 'info');
                        } catch {
                          notify?.('تعذر تغيير حالة النشر', 'error');
                        }
                      }}
                    >
                      {item.active === false ? 'تفعيل' : 'إيقاف النشر'}
                    </button>
                    <button
                      type="button"
                      className="notif-mini-pill"
                      disabled={deletingId === item.id}
                      onClick={() => handleDeleteBroadcast(item.id)}
                      style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.35)' }}
                      title="حذف الرسالة"
                    >
                      <Trash2 size={13} />
                      <span>{deletingId === item.id ? '...' : 'حذف'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
