import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DownloadCloud,
  CheckCircle2,
  PauseCircle,
  WifiOff,
  FolderOpen,
  Trash2,
  Sparkles,
  Wifi,
  ChevronDown,
  Search,
  Check,
  X,
  Mic,
  Play,
  XCircle,
} from 'lucide-react';
import ImeInput from './ImeInput';

const MotionDiv = motion.div;

export default function BatchDownloader({
  reciters,
  selectedReciter,
  onSelectReciter,
  totalSurahs,
  downloadedIds,
  batchState,
  onStartBatch,
  onPauseBatch,
  onCancelBatch,
  onDeleteReciterFolder,
  playbackPreference,
  onChangePreference,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [reciterSearch, setReciterSearch] = useState('');

  const filteredReciters = useMemo(() => {
    const q = reciterSearch.trim();
    if (!q) return reciters;
    return reciters.filter((r) => r.name.includes(q));
  }, [reciters, reciterSearch]);

  const downloadedCount = downloadedIds.length;
  const availableCount = totalSurahs || 114;
  const isComplete = availableCount > 0 && downloadedCount >= availableCount;
  const { active, paused, currentSurahName, completed, total, failedCount, percent: livePercent, filePercent } = batchState;
  const computedPercent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const percent = typeof livePercent === 'number' && livePercent > 0 ? Math.min(100, livePercent) : computedPercent;
  const currentRewaya = selectedReciter?.moshaf?.[0]?.name || 'تلاوة مرتلة';

  return (
    <div className="card batch-downloader-card">
      <div className="batch-mode-toggle">
        <button
          type="button"
          className={`mode-pill ${playbackPreference === 'online' ? 'active' : ''}`}
          onClick={() => onChangePreference('online')}
        >
          <Wifi size={16} />
          <span>الاستماع أونلاين</span>
        </button>
        <button
          type="button"
          className={`mode-pill ${playbackPreference === 'offline' ? 'active' : ''}`}
          onClick={() => onChangePreference('offline')}
        >
          <WifiOff size={16} />
          <span>بدون إنترنت ({downloadedCount})</span>
        </button>
      </div>

      <div className="batch-header-row">
        <div className="batch-title-wrap">
          <div className={`batch-icon-badge ${active ? 'downloading' : ''}`}>
            <DownloadCloud size={22} />
          </div>
          <div>
            <h3>تحميل المصحف كاملاً على الهاتف</h3>
            <p className="batch-subtitle">
              اختر القارئ وحمّل جميع السور دفعة واحدة في مجلد خاص للاستماع بدون إنترنت
            </p>
          </div>
        </div>
      </div>

      <div className="batch-reciter-row">
        <label className="label">القارئ المختار للتحميل والاستماع</label>
        <button
          type="button"
          className="reciter-selector-btn"
          disabled={active}
          onClick={() => {
            setReciterSearch('');
            setPickerOpen(true);
          }}
        >
          <div className="reciter-selector-info">
            <div className="reciter-selector-avatar">
              <Mic size={18} />
            </div>
            <div className="reciter-selector-text">
              <strong>{selectedReciter?.name || 'اختر القارئ'}</strong>
              <small>{currentRewaya}</small>
            </div>
          </div>
          <ChevronDown size={20} className="reciter-chevron" />
        </button>
      </div>

      <div className="batch-folder-info">
        <FolderOpen size={15} />
        <span>
          المجلد: <code>Documents/QuranKarim/{selectedReciter?.name || '...'}</code>
        </span>
        <span className="batch-count-pill">
          {downloadedCount} / {availableCount} سورة
        </span>
      </div>

      <AnimatePresence mode="wait">
        {active ? (
          <MotionDiv
            key="downloading"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25 }}
            className="batch-progress-box"
          >
            <div className="batch-progress-top">
              <div className="batch-orb-wrap">
                <span className="batch-orb-pulse" />
                <svg className="batch-ring-svg" viewBox="0 0 64 64">
                  <circle className="batch-ring-bg" cx="32" cy="32" r="27" />
                  <circle
                    className="batch-ring-fg"
                    cx="32"
                    cy="32"
                    r="27"
                    style={{
                      strokeDasharray: 169.65,
                      strokeDashoffset: 169.65 - (169.65 * percent) / 100,
                    }}
                  />
                </svg>
                <span className="batch-ring-text">{percent}%</span>
              </div>

              <div className="batch-progress-details">
                <div className="batch-wave-row">
                  <span className="wave-bar" />
                  <span className="wave-bar" />
                  <span className="wave-bar" />
                  <span className="wave-bar" />
                  <strong>
                    جاري تحميل سورة {currentSurahName}...
                    {typeof filePercent === 'number' && filePercent > 0 ? ` (${filePercent}%)` : ''}
                  </strong>
                </div>
                <p>
                  تم إنجاز <b>{completed}</b> من أصل <b>{total}</b> سورة
                  {failedCount > 0 ? ` (${failedCount} تعذر تحميلها)` : ''}
                </p>
              </div>
            </div>

            <div className="batch-linear-track">
              <div className="batch-linear-fill" style={{ width: `${percent}%` }}>
                <span className="batch-linear-shimmer" />
              </div>
            </div>

            <div className="batch-dual-controls">
              <button type="button" className="batch-cancel-btn pause" onClick={onPauseBatch || onCancelBatch}>
                <PauseCircle size={18} />
                <span>إيقاف مؤقت</span>
              </button>
              <button type="button" className="batch-cancel-btn abort" onClick={onCancelBatch}>
                <XCircle size={18} />
                <span>إلغاء التحميل</span>
              </button>
            </div>
          </MotionDiv>
        ) : paused ? (
          <MotionDiv
            key="paused"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="batch-actions-row"
          >
            <button
              type="button"
              className="batch-start-btn"
              onClick={onStartBatch}
              disabled={!selectedReciter}
            >
              <Play size={19} />
              <span>استكمال التحميل ({completed}/{total})</span>
            </button>
            <button
              type="button"
              className="batch-delete-btn"
              onClick={onCancelBatch}
              title="إلغاء قائمة التحميل"
            >
              <XCircle size={18} />
            </button>
          </MotionDiv>
        ) : (
          <MotionDiv
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="batch-actions-row"
          >
            <button
              type="button"
              className={`batch-start-btn ${isComplete ? 'completed' : ''}`}
              onClick={onStartBatch}
              disabled={!selectedReciter || isComplete}
            >
              {isComplete ? (
                <>
                  <CheckCircle2 size={20} />
                  <span>المصحف محمّل بالكامل لهذا القارئ</span>
                </>
              ) : downloadedCount > 0 ? (
                <>
                  <Sparkles size={20} />
                  <span>استكمال تحميل باقي السور ({availableCount - downloadedCount})</span>
                </>
              ) : (
                <>
                  <DownloadCloud size={20} />
                  <span>تحميل جميع السور دفعة واحدة ({availableCount})</span>
                </>
              )}
            </button>

            {downloadedCount > 0 && (
              <button
                type="button"
                className="batch-delete-btn"
                onClick={onDeleteReciterFolder}
                title="حذف ملفات هذا القارئ من الهاتف"
              >
                <Trash2 size={18} />
              </button>
            )}
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Custom Searchable Reciter Picker Sheet */}
      <AnimatePresence>
        {pickerOpen && (
          <MotionDiv
            className="reciter-picker-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPickerOpen(false)}
          >
            <MotionDiv
              className="reciter-picker-sheet"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="reciter-picker-header">
                <div>
                  <h3>اختر القارئ</h3>
                  <span>{reciters.length} قارئ متاح</span>
                </div>
                <button
                  type="button"
                  className="reciter-picker-close"
                  onClick={() => setPickerOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="reciter-picker-search">
                <Search size={17} className="reciter-search-icon" />
                <ImeInput
                  type="text"
                  placeholder="ابحث عن اسم القارئ..."
                  value={reciterSearch}
                  onChange={(val) => setReciterSearch(val)}
                />
              </div>

              <div className="reciter-picker-list">
                {filteredReciters.length === 0 ? (
                  <div className="reciter-picker-empty">لا توجد نتائج مطابقة</div>
                ) : (
                  filteredReciters.map((r) => {
                    const isSelected = selectedReciter?.id === r.id;
                    const rewaya = r.moshaf?.[0]?.name || 'مرتل';
                    const totalS = r.moshaf?.[0]?.surah_total || 114;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        className={`reciter-picker-item ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          onSelectReciter(r);
                          setPickerOpen(false);
                        }}
                      >
                        <div className="reciter-item-left">
                          <div className="reciter-item-badge">
                            {r.letter || r.name?.charAt(0) || 'ق'}
                          </div>
                          <div className="reciter-item-meta">
                            <strong>{r.name}</strong>
                            <small>
                              {rewaya} • {totalS} سورة
                            </small>
                          </div>
                        </div>
                        <div className={`reciter-item-check ${isSelected ? 'active' : ''}`}>
                          {isSelected && <Check size={16} />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </MotionDiv>
          </MotionDiv>
        )}
      </AnimatePresence>
    </div>
  );
}
