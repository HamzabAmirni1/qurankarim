import React from 'react';
import { TrendingUp, BarChart3, BookOpen, GraduationCap, BookCheck, Calendar } from 'lucide-react';

export default function JourneyStatsView({
  mode = 'journey',
  activityStats,
  khatmaPlan,
  completedKhatmaDays,
  hifzPlansCount,
  memorizedAyahsTotal,
  favoritesCount,
  favoriteAyahsCount,
}) {
  const {
    surahsOpened = [],
    totalPagesRead = 0,
    readingDays = [],
    totalTasbih = 0,
  } = activityStats || {};

  const khatmaPct = khatmaPlan
    ? Math.min(100, Math.round((completedKhatmaDays.length / Math.max(1, khatmaPlan.days)) * 100))
    : 0;

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          {mode === 'stats' ? <BarChart3 size={24} color="var(--primary)" /> : <TrendingUp size={24} color="var(--primary)" />}
          <h2>{mode === 'stats' ? 'الإحصائيات الشخصية' : 'رحلتي مع القرآن'}</h2>
        </div>
        <p>إحصائيات حقيقية مبنية على نشاطك الفعلي داخل التطبيق</p>
      </div>

      <div className="journey-stats-grid">
        <div className="card journey-stat-card">
          <BookOpen size={22} color="var(--primary)" />
          <strong>{totalPagesRead}</strong>
          <span>صفحة مقروءة</span>
        </div>
        <div className="card journey-stat-card">
          <BookCheck size={22} color="var(--primary)" />
          <strong>{surahsOpened.length}</strong>
          <span>سورة تم تصفحها</span>
        </div>
        <div className="card journey-stat-card">
          <GraduationCap size={22} color="var(--primary)" />
          <strong>{memorizedAyahsTotal}</strong>
          <span>آية محفوظة</span>
        </div>
        <div className="card journey-stat-card">
          <Calendar size={22} color="var(--primary)" />
          <strong>{readingDays.length}</strong>
          <span>أيام القراءة</span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.65rem', fontSize: '1rem' }}>تقدم ختم القرآن</h3>
        {khatmaPlan ? (
          <>
            <div className="hifz-progress-meta">
              <span>{completedKhatmaDays.length} / {khatmaPlan.days} يوماً</span>
              <span>{khatmaPct}%</span>
            </div>
            <div className="home-progress-track">
              <div className="home-progress-fill" style={{ width: `${khatmaPct}%` }} />
            </div>
          </>
        ) : (
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            لم تبدأ خطة ختمة بعد. يمكنك إعداد خطة مخصصة من قسم "خطة ختم القرآن".
          </p>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>ملخص النشاط</h3>
        <div className="tasbih-history-list">
          <div className="tasbih-history-item">
            <span>خطط الحفظ النشطة</span>
            <strong>{hifzPlansCount}</strong>
          </div>
          <div className="tasbih-history-item">
            <span>السور المفضلة</span>
            <strong>{favoritesCount}</strong>
          </div>
          <div className="tasbih-history-item">
            <span>الآيات المفضلة</span>
            <strong>{favoriteAyahsCount}</strong>
          </div>
          <div className="tasbih-history-item">
            <span>مجموع التسبيحات</span>
            <strong>{totalTasbih}</strong>
          </div>
        </div>
      </div>

      {readingDays.length > 0 && (
        <div className="card">
          <h3 style={{ marginBottom: '0.65rem', fontSize: '1rem' }}>سجل أيام النشاط</h3>
          <div className="search-suggestions" style={{ justifyContent: 'flex-start' }}>
            {readingDays.slice(-14).map((d) => (
              <span key={d} className="suggestion-chip">
                {d}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
