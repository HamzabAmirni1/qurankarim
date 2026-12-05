import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Headphones,
  BookCheck,
  MoonStar,
  ChevronLeft,
  ChevronRight,
  Check,
  Sparkles,
} from 'lucide-react';

const MotionDiv = motion.div;

const SLIDES = [
  {
    id: 'welcome',
    icon: BookOpen,
    badge: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    title: 'مرحباً بك في تطبيق القرآن الكريم',
    description:
      'رفيقك اليومي لتلاوة كتاب الله الكريم، الاستماع لأعذب التلاوات، ومتابعة وردك اليومي بكل سهولة ويسر.',
    highlights: ['واجهة عربية مريحة للعين', 'وضع ليلي ونهاري ومقروئية عالية'],
  },
  {
    id: 'audio',
    icon: Headphones,
    badge: 'استماع وتحميل MP3',
    title: 'تلاوات خاشعة وتحميل مباشر',
    description:
      'اختر من بين أشهر القراء في العالم الإسلامي، تحكّم في التشغيل من شاشة القفل، وحمّل السور مباشرة على هاتفك.',
    highlights: ['عشرات القراء المشهورين', 'حفظ السور على الهاتف للاستماع لاحقاً'],
  },
  {
    id: 'reading',
    icon: BookCheck,
    badge: 'قراءة • تفسير • ختمة',
    title: 'مصحف مريح وخطة ختمة ذكية',
    description:
      'اضغط على أي آية لحفظ موضع توقفك وعرض التفسير الميسر فوراً، مع منظم يومي مخصص لختم القرآن الكريم.',
    highlights: ['تغيير حجم الخط ولون الخلفية', 'حفظ تلقائي لآخر آية قرأتها'],
  },
  {
    id: 'daily',
    icon: MoonStar,
    badge: 'مواقيت • أذكار • تحدي 30 يوم',
    title: 'أذكارك ومواقيت الصلاة بدقة',
    description:
      'احصل على مواقيت الصلاة حسب مدينتك أو موقعك الجغرافي مع عدّاد الصلاة القادمة، حصن المسلم، وتحدي يومي.',
    highlights: ['تحديد الموقع التلقائي عبر GPS', 'أذكار الصباح والمساء والأدعية'],
    isLast: true,
  },
];

export default function Onboarding({ onComplete }) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const current = SLIDES[step];
  const IconComponent = current.icon;
  const isLast = step === SLIDES.length - 1;

  const goNext = () => {
    if (isLast) {
      onComplete();
      return;
    }
    setDirection(1);
    setStep((s) => Math.min(SLIDES.length - 1, s + 1));
  };

  const goPrev = () => {
    if (step === 0) return;
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  };

  const goTo = (idx) => {
    if (idx === step) return;
    setDirection(idx > step ? 1 : -1);
    setStep(idx);
  };

  const handleDragEnd = (_event, info) => {
    // RTL swipe: swiping right advances in RTL or left depending on gesture; support intuitive swipe
    if (info.offset.x > 60 && !isLast) {
      goNext();
    } else if (info.offset.x < -60 && step > 0) {
      goPrev();
    }
  };

  return (
    <div className="onboarding-screen">
      <div className="onboarding-bg-glow" />

      <div className="onboarding-topbar">
        <button type="button" className="onboarding-skip-btn" onClick={onComplete}>
          تخطي
        </button>
        <div className="onboarding-step-count">
          {step + 1} / {SLIDES.length}
        </div>
      </div>

      <div className="onboarding-stage">
        <AnimatePresence mode="wait" custom={direction}>
          <MotionDiv
            key={current.id}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? -40 : 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction > 0 ? 40 : -40 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
            className="onboarding-card"
          >
            <div className="onboarding-icon-ring">
              <div className="onboarding-icon-inner">
                <IconComponent size={52} strokeWidth={1.8} />
              </div>
            </div>

            <div className="onboarding-badge">
              <Sparkles size={14} />
              <span>{current.badge}</span>
            </div>

            <h1 className="onboarding-title">{current.title}</h1>
            <p className="onboarding-desc">{current.description}</p>

            <div className="onboarding-highlights">
              {current.highlights.map((item, i) => (
                <div key={i} className="onboarding-highlight-item">
                  <Check size={16} className="onboarding-check-icon" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {current.isLast && (
              <div className="onboarding-credit">
                بإشراف المطور حمزة اعمرني • متاح كتطبيق APK وعلى الويب qurankarimapp.netlify.app
              </div>
            )}
          </MotionDiv>
        </AnimatePresence>
      </div>

      <div className="onboarding-footer">
        <div className="onboarding-dots">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`صفحة ${idx + 1}`}
              className={`onboarding-dot ${idx === step ? 'active' : ''}`}
              onClick={() => goTo(idx)}
            />
          ))}
        </div>

        <div className="onboarding-actions">
          {step > 0 && (
            <button type="button" className="onboarding-prev-btn" onClick={goPrev}>
              <ChevronRight size={20} />
              <span>السابق</span>
            </button>
          )}
          <button type="button" className="onboarding-next-btn" onClick={goNext}>
            <span>{isLast ? 'ابدأ الآن' : 'التالي'}</span>
            {isLast ? <Check size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>
      </div>
    </div>
  );
}
