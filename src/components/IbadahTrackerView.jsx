import React from 'react';
import { CheckSquare, CheckCircle2, HeartHandshake } from 'lucide-react';
import { formatArabicDate } from '../utils/dateLocale';

const IBADAH_ITEMS = [
  { key: 'fajr', label: 'صلاة الفجر', group: 'الصلوات الخمس' },
  { key: 'dhuhr', label: 'صلاة الظهر', group: 'الصلوات الخمس' },
  { key: 'asr', label: 'صلاة العصر', group: 'الصلوات الخمس' },
  { key: 'maghrib', label: 'صلاة المغرب', group: 'الصلوات الخمس' },
  { key: 'isha', label: 'صلاة العشاء', group: 'الصلوات الخمس' },
  { key: 'quran', label: 'ورد القرآن الكريم', group: 'القرآن والأذكار' },
  { key: 'morning', label: 'أذكار الصباح', group: 'القرآن والأذكار' },
  { key: 'evening', label: 'أذكار المساء', group: 'القرآن والأذكار' },
  { key: 'hifz', label: 'الحفظ والمراجعة', group: 'القرآن والأذكار' },
];

export default function IbadahTrackerView({ ibadahLog, onToggleIbadah }) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayData = ibadahLog[todayKey] || {};
  const completedCount = IBADAH_ITEMS.filter((i) => todayData[i.key]).length;
  const pct = Math.round((completedCount / IBADAH_ITEMS.length) * 100);

  // Last 7 days stats
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const dayObj = ibadahLog[key] || {};
    const done = IBADAH_ITEMS.filter((item) => dayObj[item.key]).length;
    return {
      key,
      label: formatArabicDate(d, { weekday: 'short' }),
      pct: Math.round((done / IBADAH_ITEMS.length) * 100),
    };
  });

  const activeDaysInMonth = Object.keys(ibadahLog).filter((k) => {
    const dayObj = ibadahLog[k] || {};
    return Object.values(dayObj).some(Boolean);
  }).length;

  const encouragingMsg =
    pct === 100
      ? 'ما شاء الله! أتممت جميع عباداتك اليوم، ثبّتك الله وتقبل منك.'
      : pct >= 50
      ? 'أحسنت! استمر بخطوات ثابتة، فأحب الأعمال إلى الله أدومها وإن قل.'
      : 'ابدأ بخطوة يسيرة الآن، فالله يحب من عبده الإقبال والدعاء.';

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <CheckSquare size={24} color="var(--primary)" />
          <h2>متابعة العبادات</h2>
        </div>
        <p>تابع صلواتك وأذكارك ووردك اليومي بهدوء وتشجيع</p>
        <div className="stats-mini-row">
          <div className="stat-mini-box">
            <strong>{pct}%</strong>
            <span>إنجاز اليوم</span>
          </div>
          <div className="stat-mini-box">
            <strong>{activeDaysInMonth}</strong>
            <span>أيام المتابعة</span>
          </div>
        </div>
      </div>

      <div className="card ibadah-msg-card">
        <HeartHandshake size={20} color="var(--primary)" />
        <span>{encouragingMsg}</span>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>قائمة اليوم ({completedCount} / {IBADAH_ITEMS.length})</h3>
        <div className="ibadah-checklist">
          {IBADAH_ITEMS.map((item) => {
            const done = !!todayData[item.key];
            return (
              <button
                key={item.key}
                type="button"
                className={`ibadah-check-item ${done ? 'done' : ''}`}
                onClick={() => onToggleIbadah(todayKey, item.key)}
              >
                <div>
                  <strong>{item.label}</strong>
                  <small>{item.group}</small>
                </div>
                <span className={`reciter-item-check ${done ? 'active' : ''}`}>
                  {done && <CheckCircle2 size={16} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.85rem', fontSize: '1rem' }}>التقدم الأسبوعي (آخر 7 أيام)</h3>
        <div className="weekly-bars-grid">
          {last7Days.map((day) => (
            <div key={day.key} className="weekly-bar-col">
              <div className="weekly-bar-track">
                <div className="weekly-bar-fill" style={{ height: `${Math.max(6, day.pct)}%` }} />
              </div>
              <small>{day.label}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
