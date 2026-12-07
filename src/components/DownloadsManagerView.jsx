import React, { useState, useEffect, useMemo } from 'react';
import {
  DownloadCloud,
  CheckCircle2,
  PauseCircle,
  Play,
  Trash2,
  Wifi,
  WifiOff,
  HardDrive,
  RefreshCw,
  FolderOpen,
  BatteryCharging,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { formatBytes } from '../services/downloadManager';
import { formatArabicDate } from '../utils/dateLocale';

export default function DownloadsManagerView({
  downloadedEntries = [],
  downloadQueue = [],
  downloadSettings,
  onUpdateDownloadSettings,
  onPlayDownloadedEntry,
  onPauseQueueItem,
  onResumeQueueItem,
  onCancelQueueItem,
  onRetryQueueItem,
  onDeleteEntry,
  onDeleteReciterAll,
  onDeleteAllDownloads,
  onOpenBatterySettings,
}) {
  const [subTab, setSubTab] = useState('offline'); // queue | offline | storage
  const [selectedReciterFilter, setSelectedReciterFilter] = useState('all');
  const [storageEstimate, setStorageEstimate] = useState(null);

  useEffect(() => {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      navigator.storage
        .estimate()
        .then((est) => setStorageEstimate(est))
        .catch(() => {});
    }
  }, [downloadedEntries]);

  const recitersSummary = useMemo(() => {
    const map = new Map();
    for (const item of downloadedEntries) {
      const id = item.reciterId;
      const existing = map.get(id) || {
        id,
        name: item.reciterName || 'قارئ',
        count: 0,
        bytes: 0,
      };
      existing.count += 1;
      existing.bytes += Number(item.sizeBytes || 0);
      map.set(id, existing);
    }
    return Array.from(map.values());
  }, [downloadedEntries]);

  const filteredEntries = useMemo(() => {
    if (selectedReciterFilter === 'all') return downloadedEntries;
    return downloadedEntries.filter((e) => String(e.reciterId) === String(selectedReciterFilter));
  }, [downloadedEntries, selectedReciterFilter]);

  const totalBytes = useMemo(
    () => downloadedEntries.reduce((sum, item) => sum + Number(item.sizeBytes || 0), 0),
    [downloadedEntries]
  );

  const activeQueueCount = downloadQueue.filter((q) => q.status === 'downloading' || q.status === 'queued').length;

  return (
    <div className="section-page">
      <div className="notif-hero-card">
        <div className="notif-hero-top">
          <div className="notif-hero-icon-wrap">
            <DownloadCloud size={26} />
          </div>
          <div className="notif-hero-text">
            <h2>التنزيلات والاستماع بدون إنترنت</h2>
            <p>
              يتم حفظ السور تلقائياً عند أول استماع في مجلد خاص وآمن داخل التطبيق لإعادة الاستماع بدون إنترنت.
            </p>
          </div>
        </div>

        <div className="notif-stats-strip">
          <div className="notif-stat-pill">
            <strong>{downloadedEntries.length}</strong>
            <span>سورة محملة</span>
          </div>
          <div className="notif-stat-pill">
            <strong>{recitersSummary.length}</strong>
            <span>قارئ</span>
          </div>
          <div className="notif-stat-pill">
            <strong>{formatBytes(totalBytes)}</strong>
            <span>المساحة</span>
          </div>
          <div className="notif-stat-pill">
            <strong>{activeQueueCount}</strong>
            <span>جاري التحميل</span>
          </div>
        </div>
      </div>

      <div className="notif-subtabs-wrap">
        <button
          type="button"
          className={`notif-subtab-btn ${subTab === 'offline' ? 'active' : ''}`}
          onClick={() => setSubTab('offline')}
        >
          <CheckCircle2 size={15} />
          <span>المحملة ({downloadedEntries.length})</span>
        </button>
        <button
          type="button"
          className={`notif-subtab-btn ${subTab === 'queue' ? 'active' : ''}`}
          onClick={() => setSubTab('queue')}
        >
          <DownloadCloud size={15} />
          <span>قائمة التحميل ({downloadQueue.length})</span>
        </button>
        <button
          type="button"
          className={`notif-subtab-btn ${subTab === 'storage' ? 'active' : ''}`}
          onClick={() => setSubTab('storage')}
        >
          <HardDrive size={15} />
          <span>التخزين والإعدادات</span>
        </button>
      </div>

      {/* TAB 1: DOWNLOADED OFFLINE FILES */}
      {subTab === 'offline' && (
        <div className="notif-section-list">
          {recitersSummary.length > 0 && (
            <div className="pill-choice-row">
              <button
                type="button"
                className={`surah-filter-pill ${selectedReciterFilter === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedReciterFilter('all')}
              >
                جميع القراء ({downloadedEntries.length})
              </button>
              {recitersSummary.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`surah-filter-pill ${String(selectedReciterFilter) === String(r.id) ? 'active' : ''}`}
                  onClick={() => setSelectedReciterFilter(String(r.id))}
                >
                  {r.name} ({r.count})
                </button>
              ))}
            </div>
          )}

          {filteredEntries.length === 0 ? (
            <div className="notif-empty-state">
              <WifiOff size={34} />
              <p>
                لا توجد تلاوات محملة بعد. عند تشغيل أي سورة سيتم تحميلها تلقائياً للاستماع لاحقاً بدون إنترنت!
              </p>
            </div>
          ) : (
            filteredEntries.map((item) => (
              <div key={item.key || `${item.reciterId}_${item.surahId}`} className="notif-upcoming-row">
                <button
                  type="button"
                  className="play-pause-btn"
                  style={{ width: '40px', height: '40px', flexShrink: 0 }}
                  onClick={() => onPlayDownloadedEntry(item)}
                  title="تشغيل بدون إنترنت"
                >
                  <Play size={18} />
                </button>
                <div className="notif-upcoming-body">
                  <h5>سورة {item.surahName}</h5>
                  <p>{item.reciterName}</p>
                  <span>
                    {formatBytes(item.sizeBytes)} •{' '}
                    {item.downloadedAt ? formatArabicDate(item.downloadedAt) : 'متوفر محلياً ✓'}
                  </span>
                </div>
                <button
                  type="button"
                  className="header-icon-btn"
                  style={{ color: '#dc2626', width: '36px', height: '36px' }}
                  onClick={() => {
                    if (window.confirm(`هل تريد حذف سورة ${item.surahName} من الهاتف؟ يمكنك الاستماع لها أونلاين لاحقاً.`)) {
                      onDeleteEntry(item);
                    }
                  }}
                  title="حذف الملف"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ACTIVE & QUEUED DOWNLOADS */}
      {subTab === 'queue' && (
        <div className="notif-section-list">
          {downloadQueue.length === 0 ? (
            <div className="notif-empty-state">
              <DownloadCloud size={32} />
              <p>قائمة التحميل فارغة حالياً.</p>
            </div>
          ) : (
            downloadQueue.map((q) => (
              <div key={q.key} className="notif-item-card">
                <div className="notif-item-head">
                  <div>
                    <h4>سورة {q.surah?.name}</h4>
                    <p className="notif-item-sub">
                      {q.reciter?.name} •{' '}
                      {q.status === 'downloading'
                        ? `جاري التحميل (${q.progress || 15}%)`
                        : q.status === 'paused'
                        ? 'متوقف مؤقتاً'
                        : q.status === 'failed'
                        ? 'تعذر التحميل — اضغط إعادة المحاولة'
                        : q.status === 'completed'
                        ? 'اكتمل الحفظ ✓'
                        : 'في الانتظار...'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    {q.status === 'downloading' || q.status === 'queued' ? (
                      <button type="button" className="notif-mini-pill" onClick={() => onPauseQueueItem(q.key)}>
                        <PauseCircle size={14} /> إيقاف
                      </button>
                    ) : null}
                    {q.status === 'paused' ? (
                      <button type="button" className="notif-mini-pill active" onClick={() => onResumeQueueItem(q.key)}>
                        <Play size={14} /> متابعة
                      </button>
                    ) : null}
                    {q.status === 'failed' ? (
                      <button type="button" className="notif-mini-pill active" onClick={() => onRetryQueueItem(q.key)}>
                        <RefreshCw size={14} /> إعادة
                      </button>
                    ) : null}
                    {q.status !== 'completed' && (
                      <button type="button" className="notif-mini-pill" onClick={() => onCancelQueueItem(q.key)}>
                        <XCircle size={14} /> إلغاء
                      </button>
                    )}
                  </div>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${q.progress || (q.status === 'completed' ? 100 : 12)}%` }} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: STORAGE & SMART SETTINGS */}
      {subTab === 'storage' && (
        <div className="notif-section-list">
          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                <DownloadCloud size={20} />
                <div>
                  <h4>التحميل التلقائي عند الاستماع</h4>
                  <p className="notif-item-sub">حفظ كل سورة تستمع لها تلقائياً في تخزين التطبيق للاستماع دون إنترنت.</p>
                </div>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${downloadSettings.autoDownloadOnPlay ? 'on' : ''}`}
                onClick={() => onUpdateDownloadSettings({ autoDownloadOnPlay: !downloadSettings.autoDownloadOnPlay })}
              >
                <span className="notif-switch-knob" />
              </button>
            </div>
          </div>

          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                <Wifi size={20} />
                <div>
                  <h4>التحميل عبر الواي فاي (Wi-Fi) فقط</h4>
                  <p className="notif-item-sub">حماية رصيد بيانات الهاتف (4G/5G) بتفضيل شبكات Wi-Fi تلقائياً.</p>
                </div>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${downloadSettings.wifiOnly ? 'on' : ''}`}
                onClick={() =>
                  onUpdateDownloadSettings({
                    wifiOnly: !downloadSettings.wifiOnly,
                    allowMobileData: downloadSettings.wifiOnly,
                  })
                }
              >
                <span className="notif-switch-knob" />
              </button>
            </div>
          </div>

          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                <BatteryCharging size={20} />
                <div>
                  <h4>التحميل التلقائي أثناء الشحن فقط</h4>
                  <p className="notif-item-sub">تأجيل التحميل التلقائي حتى يكون الهاتف موصولاً بالشاحن.</p>
                </div>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${downloadSettings.chargingOnly ? 'on' : ''}`}
                onClick={() => onUpdateDownloadSettings({ chargingOnly: !downloadSettings.chargingOnly })}
              >
                <span className="notif-switch-knob" />
              </button>
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
              <FolderOpen size={18} color="var(--primary)" />
              <h4>إدارة المساحة التخزينية</h4>
            </div>
            <p className="notif-item-sub" style={{ marginBottom: '0.75rem' }}>
              المستخدم بالتلاوات: <strong>{formatBytes(totalBytes)}</strong> ({downloadedEntries.length} سورة)
              {storageEstimate?.quota ? ` • المتاح بالنظام: ${formatBytes(storageEstimate.quota - (storageEstimate.usage || 0))}` : ''}
            </p>

            {recitersSummary.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '0.85rem' }}>
                {recitersSummary.map((r) => (
                  <div key={r.id} className="notif-upcoming-row">
                    <div className="notif-upcoming-body">
                      <h5>{r.name}</h5>
                      <span>{r.count} سورة • {formatBytes(r.bytes)}</span>
                    </div>
                    <button
                      type="button"
                      className="notif-mini-pill"
                      style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                      onClick={() => {
                        if (window.confirm(`حذف جميع تنزيلات القارئ ${r.name}؟`)) {
                          onDeleteReciterAll({ id: r.id, name: r.name });
                        }
                      }}
                    >
                      حذف القارئ
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="settings-btn-stack">
              {onOpenBatterySettings && (
                <button type="button" className="setting-secondary-btn" onClick={onOpenBatterySettings}>
                  <ShieldCheck size={17} />
                  <span>السماح بالتشغيل والتحميل في الخلفية (Xiaomi / Android)</span>
                </button>
              )}
              {downloadedEntries.length > 0 && (
                <button
                  type="button"
                  className="setting-danger-btn"
                  onClick={() => {
                    if (window.confirm('هل أنت متأكد من حذف جميع السور المحملة من الهاتف؟')) {
                      onDeleteAllDownloads();
                    }
                  }}
                >
                  <Trash2 size={17} />
                  <span>حذف جميع التنزيلات ({formatBytes(totalBytes)})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
