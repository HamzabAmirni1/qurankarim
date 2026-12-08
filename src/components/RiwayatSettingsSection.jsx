import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  DownloadCloud,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  Sparkles,
} from 'lucide-react';
import { getAllRiwayat } from '../data/riwayatRegistry';
import {
  downloadRiwayaPackage,
  getAllRiwayatStatuses,
  pauseRiwayaDownload,
} from '../services/riwayatService';

function formatMb(bytes) {
  const n = Number(bytes || 0);
  if (n <= 0) return '0 MB';
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function RiwayatSettingsSection({
  activeRiwayaId,
  onSelectRiwaya,
  notify,
  readingFontFamily,
}) {
  const riwayatList = getAllRiwayat();
  const [statuses, setStatuses] = useState({});
  const [downloadingMap, setDownloadingMap] = useState({});

  const refreshStatuses = async () => {
    const all = await getAllRiwayatStatuses();
    setStatuses(all);
  };

  useEffect(() => {
    refreshStatuses();
  }, []);

  const handleDownload = async (r) => {
    if (downloadingMap[r.id]) return;
    setDownloadingMap((prev) => ({ ...prev, [r.id]: true }));
    try {
      const res = await downloadRiwayaPackage(r.id, (prog) => {
        setStatuses((prev) => ({ ...prev, [r.id]: prog }));
      });
      await refreshStatuses();
      if (res?.paused) {
        notify?.(`تم إيقاف تحميل ${r.nameAr} مؤقتاً — يمكنك الاستكمال لاحقاً`, 'info');
      } else if (res?.alreadyCached) {
        notify?.(`${r.nameAr} محفوظة مسبقاً ومؤكدة ✓`, 'success');
      } else if (res?.ok) {
        notify?.(`تم تحميل ${r.nameAr} والتحقق من سلامتها (SHA-256) بنجاح ✓`, 'success');
      }
    } catch (err) {
      if (err?.code === 'offline') {
        notify?.('لا يوجد اتصال بالإنترنت حالياً، حاول عند توفر الاتصال.', 'error');
      } else if (err?.code === 'integrity_failed') {
        notify?.('فشل التحقق من سلامة ملف الرواية (SHA-256) — يرجى إعادة المحاولة.', 'error');
      } else {
        notify?.(`تعذر إتمام تحميل ${r.nameAr} — يمكنك إعادة المحاولة.`, 'error');
      }
      await refreshStatuses();
    } finally {
      setDownloadingMap((prev) => ({ ...prev, [r.id]: false }));
    }
  };

  const handlePause = (r) => {
    pauseRiwayaDownload(r.id);
    setDownloadingMap((prev) => ({ ...prev, [r.id]: false }));
  };

  return (
    <div className="card settings-group" id="riwayat-settings-section">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BookOpen size={20} color="var(--primary)" />
          <h3 style={{ margin: 0 }}>رواية القرآن الكريم</h3>
        </div>
        <span className="ai-source-badge quran">المغرب: رواية ورش عن نافع</span>
      </div>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.2rem 0 0.75rem', lineHeight: 1.6 }}>
        عند تغيير الرواية يتحدث النص القرآني الصحيح بالرسم والضبط وأرقام الصفحات، وتتحوّل التلاوة الصوتية تلقائياً إلى قارئ متوافق مع نفس الرواية دون خلط بيانات الروايات.
      </p>

      <div className="riwayat-cards-stack">
        {riwayatList.map((r) => {
          const isActive = activeRiwayaId === r.id;
          const st = statuses[r.id] || {
            downloaded: false,
            verified: Boolean(r.bundledOffline),
            paused: false,
            percent: r.bundledOffline ? 100 : 0,
            bytesLoaded: 0,
            totalBytes: r.expectedBytes,
          };
          const isDownloading = Boolean(downloadingMap[r.id] || st.downloading);

          return (
            <div
              key={r.id}
              className={`riwaya-card ${isActive ? 'active' : ''} ${r.isMoroccoPrimary ? 'primary-morocco' : ''}`}
            >
              <div className="riwaya-card-head">
                <div className="riwaya-title-wrap">
                  <div className="riwaya-title-row">
                    <h4>{r.nameAr}</h4>
                    {r.badgeAr && (
                      <span className={`riwaya-badge ${r.isMoroccoPrimary ? 'gold' : ''}`}>
                        {r.isMoroccoPrimary && <Sparkles size={11} />}
                        <span>{r.badgeAr}</span>
                      </span>
                    )}
                    {isActive && (
                      <span className="riwaya-active-badge">
                        <CheckCircle2 size={13} />
                        <span>الرواية النشطة</span>
                      </span>
                    )}
                  </div>
                  <div className="riwaya-en-name">{r.nameEn}</div>
                </div>
              </div>

              <p className="riwaya-desc">{r.subtitleAr}</p>

              <div className="riwaya-meta-line">
                <Volume2 size={14} color="var(--primary)" />
                <span>{r.sourceAr}</span>
              </div>

              <div
                className="riwaya-preview-box"
                dir="rtl"
                style={{ fontFamily: readingFontFamily || "'Amiri Quran', serif" }}
              >
                {r.previewSample}
              </div>

              {(isDownloading || (st.paused && st.percent > 0 && !st.downloaded)) && (
                <div className="riwaya-progress-box">
                  <div className="riwaya-progress-labels">
                    <span>{isDownloading ? 'جارٍ تحميل نص الرواية...' : 'التحميل متوقف مؤقتاً'}</span>
                    <strong>
                      {st.percent}% ({formatMb(st.bytesLoaded)} / {formatMb(st.totalBytes)})
                    </strong>
                  </div>
                  <div className="riwaya-progress-track">
                    <div className="riwaya-progress-fill" style={{ width: `${st.percent}%` }} />
                  </div>
                </div>
              )}

              <div className="riwaya-card-actions">
                <button
                  type="button"
                  className={`riwaya-select-btn ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectRiwaya(r.id)}
                >
                  <CheckCircle2 size={15} />
                  <span>{isActive ? 'الرواية المحددة حالياً' : 'اختيار هذه الرواية'}</span>
                </button>

                {st.downloaded ? (
                  <span className="riwaya-offline-chip">
                    <ShieldCheck size={14} />
                    <span>محملة أوفلاين (SHA-256 ✓)</span>
                  </span>
                ) : isDownloading ? (
                  <button
                    type="button"
                    className="setting-secondary-btn compact"
                    onClick={() => handlePause(r)}
                  >
                    <Pause size={14} />
                    <span>إيقاف مؤقت</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="setting-action-pill"
                    onClick={() => handleDownload(r)}
                  >
                    {st.paused && st.percent > 0 ? <Play size={14} /> : <DownloadCloud size={14} />}
                    <span>
                      {st.paused && st.percent > 0
                        ? `استكمال التحميل (${st.percent}%)`
                        : `تحميل أوفلاين (${formatMb(r.expectedBytes)})`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
