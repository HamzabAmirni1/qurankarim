import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

const MotionDiv = motion.div;
const MotionP = motion.p;
const MotionH1 = motion.h1;

const MIN_SPLASH_MS = 3800;

const LIGHT_PARTICLES = [
  { id: 1, top: '12%', left: '16%', size: 4, delay: '0s', duration: '5.6s' },
  { id: 2, top: '19%', left: '80%', size: 5, delay: '0.8s', duration: '6.4s' },
  { id: 3, top: '36%', left: '11%', size: 3, delay: '1.5s', duration: '5.8s' },
  { id: 4, top: '40%', left: '87%', size: 4, delay: '0.4s', duration: '6.8s' },
  { id: 5, top: '68%', left: '18%', size: 4, delay: '1.1s', duration: '6.1s' },
  { id: 6, top: '76%', left: '82%', size: 3, delay: '1.9s', duration: '5.5s' },
  { id: 7, top: '85%', left: '48%', size: 4, delay: '0.6s', duration: '6.3s' },
  { id: 8, top: '28%', left: '48%', size: 3, delay: '1.3s', duration: '5.9s' },
];

export default function LaunchSplash({
  visible,
  loading = false,
  progress,
  onFinish,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [minDelayDone, setMinDelayDone] = useState(false);
  const hasProgress = typeof progress === 'number' && !Number.isNaN(progress);
  const [displayProgress, setDisplayProgress] = useState(() =>
    hasProgress ? Math.max(0, Math.min(100, Math.round(progress))) : 0
  );
  const mountedAtRef = useRef(0);
  const onFinishRef = useRef(onFinish);
  const finishedRef = useRef(false);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (!visible || finishedRef.current) return undefined;
    if (!mountedAtRef.current) {
      mountedAtRef.current = Date.now();
    }
    const elapsed = Date.now() - mountedAtRef.current;
    const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, remaining);
    return () => clearTimeout(timer);
  }, [visible]);

  const targetProgress = hasProgress ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  useEffect(() => {
    if (targetProgress === null || !visible) return undefined;
    const stepTimer = setInterval(() => {
      setDisplayProgress((curr) => {
        if (curr >= targetProgress) return targetProgress;
        const delta = Math.max(1, Math.ceil((targetProgress - curr) / 5));
        return Math.min(targetProgress, curr + delta);
      });
    }, 55);
    return () => clearInterval(stepTimer);
  }, [targetProgress, visible]);

  const shownProgress = targetProgress !== null ? Math.min(targetProgress, displayProgress) : null;
  const isReadyToExit = !loading && (targetProgress === null || (targetProgress >= 100 && displayProgress >= 100));

  useEffect(() => {
    if (!visible || !minDelayDone || !isReadyToExit || finishedRef.current) return undefined;
    const exitTimer = setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (onFinishRef.current) onFinishRef.current();
    }, 180);
    return () => clearTimeout(exitTimer);
  }, [visible, minDelayDone, isReadyToExit]);

  const fadeDur = prefersReducedMotion ? 0.2 : 0.65;
  const seqDelay = (sec) => (prefersReducedMotion ? 0 : sec);
  const seqDuration = (sec) => (prefersReducedMotion ? 0.15 : sec);

  return (
    <AnimatePresence>
      {visible && (
        <MotionDiv
          key="quran-launch-splash"
          className="launch-splash-overlay"
          dir="rtl"
          lang="ar"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: fadeDur, ease: 'easeOut' } }}
          aria-label="شاشة بداية تطبيق القرآن الكريم"
        >
          <div className="launch-splash-pattern" aria-hidden="true" />
          <div className="launch-splash-arch-frame" aria-hidden="true" />
          <div className="launch-splash-center-glow" aria-hidden="true" />
          <div className="launch-splash-vignette" aria-hidden="true" />

          {!prefersReducedMotion && (
            <div className="launch-splash-particles" aria-hidden="true">
              {LIGHT_PARTICLES.map((p) => (
                <span
                  key={p.id}
                  className="launch-splash-particle"
                  style={{
                    top: p.top,
                    left: p.left,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                  }}
                />
              ))}
            </div>
          )}

          <div className="launch-splash-card">
            {/* 1. Basmala */}
            <MotionDiv
              className="launch-splash-bismillah"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: seqDelay(0.15), duration: seqDuration(0.75), ease: 'easeOut' }}
            >
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </MotionDiv>

            {/* 2. Centered Open Mushaf Emblem */}
            <MotionDiv
              className="launch-splash-emblem-wrap"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.86 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: seqDelay(0.35), duration: seqDuration(0.85), ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="launch-splash-halo" aria-hidden="true" />
              <div className="launch-splash-ring outer" aria-hidden="true" />
              <div className="launch-splash-ring inner" aria-hidden="true" />

              <div className="launch-splash-emblem">
                <svg
                  className="launch-splash-mushaf-svg"
                  viewBox="0 0 64 64"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M35.4 10.6a4.8 4.8 0 1 1-4.1 6.7 3.9 3.9 0 0 0 4.8-4.7 4.7 4.7 0 0 0-.7-2Z"
                    fill="#fde68a"
                    opacity="0.94"
                  />
                  <path
                    d="M32 23.5c-4.8-3.6-11.8-4.7-18.8-3.2-1.2.25-2.2 1.3-2.2 2.55v22.9c0 1.45 1.35 2.55 2.8 2.25 6.4-1.35 13-.35 18.2 3.1V23.5Z"
                    stroke="#ffffff"
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                    fill="rgba(255,255,255,0.08)"
                  />
                  <path
                    d="M32 23.5c4.8-3.6 11.8-4.7 18.8-3.2 1.2.25 2.2 1.3 2.2 2.55v22.9c0 1.45-1.35 2.55-2.8 2.25-6.4-1.35-13-.35-18.2 3.1V23.5Z"
                    stroke="#ffffff"
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                    fill="rgba(255,255,255,0.08)"
                  />
                  <path
                    d="M16.5 28.5c3.6-.55 7.4-.1 10.7 1.35M16.5 34.5c3.6-.55 7.4-.1 10.7 1.35M16.5 40.5c3.3-.45 6.8-.05 9.8 1.2"
                    stroke="#fde68a"
                    strokeWidth="1.65"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                  <path
                    d="M47.5 28.5c-3.6-.55-7.4-.1-10.7 1.35M47.5 34.5c-3.6-.55-7.4-.1-10.7 1.35M47.5 40.5c-3.3-.45-6.8-.05-9.8 1.2"
                    stroke="#fde68a"
                    strokeWidth="1.65"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                  <path
                    d="M20 53.5 32 49l12 4.5"
                    stroke="#fde68a"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.82"
                  />
                </svg>
              </div>
            </MotionDiv>

            {/* 3. App Title */}
            <MotionH1
              className="launch-splash-title"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: seqDelay(0.6), duration: seqDuration(0.7), ease: 'easeOut' }}
            >
              تطبيق القرآن الكريم
            </MotionH1>

            {/* 4. Subtitle */}
            <MotionP
              className="launch-splash-subtitle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: seqDelay(0.85), duration: seqDuration(0.65), ease: 'easeOut' }}
            >
              وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا • تِلَاوَةٌ وَأَذْكَارٌ وَمُوَاقِيتُ
            </MotionP>

            {/* 5. Progress Bar */}
            <MotionDiv
              className="launch-splash-progress-section"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: seqDelay(1.05), duration: seqDuration(0.55) }}
            >
              <div
                className="launch-splash-loader"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={shownProgress ?? undefined}
              >
                {shownProgress !== null ? (
                  <div
                    className="launch-splash-loader-fill"
                    style={{ width: `${shownProgress}%` }}
                  />
                ) : (
                  <div className="launch-splash-loader-indeterminate" />
                )}
              </div>
              {shownProgress !== null && (
                <span className="launch-splash-percent" aria-live="polite">
                  {shownProgress}%
                </span>
              )}
            </MotionDiv>

            <MotionDiv
              className="launch-splash-divider"
              initial={{ opacity: 0, scaleX: 0.4 }}
              animate={{ opacity: 1, scaleX: 1 }}
              transition={{ delay: seqDelay(1.18), duration: seqDuration(0.55) }}
              aria-hidden="true"
            />

            {/* 6. Developer Signature */}
            <MotionDiv
              className="launch-splash-dev"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: seqDelay(1.3), duration: seqDuration(0.6) }}
            >
              <span>إشراف وتطوير: حمزة اعمرني</span>
            </MotionDiv>
          </div>
        </MotionDiv>
      )}
    </AnimatePresence>
  );
}
