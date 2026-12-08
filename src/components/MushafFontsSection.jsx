import React, { useEffect, useState } from 'react';
import {
  Type,
  CheckCircle2,
  DownloadCloud,
  ShieldCheck,
  Eye,
  Sun,
  Moon,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { QURAN_FONTS, isFontCompatibleWithRiwaya } from '../data/quranFonts';
import { getRiwayaById } from '../data/riwayatRegistry';
import {
  downloadAndInstallQuranFont,
  getDownloadedFontsStatusMap,
} from '../services/fontManagerService';

export default function MushafFontsSection({
  readingFontFamily,
  setReadingFontFamily,
  readingFontSize,
  setReadingFontSize,
  readingLineHeight,
  setReadingLineHeight,
  readingContrast,
  setReadingContrast,
  readingTheme,
  setReadingTheme,
  themeMode,
  setThemeMode,
  activeRiwayaId = 'warsh',
  notify,
}) {
  const [fontStatuses, setFontStatuses] = useState({});
  const [progressMap, setProgressMap] = useState({});
  const [compareAllMode, setCompareAllMode] = useState(false);

  const activeRiwaya = getRiwayaById(activeRiwayaId);
  const previewVerse = activeRiwaya.previewSample;

  const refreshFontStatuses = async () => {
    const map = await getDownloadedFontsStatusMap();
    setFontStatuses(map);
  };

  useEffect(() => {
    refreshFontStatuses();
  }, []);

  const handleSelectOrDownloadFont = async (font) => {
    const st = fontStatuses[font.id];
    if (!font.bundledOffline && !st?.downloaded) {
      setProgressMap((prev) => ({ ...prev, [font.id]: 10 }));
      try {
        await downloadAndInstallQuranFont(font, (pct) => {
          setProgressMap((prev) => ({ ...prev, [font.id]: pct }));
        });
        await refreshFontStatuses();
        setReadingFontFamily(font.id);
        notify?.(`تم تحميل وتفعيل «${font.name}» للاستخدام بدون إنترنت ✓`, 'success');
      } catch (err) {
        if (err?.code === 'offline') {
          notify?.('يلزم اتصال بالإنترنت لتحميل هذا الخط أول مرة فقط.', 'error');
        } else if (err?.code === 'integrity_failed') {
          notify?.('فشل التحقق من سلامة ملف الخط (SHA-256).', 'error');
        } else {
          notify?.('تعذر تحميل الخط حالياً، حاول مرة أخرى.', 'error');
        }
      } finally {
        setProgressMap((prev) => {
          const next = { ...prev };
          delete next[font.id];
          return next;
        });
      }
      return;
    }

    setReadingFontFamily(font.id);
    notify?.(`تم اختيار «${font.name}» بنجاح ✓`, 'success');
  };

  return (
    <div className="card settings-group" id="mushaf-fonts-section">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Type size={20} color="var(--primary)" />
          <h3 style={{ margin: 0 }}>خط المصحف الشريف</h3>
        </div>
        <button
          type="button"
          className={`notif-mini-pill ${compareAllMode ? 'active' : ''}`}
          onClick={() => setCompareAllMode((p) => !p)}
        >
          <Eye size={13} />
          <span>{compareAllMode ? 'إخفاء المقارنة' : 'مقارنة جميع الخطوط'}</span>
        </button>
      </div>

      {/* Live Preview Banner matching active theme + font settings */}
      <div className={`mushaf-font-live-stage theme-${readingTheme}`}>
        <div className="mushaf-font-stage-meta">
          <span>معاينة حية • {activeRiwaya.nameAr}</span>
          <span>الحجم {readingFontSize}px • التباعد {readingLineHeight}</span>
        </div>
        <p
          className={`mushaf-font-stage-verse ${readingContrast === 'high' ? 'high-contrast' : ''}`}
          dir="rtl"
          style={{
            fontFamily: readingFontFamily,
            fontSize: `${Math.min(34, Math.max(20, readingFontSize - 2))}px`,
            lineHeight: readingLineHeight,
          }}
        >
          {previewVerse}
        </p>
      </div>

      {/* Fonts Grid / Comparison List */}
      <div className="mushaf-fonts-list">
        {QURAN_FONTS.map((f) => {
          const isSelected = readingFontFamily === f.id;
          const st = fontStatuses[f.id] || { downloaded: f.bundledOffline, verified: f.bundledOffline };
          const dlPct = progressMap[f.id];
          const isDownloading = dlPct !== undefined;
          const isCompatible = isFontCompatibleWithRiwaya(f, activeRiwayaId);

          return (
            <div
              key={f.id}
              className={`mushaf-font-card ${isSelected ? 'active' : ''} ${!isCompatible ? 'muted-compat' : ''}`}
            >
              <div className="mushaf-font-card-head">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <strong>{f.name}</strong>
                    {f.badge && (
                      <span className="riwaya-badge">
                        <Sparkles size={11} />
                        <span>{f.badge}</span>
                      </span>
                    )}
                    {isSelected && (
                      <span className="riwaya-active-badge">
                        <CheckCircle2 size={12} />
                        <span>المستخدم حالياً</span>
                      </span>
                    )}
                  </div>
                  <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                    {f.desc}
                  </small>
                </div>
              </div>

              {!isCompatible && (
                <div className="mushaf-compat-warn">
                  <AlertTriangle size={13} />
                  <span>هذا الخط مخصص أساساً لرواية أخرى؛ يُفضل اختيار خط متوافق مع {activeRiwaya.nameAr}</span>
                </div>
              )}

              {/* Live Specimen inside each card (expanded when Compare Mode is on) */}
              <div
                className={`mushaf-font-specimen ${compareAllMode ? 'expanded' : ''}`}
                dir="rtl"
                style={{
                  fontFamily: f.id,
                  fontSize: compareAllMode ? `${Math.min(28, readingFontSize)}px` : '1.38rem',
                  lineHeight: readingLineHeight,
                }}
              >
                {previewVerse}
              </div>

              <div className="riwaya-card-actions">
                <button
                  type="button"
                  className={`riwaya-select-btn ${isSelected ? 'active' : ''}`}
                  disabled={isDownloading}
                  onClick={() => handleSelectOrDownloadFont(f)}
                >
                  {isDownloading ? (
                    <>
                      <DownloadCloud size={15} />
                      <span>جارٍ التحميل ({dlPct}%)...</span>
                    </>
                  ) : !f.bundledOffline && !st.downloaded ? (
                    <>
                      <DownloadCloud size={15} />
                      <span>تحميل واختيار الخط ({Math.round((f.expectedBytes || 90000) / 1024)} KB)</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>{isSelected ? 'الخط المختار حالياً ✓' : 'اختيار هذا الخط'}</span>
                    </>
                  )}
                </button>

                {(f.bundledOffline || st.downloaded) && (
                  <span className="riwaya-offline-chip">
                    <ShieldCheck size={13} />
                    <span>{f.bundledOffline ? 'مدمج أوفلاين' : 'محمّل ومؤكد (SHA-256 ✓)'}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Reading Customization Panel */}
      <div className="mushaf-customization-box">
        <div className="setting-col">
          <div className="setting-label">
            <strong>حجم الخط القرآني ({readingFontSize}px)</strong>
          </div>
          <input
            type="range"
            min="20"
            max="52"
            value={readingFontSize}
            onChange={(e) => setReadingFontSize(parseInt(e.target.value, 10))}
          />
        </div>

        <div className="setting-col">
          <div className="setting-label">
            <strong>المسافة بين الأسطر ({readingLineHeight})</strong>
          </div>
          <input
            type="range"
            min="1.7"
            max="2.8"
            step="0.1"
            value={readingLineHeight}
            onChange={(e) => setReadingLineHeight(parseFloat(e.target.value))}
          />
        </div>

        <div className="setting-row">
          <div className="setting-label">
            <strong>وضوح النص والتباين</strong>
          </div>
          <div className="pill-choice-row compact">
            {[
              { id: 'normal', label: 'قياسي' },
              { id: 'high', label: 'وضوح عالٍ' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                className={`setting-action-pill ${readingContrast === c.id ? 'active' : ''}`}
                onClick={() => setReadingContrast(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">
            <strong>لون خلفية المصحف</strong>
          </div>
          <div className="pill-choice-row compact">
            {[
              { id: 'sepia', label: 'كريمي ورقي 📜' },
              { id: 'light', label: 'أبيض ناصع ⬜' },
              { id: 'dark', label: 'ليلي مريح 🌑' },
            ].map((bg) => (
              <button
                key={bg.id}
                type="button"
                className={`setting-action-pill ${readingTheme === bg.id ? 'active' : ''}`}
                onClick={() => setReadingTheme(bg.id)}
              >
                {bg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              {themeMode === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
              <strong>الوضع الليلي / النهاري للتطبيق</strong>
            </div>
          </div>
          <div className="pill-choice-row compact">
            {[
              { id: 'light', label: 'نهاري ☀️' },
              { id: 'dark', label: 'ليلي 🌙' },
              { id: 'auto', label: 'تلقائي 📱' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                className={`setting-action-pill ${themeMode === m.id ? 'active' : ''}`}
                onClick={() => setThemeMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
