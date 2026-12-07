import React, { useState } from 'react';
import {
  BookMarked,
  Landmark,
  ScrollText,
  Users,
  Star,
  HelpCircle,
  Search,
  Heart,
  Share2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import ImeInput from './ImeInput';
import { formatArabicDate } from '../utils/dateLocale';
import {
  TAJWID_LESSONS,
  LEARN_PRAYER_LESSONS,
  VERIFIED_HADITHS,
  PROPHETS_STORIES,
  ALLAH_NAMES_99,
  ISLAMIC_QUIZ_QUESTIONS,
} from '../data/islamicContent';

export function TajwidView() {
  const [levelFilter, setLevelFilter] = useState('الكل');
  const [selectedAnswers, setSelectedAnswers] = useState({});

  const filtered = TAJWID_LESSONS.filter(
    (l) => levelFilter === 'الكل' || l.level === levelFilter
  );

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <BookMarked size={24} color="var(--primary)" />
          <h2>تعلم التجويد</h2>
        </div>
        <p>قواعد التجويد الأساسية مع أمثلة قرآنية وتدريب تفاعلي</p>
        <div className="categories-scroll" style={{ marginTop: '0.75rem' }}>
          {['الكل', 'مبتدئ', 'متوسط', 'متقدم'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`cat-btn ${levelFilter === lvl ? 'active' : ''}`}
              onClick={() => setLevelFilter(lvl)}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {filtered.map((lesson) => {
        const chosen = selectedAnswers[lesson.id];
        return (
          <div key={lesson.id} className="card learning-card">
            <div className="search-result-head">
              <h3>{lesson.category}</h3>
              <span className="search-result-badge">{lesson.level}</span>
            </div>
            <p className="learning-def">{lesson.definition}</p>
            <p className="learning-exp">{lesson.explanation}</p>
            <div className="learning-examples">
              <strong>أمثلة قرآنية:</strong>
              {lesson.examples.map((ex, i) => (
                <div key={i} className="learning-example-item">
                  <span>{ex.text}</span>
                  <small>{ex.surah}</small>
                </div>
              ))}
            </div>
            <div className="learning-quiz-box">
              <strong>تدريب: {lesson.practiceQuestion}</strong>
              <div className="quiz-options-col">
                {lesson.practiceOptions.map((opt, idx) => {
                  const isCorrect = idx === lesson.practiceAnswer;
                  const isChosen = chosen === idx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`quiz-opt-btn ${
                        chosen !== undefined
                          ? isCorrect
                            ? 'correct'
                            : isChosen
                            ? 'wrong'
                            : ''
                          : ''
                      }`}
                      onClick={() =>
                        setSelectedAnswers((prev) => ({ ...prev, [lesson.id]: idx }))
                      }
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LearnPrayerView() {
  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Landmark size={24} color="var(--primary)" />
          <h2>تعلم الصلاة والوضوء</h2>
        </div>
        <p>دليل مبسط لشروط الصلاة والوضوء والأركان والأخطاء الشائعة</p>
      </div>

      {LEARN_PRAYER_LESSONS.map((lesson) => (
        <div key={lesson.id} className="card learning-card">
          <h3 style={{ color: 'var(--primary)', marginBottom: '0.6rem' }}>{lesson.title}</h3>
          <ol className="prayer-steps-list">
            {lesson.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          {lesson.note && (
            <div className="ibadah-msg-card" style={{ marginTop: '0.75rem' }}>
              <small>{lesson.note}</small>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function HadithsView({ onShareText }) {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('الكل');
  const [favIds, setFavIds] = useState(() =>
    JSON.parse(localStorage.getItem('favorite_hadiths') || '[]')
  );

  const categories = ['الكل', ...new Set(VERIFIED_HADITHS.map((h) => h.category))];
  const filtered = VERIFIED_HADITHS.filter((h) => {
    const matchCat = cat === 'الكل' || h.category === cat;
    const matchSearch =
      !search.trim() || h.arabic.includes(search.trim()) || h.collection.includes(search.trim());
    return matchCat && matchSearch;
  });

  const toggleFav = (id) => {
    const next = favIds.includes(id) ? favIds.filter((i) => i !== id) : [...favIds, id];
    setFavIds(next);
    localStorage.setItem('favorite_hadiths', JSON.stringify(next));
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <ScrollText size={24} color="var(--primary)" />
          <h2>الأحاديث النبوية الصحيحة</h2>
        </div>
        <p>أحاديث نبوية موثقة من الصحيحين والسنن مع التخريج والدرجة</p>
        <div className="search-input-wrap">
          <Search size={17} className="search-input-icon" />
          <ImeInput
            type="text"
            placeholder="ابحث في الأحاديث..."
            value={search}
            onChange={(val) => setSearch(val)}
          />
        </div>
      </div>

      <div className="categories-scroll">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`cat-btn ${cat === c ? 'active' : ''}`}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.map((h) => {
        const isFav = favIds.includes(h.id);
        return (
          <div key={h.id} className="card zikr-card">
            <div className="search-result-head">
              <span className="search-result-badge">{h.category}</span>
              <span className="offline-badge-mini">{h.grade}</span>
            </div>
            <p className="home-hadith-arabic">«{h.arabic}»</p>
            <p className="home-verse-trans">{h.translation}</p>
            <div className="zikr-meta-line">
              <small>{h.collection} • {h.reference}</small>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  className={`action-btn favorite ${isFav ? 'active' : ''}`}
                  onClick={() => toggleFav(h.id)}
                >
                  <Heart size={16} fill={isFav ? '#ef4444' : 'none'} />
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() =>
                    onShareText?.({
                      title: 'حديث نبوي شريف',
                      text: `«${h.arabic}»\n[${h.collection} - ${h.reference}]`,
                    })
                  }
                >
                  <Share2 size={16} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ProphetsStoriesView() {
  const [selectedId, setSelectedId] = useState(PROPHETS_STORIES[0].id);
  const [favIds, setFavIds] = useState(() =>
    JSON.parse(localStorage.getItem('favorite_prophets') || '[]')
  );
  const [readIds, setReadIds] = useState(() =>
    JSON.parse(localStorage.getItem('read_prophets') || '[]')
  );

  const story = PROPHETS_STORIES.find((p) => p.id === selectedId) || PROPHETS_STORIES[0];

  const toggleFav = (id) => {
    const next = favIds.includes(id) ? favIds.filter((i) => i !== id) : [...favIds, id];
    setFavIds(next);
    localStorage.setItem('favorite_prophets', JSON.stringify(next));
  };

  const markRead = (id) => {
    if (readIds.includes(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    localStorage.setItem('read_prophets', JSON.stringify(next));
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Users size={24} color="var(--primary)" />
          <h2>قصص الأنبياء</h2>
        </div>
        <p>مختصر قصص الأنبياء من القرآن الكريم مع العبر والدروس المستفادة</p>
      </div>

      <div className="categories-scroll">
        {PROPHETS_STORIES.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`cat-btn ${selectedId === p.id ? 'active' : ''}`}
            onClick={() => setSelectedId(p.id)}
          >
            {p.title.replace('قصة ', '').replace('سيرة خاتم الأنبياء ', '')}
          </button>
        ))}
      </div>

      <div className="card learning-card">
        <div className="search-result-head">
          <h3>{story.title}</h3>
          <button
            type="button"
            className={`action-btn favorite ${favIds.includes(story.id) ? 'active' : ''}`}
            onClick={() => toggleFav(story.id)}
          >
            <Heart size={16} fill={favIds.includes(story.id) ? '#ef4444' : 'none'} />
          </button>
        </div>
        <p className="learning-def">{story.intro}</p>

        {story.chapters.map((ch, i) => (
          <div key={i} className="story-chapter">
            <h4>{ch.heading}</h4>
            <p>{ch.body}</p>
          </div>
        ))}

        <div className="learning-examples">
          <strong>الدروس والعبر:</strong>
          {story.lessons.map((l, i) => (
            <div key={i} className="learning-example-item">• {l}</div>
          ))}
        </div>

        <small className="tafsir-source-note">المراجع القرآنية: {story.verses}</small>

        <button
          type="button"
          className="login-btn w-full"
          style={{ justifyContent: 'center', marginTop: '1rem' }}
          onClick={() => markRead(story.id)}
        >
          <CheckCircle2 size={17} />
          <span>{readIds.includes(story.id) ? 'تمت القراءة ✓' : 'تعليم كمقروءة'}</span>
        </button>
      </div>
    </div>
  );
}

export function Names99View() {
  const [search, setSearch] = useState('');
  const [favNums, setFavNums] = useState(() =>
    JSON.parse(localStorage.getItem('favorite_names99') || '[]')
  );

  const filtered = ALLAH_NAMES_99.filter(
    (n) =>
      !search.trim() ||
      n.ar.includes(search.trim()) ||
      n.fr.toLowerCase().includes(search.trim().toLowerCase()) ||
      n.exp.includes(search.trim())
  );

  const toggleFav = (num) => {
    const next = favNums.includes(num) ? favNums.filter((n) => n !== num) : [...favNums, num];
    setFavNums(next);
    localStorage.setItem('favorite_names99', JSON.stringify(next));
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Star size={24} color="var(--primary)" />
          <h2>أسماء الله الحسنى</h2>
        </div>
        <p>الأسماء الـ 99 الحسنى مع معانيها وشرح مبسط</p>
        <div className="search-input-wrap">
          <Search size={17} className="search-input-icon" />
          <ImeInput
            type="text"
            placeholder="ابحث في أسماء الله الحسنى..."
            value={search}
            onChange={(val) => setSearch(val)}
          />
        </div>
      </div>

      <div className="names99-grid">
        {filtered.map((n) => {
          const isFav = favNums.includes(n.num);
          return (
            <div key={n.num} className="card name99-card">
              <div className="search-result-head">
                <span className="search-result-badge">{n.num}</span>
                <button
                  type="button"
                  className={`action-btn favorite ${isFav ? 'active' : ''}`}
                  onClick={() => toggleFav(n.num)}
                >
                  <Heart size={14} fill={isFav ? '#ef4444' : 'none'} />
                </button>
              </div>
              <h3 className="name99-ar">{n.ar}</h3>
              <small className="name99-tr">{n.tr} • {n.fr}</small>
              <p className="name99-exp">{n.exp}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function IslamicQuizView() {
  const [cat, setCat] = useState('الكل');
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [history, setHistory] = useState(() =>
    JSON.parse(localStorage.getItem('quiz_history') || '[]')
  );

  const categories = ['الكل', ...new Set(ISLAMIC_QUIZ_QUESTIONS.map((q) => q.category))];
  const questions = ISLAMIC_QUIZ_QUESTIONS.filter((q) => cat === 'الكل' || q.category === cat);
  const currentQ = questions[idx];

  const choose = (optIdx) => {
    if (selected !== null) return;
    setSelected(optIdx);
    if (optIdx === currentQ.answer) {
      setScore((s) => s + 1);
    }
  };

  const nextQuestion = () => {
    if (idx + 1 >= questions.length) {
      setFinished(true);
      const entry = {
        id: `${cat}-${history.length}-${score}-${questions.length}`,
        category: cat,
        score,
        total: questions.length,
        date: formatArabicDate(new Date()),
      };
      const nextHist = [entry, ...history].slice(0, 10);
      setHistory(nextHist);
      localStorage.setItem('quiz_history', JSON.stringify(nextHist));
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
    }
  };

  const restart = (newCat = cat) => {
    setCat(newCat);
    setIdx(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <HelpCircle size={24} color="var(--primary)" />
          <h2>الاختبارات الإسلامية</h2>
        </div>
        <p>اختبر معلوماتك في القرآن والسيرة والأحاديث والتجويد</p>
      </div>

      <div className="categories-scroll">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`cat-btn ${cat === c ? 'active' : ''}`}
            onClick={() => restart(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {finished || !currentQ ? (
        <div className="card empty-state-card">
          <CheckCircle2 size={44} color="var(--primary)" />
          <h3>انتهى الاختبار!</h3>
          <p>
            النتيجة: <strong>{score}</strong> من أصل <strong>{questions.length}</strong>
          </p>
          <button type="button" className="login-btn" onClick={() => restart(cat)}>
            إعادة الاختبار
          </button>
        </div>
      ) : (
        <div className="card learning-card">
          <div className="search-result-head">
            <span className="search-result-badge">
              سؤال {idx + 1} / {questions.length}
            </span>
            <span className="offline-badge-mini">{currentQ.difficulty}</span>
          </div>
          <h3 style={{ margin: '0.5rem 0 0.85rem' }}>{currentQ.question}</h3>

          <div className="quiz-options-col">
            {currentQ.options.map((opt, optIdx) => {
              const isCorrect = optIdx === currentQ.answer;
              const isChosen = selected === optIdx;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`quiz-opt-btn ${
                    selected !== null
                      ? isCorrect
                        ? 'correct'
                        : isChosen
                        ? 'wrong'
                        : ''
                      : ''
                  }`}
                  onClick={() => choose(optIdx)}
                >
                  <span>{opt}</span>
                  {selected !== null && isCorrect && <CheckCircle2 size={16} />}
                  {selected !== null && isChosen && !isCorrect && <XCircle size={16} />}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="quiz-explanation-box">
              <p>{currentQ.explanation}</p>
              <button
                type="button"
                className="login-btn w-full"
                style={{ justifyContent: 'center', marginTop: '0.75rem' }}
                onClick={nextQuestion}
              >
                {idx + 1 >= questions.length ? 'عرض النتيجة' : 'السؤال التالي'}
              </button>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="card">
          <h3 style={{ marginBottom: '0.6rem', fontSize: '1rem' }}>سجل الاختبارات</h3>
          <div className="tasbih-history-list">
            {history.map((h) => (
              <div key={h.id} className="tasbih-history-item">
                <span>{h.category}: {h.score} / {h.total}</span>
                <small>{h.date}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
