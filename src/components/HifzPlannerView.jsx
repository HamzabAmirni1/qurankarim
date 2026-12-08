import React, { useState, useEffect } from 'react';
import { GraduationCap, CheckCircle2, RotateCcw, Plus, Trash2, BookOpen, Eye, Volume2, ChevronDown } from 'lucide-react';
import SurahPickerModal from './SurahPickerModal';
import ImeInput from './ImeInput';
import { getSurahForRiwaya } from '../services/riwayatService';

export default function HifzPlannerView({ surahs, riwayaId = 'warsh', onOpenSurah, onPlayAyah, notify }) {
  const [plans, setPlans] = useState(() =>
    JSON.parse(localStorage.getItem('hifz_plans') || '[]')
  );
  const [selectedSurahId, setSelectedSurahId] = useState(114);
  const [surahPickerOpen, setSurahPickerOpen] = useState(false);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(6);
  const [dailyTarget, setDailyTarget] = useState(3);
  const [activePlanId, setActivePlanId] = useState(null);

  // Training mode state
  const [trainingMode, setTrainingMode] = useState(false);
  const [trainingAyahNum, setTrainingAyahNum] = useState(1);
  const [trainingSurahAyahs, setTrainingSurahAyahs] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [userGuess, setUserGuess] = useState('');

  const savePlans = (next) => {
    setPlans(next);
    localStorage.setItem('hifz_plans', JSON.stringify(next));
  };

  const handleSurahSelect = (id) => {
    const sId = parseInt(id, 10);
    setSelectedSurahId(sId);
    const s = surahs.find((item) => item.id === sId);
    setFromAyah(1);
    setToAyah(s?.numberOfAyahs || 10);
  };

  const createPlan = () => {
    const surah = surahs.find((s) => s.id === selectedSurahId);
    if (!surah) return;
    const maxAyah = surah.numberOfAyahs || 286;
    const start = Math.max(1, Math.min(maxAyah, parseInt(fromAyah, 10) || 1));
    const end = Math.max(start, Math.min(maxAyah, parseInt(toAyah, 10) || start));
    const newPlan = {
      id: Date.now(),
      surahId: surah.id,
      surahName: surah.name,
      fromAyah: start,
      toAyah: end,
      dailyTarget: Math.max(1, parseInt(dailyTarget, 10) || 3),
      memorized: [],
      reviewedCount: 0,
    };
    const next = [newPlan, ...plans];
    savePlans(next);
    setActivePlanId(newPlan.id);
    notify?.(`تمت إضافة خطة حفظ سورة ${surah.name}`, 'success');
  };

  const toggleAyahMemorized = (planId, ayahNum) => {
    const next = plans.map((p) => {
      if (p.id !== planId) return p;
      const exists = p.memorized.includes(ayahNum);
      return {
        ...p,
        memorized: exists
          ? p.memorized.filter((a) => a !== ayahNum)
          : [...p.memorized, ayahNum].sort((a, b) => a - b),
      };
    });
    savePlans(next);
  };

  const incrementReview = (planId) => {
    const next = plans.map((p) =>
      p.id === planId ? { ...p, reviewedCount: (p.reviewedCount || 0) + 1 } : p
    );
    savePlans(next);
    notify?.('تم تسجيل جلسة مراجعة بنجاح، تقبل الله منك!', 'success');
  };

  const deletePlan = (planId) => {
    const next = plans.filter((p) => p.id !== planId);
    savePlans(next);
    if (activePlanId === planId) setActivePlanId(null);
  };

  const activePlan = plans.find((p) => p.id === activePlanId) || plans[0] || null;
  const totalMemorizedAll = plans.reduce((sum, p) => sum + p.memorized.length, 0);

  useEffect(() => {
    if (!trainingMode || !activePlan) return;
    let active = true;
    getSurahForRiwaya(riwayaId, activePlan.surahId)
      .then((res) => {
        if (active && res?.surahData?.ayahs) {
          setTrainingSurahAyahs(res.surahData.ayahs);
          setTrainingAyahNum(activePlan.fromAyah);
          setRevealed(false);
          setUserGuess('');
        }
      })
      .catch(() => {
        fetch('./data/quran.json')
          .then((r) => r.json())
          .then((json) => {
            const s = json?.data?.surahs?.find((item) => item.number === activePlan.surahId);
            if (active && s?.ayahs) {
              setTrainingSurahAyahs(s.ayahs);
              setTrainingAyahNum(activePlan.fromAyah);
              setRevealed(false);
              setUserGuess('');
            }
          })
          .catch(() => {});
      });
    return () => {
      active = false;
    };
  }, [trainingMode, activePlan, riwayaId]);

  const currentTrainingAyah = trainingSurahAyahs.find((a) => a.numberInSurah === trainingAyahNum);
  const words = currentTrainingAyah ? currentTrainingAyah.text.split(' ') : [];
  const hiddenIdx = words.length > 2 ? Math.floor(words.length / 2) : words.length - 1;
  const maskedText = words.map((w, i) => (i === hiddenIdx && !revealed ? '〔 ..... 〕' : w)).join(' ');

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <GraduationCap size={26} color="var(--primary)" />
          <h2>خطة حفظ القرآن الكريم</h2>
        </div>
        <p>نظّم حفظك اليومي والأسبوعي مع وضع التدريب لاختبار حفظك</p>
        <div className="stats-mini-row">
          <div className="stat-mini-box">
            <strong>{plans.length}</strong>
            <span>خطط الحفظ</span>
          </div>
          <div className="stat-mini-box">
            <strong>{totalMemorizedAll}</strong>
            <span>آية محفوظة</span>
          </div>
          <div className="stat-mini-box">
            <strong>{(activePlan?.dailyTarget || dailyTarget) * 7}</strong>
            <span>الهدف الأسبوعي</span>
          </div>
        </div>
      </div>

      <div className="card hifz-form-card">
        <h3>إنشاء هدف حفظ جديد</h3>
        <div className="hifz-grid-inputs">
          <div>
            <label className="label">اختر السورة</label>
            <button
              type="button"
              className="themed-picker-trigger"
              onClick={() => setSurahPickerOpen(true)}
            >
              <span>
                {(() => {
                  const found = surahs.find((item) => item.id === Number(selectedSurahId));
                  return found
                    ? `${found.id}. ${found.name} (${found.numberOfAyahs || ''} آية)`
                    : 'اختر السورة';
                })()}
              </span>
              <ChevronDown size={18} />
            </button>
          </div>
          <SurahPickerModal
            open={surahPickerOpen}
            onClose={() => setSurahPickerOpen(false)}
            surahs={surahs}
            selectedSurahId={selectedSurahId}
            onSelect={(s) => handleSurahSelect(s.id)}
            title="اختر سورة لخطة الحفظ"
          />
          <div className="hifz-row-3">
            <div>
              <label className="label">من آية</label>
              <input type="number" min="1" value={fromAyah} onChange={(e) => setFromAyah(e.target.value)} />
            </div>
            <div>
              <label className="label">إلى آية</label>
              <input type="number" min="1" value={toAyah} onChange={(e) => setToAyah(e.target.value)} />
            </div>
            <div>
              <label className="label">يومياً</label>
              <input type="number" min="1" value={dailyTarget} onChange={(e) => setDailyTarget(e.target.value)} />
            </div>
          </div>
        </div>
        <button type="button" className="login-btn w-full" style={{ justifyContent: 'center', marginTop: '1rem' }} onClick={createPlan}>
          <Plus size={18} />
          <span>إضافة إلى برنامج الحفظ</span>
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="card empty-state-card">
          <GraduationCap size={40} color="var(--primary)" />
          <h3>لا توجد خطة حفظ حالياً</h3>
          <p>اختر السورة ونطاق الآيات بالأعلى للبدء في برنامج الحفظ</p>
        </div>
      ) : (
        <>
          <div className="hifz-plans-tabs">
            {plans.map((p) => {
              const total = p.toAyah - p.fromAyah + 1;
              const pct = Math.round((p.memorized.length / total) * 100);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`hifz-plan-pill ${activePlan?.id === p.id ? 'active' : ''}`}
                  onClick={() => setActivePlanId(p.id)}
                >
                  <span>{p.surahName}</span>
                  <small>{pct}%</small>
                </button>
              );
            })}
          </div>

          {activePlan && (() => {
            const count = activePlan.toAyah - activePlan.fromAyah + 1;
            const pct = Math.round((activePlan.memorized.length / count) * 100);
            const remaining = count - activePlan.memorized.length;
            const estDays = Math.ceil(remaining / activePlan.dailyTarget);
            const ayahNumbers = Array.from({ length: count }, (_, i) => activePlan.fromAyah + i);
            const surahObj = surahs.find((s) => s.id === activePlan.surahId);

            return (
              <div className="card hifz-active-card">
                <div className="hifz-active-head">
                  <div>
                    <h3>سورة {activePlan.surahName}</h3>
                    <p>
                      من الآية {activePlan.fromAyah} إلى {activePlan.toAyah} • الهدف: {activePlan.dailyTarget} آيات/يوم
                    </p>
                  </div>
                  <button
                    type="button"
                    className="batch-delete-btn"
                    onClick={() => deletePlan(activePlan.id)}
                    title="حذف الخطة"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

                <div className="hifz-progress-meta">
                  <span>تم حفظ {activePlan.memorized.length} من {count} آية ({pct}%)</span>
                  <span>المتبقي: ~{estDays} يوم</span>
                </div>
                <div className="home-progress-track">
                  <div className="home-progress-fill" style={{ width: `${pct}%` }} />
                </div>

                <div className="hifz-actions-bar">
                  <button
                    type="button"
                    className="hifz-review-btn"
                    onClick={() => incrementReview(activePlan.id)}
                  >
                    <RotateCcw size={16} />
                    <span>مراجعة ({activePlan.reviewedCount || 0})</span>
                  </button>
                  <button
                    type="button"
                    className="hifz-review-btn"
                    onClick={() => setTrainingMode((v) => !v)}
                  >
                    <Eye size={16} />
                    <span>{trainingMode ? 'إخفاء التدريب' : 'وضع التدريب'}</span>
                  </button>
                  {surahObj && (
                    <button
                      type="button"
                      className="hifz-read-btn"
                      onClick={() => onOpenSurah(surahObj, activePlan.fromAyah)}
                    >
                      <BookOpen size={16} />
                      <span>فتح السورة</span>
                    </button>
                  )}
                </div>

                {trainingMode && currentTrainingAyah && (
                  <div className="hifz-training-box">
                    <div className="search-result-head">
                      <span className="search-result-badge">تدريب آية {trainingAyahNum}</span>
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => onPlayAyah?.(activePlan.surahId, trainingAyahNum)}
                        title="استماع للآية"
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>
                    <p className="search-result-ayah" style={{ margin: '0.6rem 0' }}>
                      {maskedText}
                    </p>
                    <ImeInput
                      type="text"
                      placeholder="اكتب الكلمة الناقصة لتدريب نفسك..."
                      value={userGuess}
                      onChange={(val) => setUserGuess(val)}
                    />
                    <div className="tafsir-nav-btns">
                      <button
                        type="button"
                        className="setting-action-pill active"
                        onClick={() => setRevealed(true)}
                      >
                        إظهار الإجابة الصحيحة
                      </button>
                      <button
                        type="button"
                        className="setting-action-pill"
                        onClick={() => {
                          const nextNum =
                            trainingAyahNum >= activePlan.toAyah
                              ? activePlan.fromAyah
                              : trainingAyahNum + 1;
                          setTrainingAyahNum(nextNum);
                          setRevealed(false);
                          setUserGuess('');
                        }}
                      >
                        الآية التالية
                      </button>
                    </div>
                    <small style={{ display: 'block', marginTop: '0.45rem', color: 'var(--text-muted)' }}>
                      تدريب ذاتي للمساعدة على التثبيت والمراجعة.
                    </small>
                  </div>
                )}

                <p className="hifz-grid-hint">اضغط على رقم الآية لتعليمها كمحفوظة:</p>
                <div className="hifz-ayah-grid">
                  {ayahNumbers.map((num) => {
                    const done = activePlan.memorized.includes(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        className={`hifz-ayah-cell ${done ? 'done' : ''}`}
                        onClick={() => toggleAyahMemorized(activePlan.id, num)}
                      >
                        <span>{num}</span>
                        {done && <CheckCircle2 size={12} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
