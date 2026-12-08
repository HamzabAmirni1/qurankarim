import React, { useState, useEffect, useMemo, useDeferredValue } from 'react';
import { Search, BookOpen, Loader2, ArrowLeft, Play } from 'lucide-react';
import ImeInput from './ImeInput';
import { loadRiwayaSurahMap } from '../services/riwayatService';

function normalizeArabic(text = '') {
  return String(text)
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

export default function QuranSearchView({ surahs, riwayaId = 'warsh', onOpenSurah, onPlaySurah }) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [quranData, setQuranData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const map = await loadRiwayaSurahMap(riwayaId);
        if (active && map && map.size >= 114) {
          const list = [];
          for (const [id, entry] of map.entries()) {
            const meta = surahs.find((s) => Number(s.id) === Number(id));
            list.push({
              number: Number(id),
              name: meta?.name || `سورة ${id}`,
              ayahs: entry.ayahs,
            });
          }
          list.sort((a, b) => a.number - b.number);
          setQuranData(list);
          setLoading(false);
          return;
        }
      } catch {
        // Fall through to bundled Hafs quran.json
      }
      fetch('./data/quran.json')
        .then((r) => r.json())
        .then((json) => {
          if (active) setQuranData(json?.data?.surahs || []);
        })
        .catch(() => {
          if (active) setQuranData([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    })();
    return () => {
      active = false;
    };
  }, [riwayaId, surahs]);

  const results = useMemo(() => {
    const q = normalizeArabic(deferredQuery);
    if (!q || !quranData) return [];

    const colonMatch = /^(\d{1,3}):(\d{1,3})$/.exec(deferredQuery.trim());
    if (colonMatch) {
      const sNum = parseInt(colonMatch[1], 10);
      const aNum = parseInt(colonMatch[2], 10);
      const surah = quranData.find((s) => s.number === sNum);
      const ayah = surah?.ayahs?.find((a) => a.numberInSurah === aNum);
      if (surah && ayah) {
        return [{ surahId: surah.number, surahName: surah.name, ayahNumber: ayah.numberInSurah, text: ayah.text }];
      }
      return [];
    }

    const matches = [];
    for (const surah of quranData) {
      const surahNameNorm = normalizeArabic(surah.name);
      if (surahNameNorm.includes(q) && surah.ayahs?.length) {
        matches.push({
          surahId: surah.number,
          surahName: surah.name,
          ayahNumber: 1,
          text: surah.ayahs[0].text,
        });
      }
      for (const ayah of surah.ayahs || []) {
        if (normalizeArabic(ayah.text).includes(q) || String(ayah.numberInSurah) === q) {
          matches.push({
            surahId: surah.number,
            surahName: surah.name,
            ayahNumber: ayah.numberInSurah,
            text: ayah.text,
          });
          if (matches.length >= 60) return matches;
        }
      }
    }
    return matches;
  }, [deferredQuery, quranData]);

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <h2>البحث الذكي في القرآن الكريم</h2>
        <p>ابحث عن كلمة، عبارة، اسم سورة، أو رقم آية (مثل 2:255)</p>
        <div className="search-input-wrap">
          <Search size={18} className="search-input-icon" />
          <ImeInput
            type="text"
            placeholder="اكتب كلمة للبحث في القرآن..."
            value={query}
            debounceMs={0}
            onChange={(val) => setQuery(val)}
          />
        </div>
      </div>

      {loading ? (
        <div className="empty-state-card card">
          <Loader2 className="animate-spin" size={32} color="var(--primary)" />
          <p>جاري تجهيز فهرس القرآن للبحث الفوري...</p>
        </div>
      ) : !query.trim() ? (
        <div className="empty-state-card card">
          <BookOpen size={40} color="var(--primary)" />
          <h3>بحث فوري بدون إنترنت</h3>
          <p>ابحث في جميع آيات القرآن الكريم الـ 6,236 آية</p>
          <div className="search-suggestions">
            {['الرحمن', 'الصبر', 'آية الكرسي', '2:255', 'الفاتحة'].map((s) => (
              <button key={s} type="button" className="suggestion-chip" onClick={() => setQuery(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : results.length === 0 ? (
        <div className="empty-state-card card">
          <Search size={36} color="var(--text-muted)" />
          <h3>لم يتم العثور على نتائج</h3>
          <p>جرّب البحث بكلمة أخرى أو برقم السورة والآية مثل 18:10</p>
        </div>
      ) : (
        <div className="search-results-list">
          <div className="results-count-bar">
            تم العثور على {results.length}{results.length >= 60 ? '+' : ''} نتيجة
          </div>
          {results.map((item, idx) => {
            const surahObj = surahs.find((s) => s.id === item.surahId) || {
              id: item.surahId,
              name: item.surahName,
            };
            return (
              <div key={`${item.surahId}-${item.ayahNumber}-${idx}`} className="card search-result-card">
                <div className="search-result-head">
                  <span className="search-result-badge">
                    {item.surahName} • آية {item.ayahNumber}
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {onPlaySurah && (
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => onPlaySurah(surahObj)}
                        title="استماع للسورة"
                      >
                        <Play size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => onOpenSurah(surahObj, item.ayahNumber)}
                      title="انتقال للآية"
                    >
                      <ArrowLeft size={15} />
                    </button>
                  </div>
                </div>
                <p
                  className="search-result-ayah"
                  onClick={() => onOpenSurah(surahObj, item.ayahNumber)}
                  style={{ cursor: 'pointer' }}
                >
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
