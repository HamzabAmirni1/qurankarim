import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Bookmark,
  BookCheck,
  Sparkles,
  Compass,
  MapPin,
  ArrowLeft,
  Globe,
  Headphones,
  CircleDot,
  Play,
  Share2,
  Heart,
  CheckCircle,
  TrendingUp,
  Bot,
  DownloadCloud,
} from 'lucide-react';
import { DAILY_VERSES, VERIFIED_HADITHS } from '../data/islamicContent';
import { formatArabicDate, toLatinDigits } from '../utils/dateLocale';
import { CHALLENGES_DATA, MOROCCAN_CITIES } from '../data/challenges';
import { isNativePlatform } from '../mobile';
import { DEFAULT_APPS_UPDATE_URL } from '../services/remoteConfigService';
import { t } from '../i18n';

const PRAYERS_LIST = [
  { key: 'Fajr', name: 'الفجر' },
  { key: 'Sunrise', name: 'الشروق' },
  { key: 'Dhuhr', name: 'الظهر' },
  { key: 'Asr', name: 'العصر' },
  { key: 'Maghrib', name: 'المغرب' },
  { key: 'Isha', name: 'العشاء' },
];

const QUICK_ACCESS = [
  { id: 'ai-assistant', title: 'المساعد الذكي', subtitle: 'إجابات وتفسير بالذكاء', icon: Bot },
  { id: 'mushaf', title: 'القرآن الكريم', subtitle: 'مصحف 114 سورة', icon: BookOpen },
  { id: 'surahs', title: 'الاستماع للقرآن', subtitle: 'تلاوات وتحميل', icon: Headphones },
  { id: 'downloads', title: 'التنزيلات', subtitle: 'الاستماع أوفلاين', icon: DownloadCloud },
  { id: 'adhkar', title: 'الأذكار', subtitle: 'حصن المسلم', icon: Sparkles },
  { id: 'tasbih', title: 'المسبحة', subtitle: 'عدّاد إلكتروني', icon: CircleDot },
  { id: 'qibla', title: 'اتجاه القبلة', subtitle: 'بوصلة دقيقة', icon: Compass },
  { id: 'khatma', title: 'خطة الختم', subtitle: 'جدول يومي', icon: BookCheck },
];

