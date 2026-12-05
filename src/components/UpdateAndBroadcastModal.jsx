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
} from 'lucide-react';
import { openExternalUrl } from '../mobile';
import { ImeInput, ImeTextarea } from './ImeInput';
import {
  ADMIN_EMAIL,
  CURRENT_APK_VERSION_CODE,
  CURRENT_APK_VERSION_NAME,
  DEFAULT_APPS_UPDATE_URL,
  SUPABASE_BROADCAST_SQL,
  publishRemoteBroadcast,
  fetchAdminBroadcasts,
  deleteAdminBroadcast,
  fetchAdminUsersStats,
} from '../services/remoteConfigService';

const MotionDiv = motion.div;

export function UpdateAndBroadcastOverlay({
  updateInfo,
  onDismissUpdate,
  announcement,
  onDismissAnnouncement,
  onNavigate,
}) {
  return (
    <>
      {announcement && (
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
            className="reciter-picker-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!updateInfo.forceUpdate) onDismissUpdate();
            }}
          >
            <MotionDiv
              className="reciter-picker-sheet update-modal-sheet"
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="update-modal-badge">
                <Sparkles size={24} />
              </div>
              <h3>{updateInfo.title || 'يتوفر إصدار جديد من التطبيق'}</h3>
              <span className="update-ver-pill">الإصدار الجديد {updateInfo.versionName}</span>
              <p className="update-notes-text">
                {updateInfo.releaseNotes ||
                  'تحديث جديد يتضمن تحسينات في الأداء وميزات إضافية لتجربة أفضل.'}
              </p>
              <div className="update-modal-actions">
                <button
                  type="button"
                  className="login-btn w-full"
                  style={{ justifyContent: 'center' }}
                  onClick={() => openExternalUrl(updateInfo.apkDownloadUrl || DEFAULT_APPS_UPDATE_URL)}
                >
                  <DownloadCloud size={18} />
                  <span>تحميل الإصدار الجديد</span>
                </button>
                {!updateInfo.forceUpdate && (
                  <button type="button" className="setting-secondary-btn" onClick={onDismissUpdate}>
                    لاحقاً
                  </button>
                )}
              </div>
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
  const [versionName, setVersionName] = useState('3.3');
  const [apkUrl, setApkUrl] = useState(DEFAULT_APPS_UPDATE_URL);
  const [sending, setSending] = useState(false);
  const [showSql, setShowSql] = useState(false);
  const [sentList, setSentList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [userStats, setUserStats] = useState({ totalCount: 0, signedInCount: 0, todayActiveCount: 0, users: [] });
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
    setSending(true);
    try {
      await publishRemoteBroadcast({
        title: finalTitle,
        body: finalBody,
        kind,
        versionCode,
        versionName: finalVerName || versionName,
        apkUrl: finalApkUrl || apkUrl,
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
    if (u.city) return `مستخدم (${u.city})`;
    return `جهاز #${String(u.client_id || '').slice(-6)}`;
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

        <div className="grid-3" style={{ gap: '0.45rem', marginBottom: '0.65rem' }}>
          <div style={{ padding: '0.45rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <Users size={14} color="var(--primary)" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{userStats.totalCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>إجمالي الأجهزة</small>
          </div>
          <div style={{ padding: '0.45rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <UserCheck size={14} color="#059669" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{userStats.signedInCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>حسابات مسجلة</small>
          </div>
          <div style={{ padding: '0.45rem', borderRadius: '9px', background: 'var(--bg-card)', textAlign: 'center', border: '1px solid var(--border-color)' }}>
            <Activity size={14} color="#c89b3c" style={{ margin: '0 auto 2px' }} />
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{userStats.todayActiveCount}</div>
            <small style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>نشطون اليوم</small>
          </div>
        </div>

        {userStats.users.length === 0 ? (
          <small style={{ color: 'var(--text-muted)', display: 'block' }}>
            لا يوجد مستخدمون مسجلون بعد — تأكد من تنفيذ كود Supabase SQL بالأسفل لتفعيل الإحصائيات.
          </small>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '190px', overflowY: 'auto' }}>
            {userStats.users.map((u) => {
              const label = formatUserLabel(u);
              const isSelectedTarget = targetUser?.clientId === u.client_id;
              return (
                <div
                  key={u.client_id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '9px',
                    background: 'var(--bg-card)',
                    border: isSelectedTarget ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {label}
                    </div>
                    <small style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {u.city || '—'} • v{u.app_version || CURRENT_APK_VERSION_NAME}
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
              placeholder="اسم الإصدار (مثلاً 3.3)"
            />
          </div>
        )}

        {kind === 'update' && (
          <ImeInput
            ref={apkUrlInputRef}
            type="text"
            debounceMs={0}
            value={apkUrl}
            onChange={(val) => setApkUrl(val)}
            placeholder="رابط صفحة تحميل الإصدار الجديد"
            dir="ltr"
          />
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
                        {item.kind === 'update' ? `تحديث ${item.version_name || ''}` : item.target_label ? `خاص: ${item.target_label}` : 'للجميع'}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.15rem 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="notif-mini-pill"
                    disabled={deletingId === item.id}
                    onClick={() => handleDeleteBroadcast(item.id)}
                    style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.35)', flexShrink: 0 }}
                    title="حذف الرسالة"
                  >
                    <Trash2 size={13} />
                    <span>{deletingId === item.id ? '...' : 'حذف'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
