import React, { useState } from 'react';
import { Calendar, Moon, Award, CheckCircle, Plus, Trash2, Info } from 'lucide-react';
import ImeInput from './ImeInput';
import { ISLAMIC_EVENTS } from '../data/islamicContent';
import { CHALLENGES_DATA } from '../data/challenges';

export function HijriCalendarView({ hijriDateStr, notify }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [reminders, setReminders] = useState(() =>
    JSON.parse(localStorage.getItem('calendar_reminders') || '[]')
  );
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDate, setNoteDate] = useState('');

  const targetDate = new Date();
  targetDate.setMonth(targetDate.getMonth() + monthOffset);
  let monthLabel = '';
  try {
    monthLabel = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      month: 'long',
      year: 'numeric',
    }).format(targetDate);
  } catch {
    monthLabel = hijriDateStr;
  }

  const addReminder = () => {
    if (!noteTitle.trim()) return;
    const next = [{ id: Date.now(), title: noteTitle.trim(), date: noteDate || hijriDateStr }, ...reminders];
    setReminders(next);
    localStorage.setItem('calendar_reminders', JSON.stringify(next));
    setNoteTitle('');
    setNoteDate('');
    notify?.('تمت إضافة التذكير في التقويم', 'success');
  };

  const removeReminder = (id) => {
    const next = reminders.filter((r) => r.id !== id);
    setReminders(next);
    localStorage.setItem('calendar_reminders', JSON.stringify(next));
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Calendar size={24} color="var(--primary)" />
          <h2>التقويم الهجري</h2>
        </div>
        <p>اليوم: {hijriDateStr || monthLabel}</p>
        <div className="tafsir-nav-btns">
          <button type="button" className="setting-action-pill" onClick={() => setMonthOffset((m) => m - 1)}>
            الشهر السابق
          </button>
          <span className="suggestion-chip">{monthLabel}</span>
          <button type="button" className="setting-action-pill" onClick={() => setMonthOffset((m) => m + 1)}>
            الشهر التالي
          </button>
        </div>
      </div>

      <div className="card ibadah-msg-card">
        <Info size={18} color="var(--primary)" />
        <span>ملاحظة: قد تختلف التواريخ الهجرية المحسوبة بيوم واحد تبعاً للرؤية الشرعية المحلية للهلال.</span>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>أبرز المناسبات الإسلامية</h3>
        <div className="tasbih-history-list">
          {ISLAMIC_EVENTS.map((ev) => (
            <div key={`${ev.month}-${ev.day}`} className="calendar-event-item">
              <div>
                <strong>{ev.title}</strong>
                <small>{ev.desc}</small>
              </div>
              <span className="search-result-badge">{ev.day} / {ev.month} هـ</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.65rem', fontSize: '1rem' }}>تذكيراتي الخاصة</h3>
        <div className="hifz-grid-inputs">
          <ImeInput
            type="text"
            placeholder="مناسبة أو تذكير (مثلاً: صيام الإثنين والخميس)"
            value={noteTitle}
            onChange={(val) => setNoteTitle(val)}
          />
          <ImeInput
            type="text"
            placeholder="التاريخ (اختياري)"
            value={noteDate}
            onChange={(val) => setNoteDate(val)}
          />
          <button type="button" className="login-btn w-full" style={{ justifyContent: 'center' }} onClick={addReminder}>
            <Plus size={17} />
            <span>حفظ التذكير</span>
          </button>
        </div>
        {reminders.length > 0 && (
          <div className="tasbih-history-list" style={{ marginTop: '0.85rem' }}>
            {reminders.map((r) => (
              <div key={r.id} className="tasbih-history-item">
                <div>
                  <strong>{r.title}</strong>
                  <small style={{ display: 'block', color: 'var(--text-muted)' }}>{r.date}</small>
                </div>
                <button type="button" className="action-btn" onClick={() => removeReminder(r.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function RamadanModeView({ prayerTimes, onNavigate }) {
  const [fastingDays, setFastingDays] = useState(() =>
    JSON.parse(localStorage.getItem('ramadan_fasting') || '[]')
  );
  const [lastTenNights, setLastTenNights] = useState(() =>
    JSON.parse(localStorage.getItem('ramadan_last_ten') || '[]')
  );

  const toggleFast = (day) => {
    const next = fastingDays.includes(day)
      ? fastingDays.filter((d) => d !== day)
      : [...fastingDays, day];
    setFastingDays(next);
    localStorage.setItem('ramadan_fasting', JSON.stringify(next));
  };

  const toggleNight = (night) => {
    const next = lastTenNights.includes(night)
      ? lastTenNights.filter((n) => n !== night)
      : [...lastTenNights, night];
    setLastTenNights(next);
    localStorage.setItem('ramadan_last_ten', JSON.stringify(next));
  };

  return (
    <div className="section-page">
      <div className="home-hero-card">
        <div className="home-hero-content">
          <div className="home-hero-pill">
            <Moon size={14} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '4px' }} />
            <span>رمضان المبارك</span>
          </div>
          <h2>وضع رمضان</h2>
          <p className="home-hero-ayah">شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ</p>
        </div>
      </div>

      <div className="journey-stats-grid">
        <div className="card journey-stat-card">
          <span>أذان الفجر (نهاية السحور)</span>
          <strong>{prayerTimes?.Fajr ? String(prayerTimes.Fajr).split(' ')[0] : '--:--'}</strong>
        </div>
        <div className="card journey-stat-card">
          <span>أذان المغرب (الإفطار)</span>
          <strong>{prayerTimes?.Maghrib ? String(prayerTimes.Maghrib).split(' ')[0] : '--:--'}</strong>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.65rem', fontSize: '1rem' }}>متابعة الصيام ({fastingDays.length} / 30)</h3>
        <div className="khatma-days-grid">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => {
            const done = fastingDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                className={`khatma-day-cell ${done ? 'done' : ''}`}
                onClick={() => toggleFast(day)}
              >
                <span>{day}</span>
                {done && <CheckCircle size={14} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.65rem', fontSize: '1rem' }}>العشر الأواخر وليلة القدر</h3>
        <div className="hifz-ayah-grid">
          {Array.from({ length: 10 }, (_, i) => 21 + i).map((night) => {
            const done = lastTenNights.includes(night);
            return (
              <button
                key={night}
                type="button"
                className={`hifz-ayah-cell ${done ? 'done' : ''}`}
                onClick={() => toggleNight(night)}
              >
                <span>ليلة {night}</span>
              </button>
            );
          })}
        </div>
        <div className="tafsir-nav-btns" style={{ marginTop: '0.9rem' }}>
          <button type="button" className="login-btn" onClick={() => onNavigate('khatma')}>
            خطة ختم القرآن
          </button>
          <button type="button" className="setting-action-pill" onClick={() => onNavigate('adhkar')}>
            أدعية وأذكار
          </button>
        </div>
      </div>
    </div>
  );
}

export function DailyChallengesView({ hijriDay, challengeCompleted, onCompleteDaily }) {
  const [completedHistory, setCompletedHistory] = useState(() =>
    JSON.parse(localStorage.getItem('completed_challenges_days') || '[]')
  );

  const toggleDayChallenge = (dayNum) => {
    const next = completedHistory.includes(dayNum)
      ? completedHistory.filter((d) => d !== dayNum)
      : [...completedHistory, dayNum];
    setCompletedHistory(next);
    localStorage.setItem('completed_challenges_days', JSON.stringify(next));
  };

  const todayItem = CHALLENGES_DATA[(Math.max(1, hijriDay) - 1) % CHALLENGES_DATA.length];

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Award size={24} color="var(--primary)" />
          <h2>التحدي اليومي (30 يوماً)</h2>
        </div>
        <p>تحديات روحانية اختيارية مشجعة لبناء عادات إيمانية ثابتة</p>
      </div>

      <div className="card">
        <span className="search-result-badge">تحدي اليوم {hijriDay}</span>
        <h3 style={{ margin: '0.6rem 0 0.35rem', color: 'var(--primary)' }}>{todayItem.title}</h3>
        <p style={{ fontSize: '0.95rem' }}>{todayItem.desc}</p>
        <div className="challenge-evidence-box">
          <p>"{todayItem.evidence}"</p>
          <small>- {todayItem.source}</small>
        </div>
        <button
          type="button"
          className="login-btn w-full"
          style={{ justifyContent: 'center' }}
          onClick={() => {
            onCompleteDaily();
            if (!completedHistory.includes(hijriDay)) toggleDayChallenge(hijriDay);
          }}
          disabled={challengeCompleted}
        >
          <CheckCircle size={18} />
          <span>{challengeCompleted ? 'تقبل الله منك!' : 'أتممت التحدي بحمد الله'}</span>
        </button>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>جميع التحديات ({completedHistory.length} / 30)</h3>
        <div className="search-results-list">
          {CHALLENGES_DATA.map((ch) => {
            const done = completedHistory.includes(ch.day);
            return (
              <button
                key={ch.day}
                type="button"
                className={`ibadah-check-item ${done ? 'done' : ''}`}
                onClick={() => toggleDayChallenge(ch.day)}
              >
                <div style={{ textAlign: 'right' }}>
                  <strong>اليوم {ch.day}: {ch.title}</strong>
                  <small>{ch.desc}</small>
                </div>
                <span className={`reciter-item-check ${done ? 'active' : ''}`}>
                  {done && <CheckCircle size={15} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
