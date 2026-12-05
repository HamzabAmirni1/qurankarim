import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Repeat,
  ListVideo,
  Volume2,
  X,
  BookOpen,
} from 'lucide-react';

const MotionDiv = motion.div;

export default function AudioPlayerModal({
  open,
  onClose,
  currentSurah,
  reciterName,
  isPlaying,
  playingOffline,
  progress,
  currentTime,
  duration,
  playbackRate,
  volume,
  repeatSurah,
  continuousPlay,
  onTogglePlay,
  onStop,
  onSeek,
  onPrevSurah,
  onNextSurah,
  onChangeRate,
  onChangeVolume,
  onToggleRepeat,
  onToggleContinuous,
}) {
  const formatTime = (sec) => {
    if (!sec || Number.isNaN(sec)) return '00:00';
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <AnimatePresence>
      {open && currentSurah && (
        <MotionDiv
          className="reciter-picker-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <MotionDiv
            className="full-player-sheet"
            initial={{ y: 70, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 70, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reciter-picker-header">
              <div>
                <h3>المشغل الصوتي</h3>
                <span>{playingOffline ? 'تشغيل من الهاتف • بدون إنترنت' : 'بث مباشر'}</span>
              </div>
              <button type="button" className="reciter-picker-close" onClick={onClose}>
                <X size={20} />
              </button>
            </div>

            <div className="full-player-artwork">
              <div className="full-player-disc">
                <BookOpen size={46} />
              </div>
              <h2>سورة {currentSurah.name}</h2>
              <p>{reciterName || 'القرآن الكريم'}</p>
            </div>

            <div className="full-player-progress-wrap">
              <div
                className="progress-bar"
                onClick={(e) => {
                  if (!duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  onSeek(ratio * duration);
                }}
              >
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="full-player-times">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="full-player-main-btns">
              <button
                type="button"
                className={`action-btn ${repeatSurah ? 'downloaded' : ''}`}
                onClick={onToggleRepeat}
                title="تكرار السورة"
              >
                <Repeat size={19} />
              </button>
              <button type="button" className="action-btn" onClick={onPrevSurah} title="السورة السابقة">
                <SkipForward size={20} />
              </button>
              <button type="button" className="full-player-play" onClick={onTogglePlay}>
                {isPlaying ? <Pause size={28} /> : <Play size={28} />}
              </button>
              <button type="button" className="action-btn" onClick={onNextSurah} title="السورة التالية">
                <SkipBack size={20} />
              </button>
              <button type="button" className="action-btn" onClick={onStop} title="إيقاف">
                <Square size={18} />
              </button>
            </div>

            <div className="full-player-extras">
              <div className="full-player-speed">
                <span>السرعة:</span>
                {[0.75, 1, 1.25, 1.5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`suggestion-chip ${playbackRate === r ? 'active-chip' : ''}`}
                    onClick={() => onChangeRate(r)}
                  >
                    {r}x
                  </button>
                ))}
                {onToggleContinuous && (
                  <button
                    type="button"
                    className={`suggestion-chip ${continuousPlay ? 'active-chip' : ''}`}
                    onClick={onToggleContinuous}
                    title="التشغيل المتواصل للسور"
                  >
                    <ListVideo size={14} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '4px' }} />
                    متواصل
                  </button>
                )}
              </div>
              <div className="full-player-volume">
                <Volume2 size={18} color="var(--primary)" />
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
                />
              </div>
            </div>
          </MotionDiv>
        </MotionDiv>
      )}
    </AnimatePresence>
  );
}