const toEnDigits = (s) =>
  String(s || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

function computePrayerCountdownStr(prayerTimes) {
  if (!prayerTimes) return null;
  const now = new Date();
  const keys = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  let minDiff = Infinity;

  for (const k of keys) {
    const timeStr = toEnDigits(prayerTimes[k]).split(' ')[0];
    const [h, m] = timeStr.split(':');
    const ph = parseInt(h, 10);
    const pm = parseInt(m, 10);
    if (Number.isNaN(ph) || Number.isNaN(pm)) continue;
    const pDate = new Date();
    pDate.setHours(ph, pm, 0, 0);
    const diff = pDate - now;
    if (diff >= 0 && diff < minDiff) {
      minDiff = diff;
    }
  }

  if (minDiff === Infinity && prayerTimes.Fajr) {
    const timeStr = toEnDigits(prayerTimes.Fajr).split(' ')[0];
    const [h, m] = timeStr.split(':');
    const ph = parseInt(h, 10);
    const pm = parseInt(m, 10);
    if (!Number.isNaN(ph) && !Number.isNaN(pm)) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(ph, pm, 0, 0);
      minDiff = tomorrow - now;
    }
  }

  if (!Number.isFinite(minDiff) || minDiff < 0) return null;
  const hrs = Math.floor(minDiff / 3600000).toString().padStart(2, '0');
  const mins = Math.floor((minDiff % 3600000) / 60000).toString().padStart(2, '0');
  const secs = Math.floor((minDiff % 60000) / 1000).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function LivePrayerCountdown({ prayerTimes, fallback }) {
  const [countdown, setCountdown] = useState(() => computePrayerCountdownStr(prayerTimes) || fallback);

  useEffect(() => {
    if (!prayerTimes) return undefined;
    const id = setInterval(() => {
      const val = computePrayerCountdownStr(prayerTimes);
      if (val) setCountdown(val);
    }, 1000);
    return () => clearInterval(id);
  }, [prayerTimes]);

  return <strong>{prayerTimes ? (computePrayerCountdownStr(prayerTimes) && countdown) : fallback}</strong>;
}

export default function HomeView({
  language,
  city,
  hijriDateStr,
  hijriDay,
  prayerTimes,
  nextPrayerInfo,
  currentPrayerKey,
  lastRead,
  surahs,
  dailyStats,
  challengeCompleted,
  onCompleteChallenge,
  onNavigate,
  onOpenReading,
  onListenVerse,
  onShareText,
  onFavoriteVerse,
  onOpenSite,
  onChangeCity,
  onDetectLocation,
}) {
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityDraft, setCityDraft] = useState(city || 'Casablanca');
  const hour = new Date().getHours();
  const greetingText = hour < 17 ? t(language, 'greetingMorning') : t(language, 'greetingEvening');
  const gregorianDate = formatArabicDate(new Date(), {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const [dayOfYear] = React.useState(() => {
    const d = new Date();
    return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
  });
  const verseOfDay = DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
  const hadithOfDay = VERIFIED_HADITHS[dayOfYear % VERIFIED_HADITHS.length];
  const dailyChallenge = CHALLENGES_DATA[(Math.max(1, hijriDay) - 1) % CHALLENGES_DATA.length];

  const lastReadSurahObj = lastRead
    ? surahs.find((s) => s.id === lastRead.surahId)
    : surahs[0];
  const totalAyahsInLast = lastReadSurahObj?.numberOfAyahs || 7;
  const readingPercent = lastRead
    ? Math.min(100, Math.round((lastRead.ayahNumber / totalAyahsInLast) * 100))
    : 0;

  const {
    pagesReadToday = 0,
    ayahsMemorized = 0,
    adhkarToday = 0,
    prayersLoggedToday = 0,
    totalReadingDays = 0,
  } = dailyStats || {};

  const goalItems = [
    { label: 'قراءة القرآن (صفحات)', val: pagesReadToday, target: 4 },
    { label: 'حفظ الآيات', val: ayahsMemorized, target: 5 },
    { label: 'الأذكار اليومية', val: adhkarToday, target: 10 },
    { label: 'الصلوات المسجلة', val: prayersLoggedToday, target: 5 },
  ];

  const isWebSite = !isNativePlatform();

  return (
    <div className="home-view">
      {/* Website-only Android APK Install Banner */}
      {isWebSite && (
        <section className="card web-apk-banner">
          <div className="web-apk-banner-info">
            <div className="web-apk-icon">
              <DownloadCloud size={22} />
            </div>
            <div>
              <strong>ثبّت تطبيق القرآن الكريم للأندرويد (APK)</strong>
              <p>استماع وتحميل السور والروايات والخطوط بدون إنترنت. تطبيق رسمي موقّع — إذا ظهر تحذير المتصفح المعتاد لأي ملف APK من خارج المتجر اضغط «تنزيل على أي حال» ثم «تثبيت».</p>
            </div>
          </div>
          <div className="web-apk-actions">
            <a
              href="/QuranKarim.apk"
              download="QuranKarim.apk"
              className="login-btn"
              style={{ textDecoration: 'none', padding: '0.6rem 1.1rem', fontSize: '0.86rem' }}
            >
              <DownloadCloud size={16} />
              <span>تحميل التطبيق (APK)</span>
            </a>
            <a
              href={DEFAULT_APPS_UPDATE_URL}
              target="_blank"
              rel="noreferrer"
              className="home-dev-more"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
            >
              صفحة التطبيقات
            </a>
          </div>
        </section>
      )}

      {/* B. Daily Salutation & Dates */}
      <section className="home-greeting-bar">
        <div className="home-greeting-title">{greetingText}</div>
        <div className="home-greeting-dates">
          <span>{gregorianDate}</span>
          {hijriDateStr && (
            <>
              <span>•</span>
              <span className="home-hijri-pill">{toLatinDigits(hijriDateStr)}</span>
            </>
          )}
        </div>
      </section>

      {/* C. Prayer Times Card */}
      <section className="card home-prayer-card" onClick={() => onNavigate('prayers')} style={{ cursor: 'pointer' }}>
        <div className="home-prayer-top">
          <div>
            <span className="home-prayer-label">{t(language, 'nextPrayer')}</span>
            <div className="home-prayer-next">
              <h3>{nextPrayerInfo.name}</h3>
              {nextPrayerInfo.time && (
                <span className="home-prayer-exact">{nextPrayerInfo.time}</span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
              <button
                type="button"
                className="home-prayer-city"
                style={{ background: 'rgba(4,120,87,0.1)', border: '1px solid rgba(4,120,87,0.22)', borderRadius: '999px', padding: '0.24rem 0.7rem', cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setCityDraft(city || 'Casablanca');
                  setCityPickerOpen(true);
                }}
              >
                <MapPin size={14} color="var(--primary)" />
                <span>{city}</span>
                <small style={{ color: 'var(--primary)', fontWeight: 800, marginInlineStart: '4px' }}>• تغيير</small>
              </button>
              {onDetectLocation && (
                <button
                  type="button"
                  style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '999px', padding: '0.24rem 0.7rem', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDetectLocation();
                  }}
                >
                  <Compass size={12} />
                  <span>GPS دقيق</span>
                </button>
              )}
            </div>
          </div>
          <div className="home-countdown-box">
            <small>{t(language, 'remaining')}</small>
            <LivePrayerCountdown prayerTimes={prayerTimes} fallback={nextPrayerInfo.countdown} />
          </div>
        </div>

        {prayerTimes && (
          <div className="home-prayers-strip-6">
            {PRAYERS_LIST.map((p) => {
              const isCurrent = currentPrayerKey === p.key;
              const isNext = nextPrayerInfo.key === p.key;
              return (
                <div
                  key={p.key}
                  className={`home-prayer-chip ${isCurrent ? 'current' : ''} ${isNext ? 'next' : ''}`}
                >
                  <span>{p.name}</span>
                  <strong>{String(prayerTimes[p.key] || '').split(' ')[0]}</strong>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Quran Hero Card */}
      <section className="home-hero-card">
        <div className="home-hero-pattern" aria-hidden="true" />
        <div className="home-hero-content">
          <h2>تطبيق القرآن الكريم</h2>
          <p className="home-hero-ayah">وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</p>
          <div className="home-hero-actions">
            <button type="button" className="home-hero-cta" onClick={() => onNavigate('mushaf')}>
              <BookOpen size={18} />
              <span>ابدأ القراءة الآن</span>
            </button>
            <button type="button" className="home-hero-secondary" onClick={() => onNavigate('surahs')}>
              <Headphones size={17} />
              <span>الاستماع والتحميل</span>
            </button>
          </div>
        </div>
      </section>

      {/* D. Continue Reading Card */}
      <section className="card home-continue-card">
        <div className="home-continue-top">
          <div className="home-continue-badge">
            <Bookmark size={20} />
          </div>
          <div className="home-continue-text">
            <span className="home-section-kicker">{t(language, 'continueReading')}</span>
            {lastRead ? (
              <>
                <h3>سورة {lastRead.surahName}</h3>
                <p>
                  آية {lastRead.ayahNumber}
                  {lastReadSurahObj?.start_page ? ` • صفحة ${lastReadSurahObj.start_page}` : ''} • {readingPercent}%
                </p>
              </>
            ) : (
              <>
                <h3>ابدأ قراءة المصحف الشريف</h3>
                <p>يتم حفظ موضع توقفك تلقائياً عند الضغط على أي آية</p>
              </>
            )}
          </div>
          <button
            type="button"
            className="home-continue-btn"
            onClick={() => onOpenReading(lastReadSurahObj || surahs[0])}
            disabled={!surahs.length}
          >
            <span>{lastRead ? 'متابعة' : 'قراءة'}</span>
            <ArrowLeft size={16} />
          </button>
        </div>
        {lastRead && (
          <div className="home-progress-track">
            <div className="home-progress-fill" style={{ width: `${readingPercent}%` }} />
          </div>
        )}
      </section>

      {/* E. Daily Goals Card */}
      <section className="card home-goals-card">
        <div className="home-section-head">
          <h3>{t(language, 'dailyGoal')}</h3>
          <button type="button" className="home-text-link" onClick={() => onNavigate('ibadah')}>
            متابعة العبادات
          </button>
        </div>
        <div className="home-goals-grid">
          {goalItems.map((g) => {
            const pct = Math.min(100, Math.round((g.val / g.target) * 100));
            return (
              <div key={g.label} className="home-goal-item">
                <div className="home-goal-meta">
                  <span>{g.label}</span>
                  <strong>{pct}%</strong>
                </div>
                <div className="home-progress-track">
                  <div className="home-progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* F. Quick Access Grid */}
      <section className="home-quick-section">
        <div className="home-section-head">
          <h3>{t(language, 'quickAccess')}</h3>
          <button type="button" className="home-text-link" onClick={() => onNavigate('ramadan')}>
            وضع رمضان
          </button>
        </div>
        <div className="home-quick-grid">
          {QUICK_ACCESS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="card home-quick-card"
                onClick={() => onNavigate(item.id)}
              >
                <div className="home-quick-icon">
                  <Icon size={21} />
                </div>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </button>
            );
          })}
        </div>
      </section>

      {/* G. Verse of the Day */}
      <section className="card home-daily-card">
        <div className="home-section-head">
          <h3>{t(language, 'verseOfDay')}</h3>
          <span className="home-source-pill">
            سورة {verseOfDay.surahName} • آية {verseOfDay.ayahNumber}
          </span>
        </div>
        <p className="home-verse-arabic">{verseOfDay.text}</p>
        <p className="home-verse-trans">{verseOfDay.translation}</p>
        <div className="home-daily-actions">
          <button type="button" className="action-btn" onClick={() => onListenVerse(verseOfDay)}>
            <Play size={16} />
          </button>
          <button type="button" className="action-btn" onClick={() => onFavoriteVerse(verseOfDay)}>
            <Heart size={16} />
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={() =>
              onShareText({
                title: `آية اليوم - سورة ${verseOfDay.surahName}`,
                text: `${verseOfDay.text}\n[${verseOfDay.surahName}: ${verseOfDay.ayahNumber}]\n${verseOfDay.translation}`,
              })
            }
          >
            <Share2 size={16} />
          </button>
        </div>
      </section>

      {/* H. Hadith of the Day */}
      <section className="card home-daily-card">
        <div className="home-section-head">
          <h3>{t(language, 'hadithOfDay')}</h3>
          <span className="home-source-pill">
            {hadithOfDay.collection} ({hadithOfDay.reference})
          </span>
        </div>
        <p className="home-hadith-arabic">«{hadithOfDay.arabic}»</p>
        <p className="home-verse-trans">{hadithOfDay.translation}</p>
        <div className="home-daily-actions">
          <button type="button" className="home-text-link" onClick={() => onNavigate('hadiths')}>
            المزيد من الأحاديث
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={() =>
              onShareText({
                title: 'حديث اليوم',
                text: `«${hadithOfDay.arabic}»\n[${hadithOfDay.collection} - ${hadithOfDay.reference}]`,
              })
            }
          >
            <Share2 size={16} />
          </button>
        </div>
      </section>

      {/* I. Daily Challenge & Personal Progress Summary */}
      <section className="card home-daily-card">
        <div className="home-section-head">
          <h3>{t(language, 'dailyChallenge')}</h3>
          <span className="home-source-pill">يوم {hijriDay}</span>
        </div>
        <strong style={{ display: 'block', marginBottom: '0.25rem', color: 'var(--primary)' }}>
          {dailyChallenge.title}
        </strong>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.8rem' }}>
          {dailyChallenge.desc}
        </p>
        <div className="home-daily-actions" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="login-btn"
            style={{ padding: '0.55rem 1rem', fontSize: '0.85rem' }}
            onClick={onCompleteChallenge}
            disabled={challengeCompleted}
          >
            <CheckCircle size={16} />
            <span>{challengeCompleted ? 'تم الإنجاز ✓' : 'إتمام التحدي'}</span>
          </button>
          <button type="button" className="home-text-link" onClick={() => onNavigate('journey')}>
            <TrendingUp size={15} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '4px' }} />
            رحلتي ({totalReadingDays} يوم)
          </button>
        </div>
      </section>

      {/* Compact Developer Profile Card */}
      <section className="card home-dev-card">
        <div className="home-dev-top">
          <div className="home-dev-avatar">HA</div>
          <div className="home-dev-info">
            <h3>حمزة اعمرني • Hamza Amirni</h3>
            <span>مطور ومبرمج برمجيات إسلامية</span>
          </div>
        </div>
        <p className="home-dev-bio">
          تطوير حلول رقمية نافعة لخدمة القرآن الكريم والأمة الإسلامية. متاح كتطبيق أندرويد (APK) وعلى الويب.
        </p>
        <div className="home-dev-actions">
          {isWebSite ? (
            <a
              href="/QuranKarim.apk"
              download="QuranKarim.apk"
              className="home-dev-link"
              style={{ textDecoration: 'none' }}
            >
              <DownloadCloud size={16} />
              <span>تحميل تطبيق الأندرويد (APK)</span>
            </a>
          ) : (
            <button type="button" className="home-dev-link" onClick={onOpenSite}>
              <Globe size={16} />
              <span>qurankarimapp.netlify.app</span>
            </button>
          )}
          <button type="button" className="home-dev-more" onClick={() => onNavigate('about')}>
            حول المطور
          </button>
        </div>
      </section>

      {/* Inline City & GPS Switcher Modal */}
      {cityPickerOpen && (
        <div className="apk-update-overlay" onClick={() => setCityPickerOpen(false)}>
          <div className="perm-guide-modal" onClick={(e) => e.stopPropagation()} dir="rtl">
            <h3 style={{ margin: 0 }}>تغيير المدينة وتحديد الموقع (GPS)</h3>
            <p className="perm-guide-reason">اختر مدينتك أو استخدم GPS لضبط مواقيت الصلاة بدقة:</p>
            <div className="city-input-group">
              <input
                list="home-moroccan-cities"
                type="text"
                value={cityDraft}
                onChange={(e) => setCityDraft(e.target.value)}
                placeholder="اكتب اسم المدينة..."
              />
              <datalist id="home-moroccan-cities">
                {MOROCCAN_CITIES.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', maxHeight: '140px', overflowY: 'auto' }}>
              {MOROCCAN_CITIES.slice(0, 12).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`notif-mini-pill ${cityDraft === c ? 'active' : ''}`}
                  onClick={() => setCityDraft(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="apk-update-primary-btn"
              onClick={() => {
                if (cityDraft.trim() && onChangeCity) onChangeCity(cityDraft.trim());
                setCityPickerOpen(false);
              }}
            >
              حفظ المدينة وتحديث المواقيت
            </button>
            {onDetectLocation && (
              <button
                type="button"
                className="setting-secondary-btn"
                onClick={() => {
                  setCityPickerOpen(false);
                  onDetectLocation();
                }}
              >
                <MapPin size={16} />
                <span>تحديد موقعي الآن عبر GPS</span>
              </button>
            )}
            <button type="button" className="setting-secondary-btn" onClick={() => setCityPickerOpen(false)}>
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
