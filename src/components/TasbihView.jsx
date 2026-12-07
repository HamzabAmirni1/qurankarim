import React, { useState } from 'react';
import { CircleDot, RotateCcw, CheckCircle2 } from 'lucide-react';
import { formatArabicTime } from '../utils/dateLocale';

const PRESET_DHIKR = [
  { id: 'subhanallah', label: 'سبحان الله' },
  { id: 'alhamdulillah', label: 'الحمد لله' },
  { id: 'allahuakbar', label: 'الله أكبر' },
  { id: 'astaghfirullah', label: 'أستغفر الله' },
  { id: 'tahlil', label: 'لا إله إلا الله' },
];

export default function TasbihView({ onAddTasbihCount }) {
  const [selectedId, setSelectedId] = useState('subhanallah');
  const [target, setTarget] = useState(() => parseInt(localStorage.getItem('tasbih_target'), 10) || 33);
  const [countsByDhikr, setCountsByDhikr] = useState(() =>
    JSON.parse(localStorage.getItem('tasbih_totals') || '{}')
  );
  const [sessionCount, setSessionCount] = useState(0);
  const [history, setHistory] = useState(() =>
    JSON.parse(localStorage.getItem('tasbih_history') || '[]')
  );

  const activeDhikr = PRESET_DHIKR.find((d) => d.id === selectedId) || PRESET_DHIKR[0];
  const currentTotalForDhikr = countsByDhikr[selectedId] || 0;
  const pct = Math.min(100, Math.round((sessionCount / Math.max(1, target)) * 100));

  const handleTap = () => {
    try {
      navigator.vibrate?.(20);
    } catch { /* ignore */ }

    const nextSession = sessionCount + 1;
    setSessionCount(nextSession);

    const updatedTotals = {
      ...countsByDhikr,
      [selectedId]: (countsByDhikr[selectedId] || 0) + 1,
    };
    setCountsByDhikr(updatedTotals);
    localStorage.setItem('tasbih_totals', JSON.stringify(updatedTotals));
    onAddTasbihCount?.(1);

    if (nextSession === target) {
      try {
        navigator.vibrate?.([40, 40, 60]);
      } catch { /* ignore */ }
      const entry = {
        id: Date.now(),
        label: activeDhikr.label,
        count: target,
        time: formatArabicTime(new Date()),
      };
      const nextHistory = [entry, ...history].slice(0, 15);
      setHistory(nextHistory);
      localStorage.setItem('tasbih_history', JSON.stringify(nextHistory));
    }
  };

  const resetSession = () => {
    setSessionCount(0);
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <CircleDot size={24} color="var(--primary)" />
          <h2>المسبحة الإلكترونية</h2>
        </div>
        <p>سبّح الله واذكره في كل وقت مع حفظ مجموع تسبيحك</p>
      </div>

      <div className="categories-scroll">
        {PRESET_DHIKR.map((d) => (
          <button
            key={d.id}
            type="button"
            className={`cat-btn ${selectedId === d.id ? 'active' : ''}`}
            onClick={() => {
              setSelectedId(d.id);
              setSessionCount(0);
            }}
          >
            {d.label} ({countsByDhikr[d.id] || 0})
          </button>
        ))}
      </div>

      <div className="card tasbih-main-card">
        <div className="tasbih-target-row">
          <span>الهدف:</span>
          {[33, 99, 100, 1000].map((val) => (
            <button
              key={val}
              type="button"
              className={`suggestion-chip ${target === val ? 'active-chip' : ''}`}
              onClick={() => {
                setTarget(val);
                localStorage.setItem('tasbih_target', String(val));
                setSessionCount(0);
              }}
            >
              {val}
            </button>
          ))}
        </div>

        <h3 className="tasbih-dhikr-title">{activeDhikr.label}</h3>

        <button type="button" className="tasbih-tap-circle" onClick={handleTap}>
          <span className="tasbih-big-num">{sessionCount}</span>
          <small>من {target}</small>
        </button>

        <div className="home-progress-track" style={{ width: '100%' }}>
          <div className="home-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        {sessionCount >= target && (
          <div className="tasbih-done-banner">
            <CheckCircle2 size={18} />
            <span>أتممت {target} تسبيحة، تقبل الله منك!</span>
          </div>
        )}

        <div className="tasbih-bottom-row">
          <span>المجموع الكلي لهذا الذكر: <b>{currentTotalForDhikr}</b></span>
          <button type="button" className="setting-action-pill" onClick={resetSession}>
            <RotateCcw size={15} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '4px' }} />
            تصفير الجلسة
          </button>
        </div>
      </div>

      {history.length > 0 && (
        <div className="card">
          <h3 style={{ fontSize: '1rem', marginBottom: '0.65rem' }}>سجل الجلسات المكتملة</h3>
          <div className="tasbih-history-list">
            {history.map((h) => (
              <div key={h.id} className="tasbih-history-item">
                <span>{h.label} ({h.count})</span>
                <small>{h.time}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
