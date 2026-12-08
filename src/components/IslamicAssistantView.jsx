import React, { useState, useEffect, useRef, useMemo } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  Sparkles,
  Send,
  Plus,
  History,
  Trash2,
  Edit3,
  Copy,
  Share2,
  RotateCcw,
  Wifi,
  WifiOff,
  BookOpen,
  ScrollText,
  GraduationCap,
  SlidersHorizontal,
  MessageSquare,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ShieldAlert,
  Brain,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import SurahPickerModal from './SurahPickerModal';
import ImeInput from './ImeInput';
import { VERIFIED_HADITHS } from '../data/islamicContent';
import { shareTextContent } from '../mobile';
import { formatArabicDate, formatArabicTime, toLatinDigits } from '../utils/dateLocale';
import {
  MAX_AI_MESSAGE_LENGTH,
  loadAiSettings,
  saveAiSettings,
  loadAiConversations,
  persistAiConversations,
  loadQuizHistory,
  saveQuizHistory,
  getQuotaStatus,
  clearAiResponseCache,
  askIslamicAssistant,
  generateIslamicQuiz,
  parseCardsFromText,
  generateInteractiveQaCards,
} from '../services/islamicAiService';

const WELCOME_MSG_AR = `السلام عليكم ورحمة الله وبركاته 🌙
مرحباً بك في المساعد الإسلامي الذكي.
يمكنك طرح أسئلتك حول القرآن الكريم، الصلاة، الأذكار، الأحاديث والسيرة النبوية، وسأساعدك على فهمها بطريقة بسيطة ومنظمة.`;

const QUICK_SUGGESTIONS = [
  { label: '📖 شرح آية من القرآن', prompt: 'اشرح لي آية الكرسي شرحاً مبسطاً مع بيان المعاني والدروس المستفادة ومصدر التفسير.' },
  { label: '🕌 كيف أتعلم الصلاة؟', prompt: 'كيفاش نصلي الصلاة الصحيحة خطوة بخطوة مع شروط الوضوء وأركان الصلاة؟' },
  { label: '🤲 أذكار اليوم', prompt: 'شنو هي أذكار الصباح والمساء الأساسية باختصار وتنظيم سهل للحفظ؟' },
  { label: '📚 سؤال ديني', prompt: 'ما الفرق بين الفرض والواجب والسنة في الفقه الإسلامي مع أمثلة سهلة؟' },
  { label: '🌙 قصة من قصص الأنبياء', prompt: 'احكِ لي قصة نبي الله يوسف عليه السلام باختصار مع أبرز الدروس والعبر التربوية.' },
  { label: '✨ حديث اليوم', prompt: 'اذكر لي حديثاً نبوياً صحيحاً عن حسن الخلق مع تخريجه من الصحيحين وشرحه باختصار.' },
  { label: '🃏 بطاقات أسئلة وأجوبة', action: 'cards', prompt: 'أنشئ لي 4 بطاقات أسئلة إسلامية تفاعلية مع أزرار الإجابات حول القرآن الكريم والسيرة النبوية.' },
  { label: '🧠 اختبار إسلامي', action: 'cards', prompt: 'أنشئ لي 4 بطاقات اختبار إسلامي تفاعلية بأزرار الإجابات في الصلاة والوضوء وأركان الإسلام.' },
];

const DAILY_RECOMMENDATIONS = [
  { title: 'قراءة آيات يسيرة اليوم', prompt: 'اقترح عليّ آيات قصيرة أتدبرها اليوم مع معناها اللطيف.', badge: 'اختياري • بركة اليوم' },
  { title: 'أذكار تحفظ يومك', prompt: 'ذكّرني بفضل أذكار الصباح والمساء وكيف أواظب عليها برفق.', badge: 'تذكير لطيف' },
  { title: 'سُنّة مهجورة جميلة', prompt: 'علّمني سُنة نبوية سهلة التطبيق في حياتي اليومية مع مصدرها الصحيح.', badge: 'نور يومي' },
];

const QUIZ_CATEGORIES = [
  'القرآن الكريم',
  'الأنبياء والرسل',
  'السيرة النبوية',
  'الصلاة',
  'الوضوء',
  'الأحاديث',
  'أركان الإسلام',
  'المعلومات الإسلامية العامة',
];

const LEARNING_TOPICS = [
  { id: 'wudu', title: 'أحكام الوضوء والطهارة خطوة بخطوة', prompt: 'اشرح لي فرائض وسنن ونواقض الوضوء بطريقة مبسطة ومرتبة مع تمرين فهم سريع.' },
  { id: 'prayer', title: 'تعلم الصلاة وشروطها وأركانها', prompt: 'قدّم لي درساً تعليمياً لتعلم الصلاة من التكبير إلى التسليم مع الفرق بين الأركان والسنن.' },
  { id: 'istikhara', title: 'صلاة الاستخارة وكيفية أدائها', prompt: 'كيفاش نصلي صلاة الاستخارة بالدعاء الصحيح والوقت المناسب؟' },
  { id: 'tajwid', title: 'مبادئ علم التجويد للمبتدئين', prompt: 'لخّص لي أهم قواعد التجويد الأساسية (أحكام النون الساكنة والتنوين والمدود) بأمثلة قرآنية.' },
  { id: 'hifz', title: 'برنامج عملي لحفظ القرآن الكريم', prompt: 'كيفاش نبدا نحفظ القرآن بانتظام بدون نسيان؟ أعطني خطة عملية أسبوعية.' },
  { id: 'seerah', title: 'مختصر السيرة النبوية والأخلاق', prompt: 'قدّم لي ملخصاً لأهم محطات السيرة النبوية العطرة والدروس الأخلاقية المستفادة منها.' },
];

const MotionDiv = motion.div;

function triggerTapHaptic() {
  try {
    navigator.vibrate?.(12);
  } catch {
    // ignore unsupported environments
  }
}

function formatAiTimestamp(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return `${formatArabicDate(d, { month: 'short', day: 'numeric' })} • ${formatArabicTime(d)}`;
  } catch {
    return '';
  }
}

function renderInlineMarkdown(line) {
  const parts = String(toLatinDigits(line || '')).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseStructuredSections(text) {
  const lines = String(text || '').split(/\r?\n/);
  const sections = [];
  let current = { title: '', blocks: [] };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^#{1,4}\s+/.test(line)) {
      if (current.title || current.blocks.length > 0) {
        sections.push(current);
      }
      current = {
        title: toLatinDigits(line.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '')),
        blocks: [],
      };
    } else if (/^>\s*/.test(line)) {
      current.blocks.push({ type: 'quote', content: line.replace(/^>\s*/, '') });
    } else if (/^[-*•]\s+/.test(line)) {
      current.blocks.push({ type: 'bullet', content: line.replace(/^[-*•]\s+/, '') });
    } else {
      const numMatch = line.match(/^(\d+)[.)-]\s+(.+)$/);
      if (numMatch) {
        current.blocks.push({
          type: 'step',
          num: toLatinDigits(numMatch[1]),
          content: numMatch[2],
        });
      } else if (line.startsWith('«') && line.endsWith('»') && line.length > 6) {
        current.blocks.push({ type: 'quote', content: line });
      } else {
        current.blocks.push({ type: 'paragraph', content: line });
      }
    }
  }

  if (current.title || current.blocks.length > 0) {
    sections.push(current);
  }
  return sections;
}

function FormattedAiText({ text }) {
  const sections = useMemo(() => parseStructuredSections(text), [text]);
  const hasMultipleSections = sections.length > 1 || (sections.length === 1 && Boolean(sections[0].title));

  if (!hasMultipleSections && sections.length === 1) {
    return (
      <div className="ai-formatted-text" dir="auto">
        {sections[0].blocks.map((blk, bIdx) => {
          if (blk.type === 'quote') {
            return (
              <div key={bIdx} className="ai-quote-callout">
                {renderInlineMarkdown(blk.content)}
              </div>
            );
          }
          if (blk.type === 'step') {
            return (
              <div key={bIdx} className="ai-step-row">
                <span className="ai-step-num">{blk.num}</span>
                <span>{renderInlineMarkdown(blk.content)}</span>
              </div>
            );
          }
          if (blk.type === 'bullet') {
            return (
              <div key={bIdx} className="ai-md-li">
                <span className="ai-md-dot">•</span>
                <span>{renderInlineMarkdown(blk.content)}</span>
              </div>
            );
          }
          return (
            <p key={bIdx} className="ai-md-p">
              {renderInlineMarkdown(blk.content)}
            </p>
          );
        })}
      </div>
    );
  }

  return (
    <div className="ai-structured-sections" dir="auto">
      {sections.map((sec, sIdx) => (
        <div key={sIdx} className={`ai-section-card ${sec.title ? '' : 'intro'}`}>
          {sec.title && (
            <div className="ai-section-heading">
              <span className="ai-section-index">{sIdx + 1}</span>
              <h4>{sec.title}</h4>
            </div>
          )}
          <div className="ai-section-body">
            {sec.blocks.map((blk, bIdx) => {
              if (blk.type === 'quote') {
                return (
                  <div key={bIdx} className="ai-quote-callout">
                    {renderInlineMarkdown(blk.content)}
                  </div>
                );
              }
              if (blk.type === 'step') {
                return (
                  <div key={bIdx} className="ai-step-row">
                    <span className="ai-step-num">{blk.num}</span>
                    <span>{renderInlineMarkdown(blk.content)}</span>
                  </div>
                );
              }
              if (blk.type === 'bullet') {
                return (
                  <div key={bIdx} className="ai-md-li">
                    <span className="ai-md-dot">•</span>
                    <span>{renderInlineMarkdown(blk.content)}</span>
                  </div>
                );
              }
              return (
                <p key={bIdx} className="ai-md-p">
                  {renderInlineMarkdown(blk.content)}
                </p>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function AiLoadingWindow({ title, subtitle }) {
  return (
    <MotionDiv
      className="ai-loading-window"
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.22 }}
    >
      <div className="ai-loading-window-head">
        <div className="ai-loading-spinner-ring">
          <Loader2 size={18} className="spin" />
        </div>
        <div className="ai-loading-window-meta">
          <strong>{title}</strong>
          {subtitle && <span>{subtitle}</span>}
        </div>
      </div>
      <div className="ai-skeleton-stack">
        <div className="ai-skeleton-line wide" />
        <div className="ai-skeleton-line medium" />
        <div className="ai-skeleton-box" />
        <div className="ai-skeleton-line short" />
      </div>
    </MotionDiv>
  );
}

function InteractiveCardsBlock({ cards = [] }) {
  const [selectedOpts, setSelectedOpts] = useState({});
  const [revealed, setRevealed] = useState({});

  if (!cards.length) return null;

  return (
    <div className="ai-cards-deck">
      {cards.map((card, idx) => {
        const picked = selectedOpts[idx];
        const isShown = Boolean(revealed[idx]) || picked !== undefined;
        const hasOptions = Array.isArray(card.options) && card.options.length > 0;

        return (
          <div key={card.id || idx} className="ai-qa-card">
            <div className="ai-qa-card-head">
              <span className="ai-qa-badge">
                <Layers size={13} />
                <span>بطاقة {idx + 1} / {cards.length}</span>
              </span>
              {card.source && <small className="ai-qa-source">{card.source}</small>}
            </div>

            <div className="ai-qa-question" dir="auto">
              {card.question}
            </div>

            {hasOptions && (
              <div className="ai-qa-options">
                {card.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRight = optIdx === card.correctIndex;
                  const stateCls =
                    picked !== undefined
                      ? isRight
                        ? 'right'
                        : isPicked
                        ? 'wrong'
                        : ''
                      : '';
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      className={`ai-qa-opt-btn ${stateCls}`}
                      onClick={() =>
                        setSelectedOpts((prev) => ({ ...prev, [idx]: optIdx }))
                      }
                    >
                      <span>{opt}</span>
                      {picked !== undefined && isRight && <CheckCircle2 size={15} />}
                      {picked !== undefined && isPicked && !isRight && <XCircle size={15} />}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="ai-qa-reveal-btn"
              onClick={() =>
                setRevealed((prev) => ({ ...prev, [idx]: !prev[idx] }))
              }
            >
              {isShown ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{isShown ? 'إخفاء الإجابة' : 'إظهار الإجابة الصحيحة'}</span>
            </button>

            {isShown && (
              <div className="ai-qa-reveal-box" dir="auto">
                {hasOptions && card.options[card.correctIndex] && (
                  <div className="ai-qa-answer-pill">
                    ✓ الإجابة: {card.options[card.correctIndex]}
                  </div>
                )}
                {card.answer && <p>{card.answer}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function IslamicAssistantView({
  surahs = [],
  user = null,
  notify,
  initialPrompt = '',
  onClearInitialPrompt,
  onNavigate,
  appContext = null,
}) {
  const [tab, setTab] = useState('chat'); // chat | quran | hadith | learn | settings
  const [settings, setSettings] = useState(() => loadAiSettings());
  const [conversations, setConversations] = useState(() => loadAiConversations());
  const [activeChatId, setActiveChatId] = useState(() => {
    const list = loadAiConversations();
    return list[0]?.id || null;
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');

  const [inputLength, setInputLength] = useState(0);
  const [cardsTopicOpen, setCardsTopicOpen] = useState(false);
  const [cardsTopicInput, setCardsTopicInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [quota, setQuota] = useState(() => getQuotaStatus(loadAiSettings().dailyLimit));

  // Quran Explainer State
  const [qSurahId, setQSurahId] = useState(1);
  const [qAyahNum, setQAyahNum] = useState(1);
  const [qSurahPickerOpen, setQSurahPickerOpen] = useState(false);
  const [qVerseText, setQVerseText] = useState('');
  const [qTafsirText, setQTafsirText] = useState('');
  const [qAiExplanation, setQAiExplanation] = useState('');
  const [qLoading, setQLoading] = useState(false);

  // Hadith Lookup State
  const [hadithQuery, setHadithQuery] = useState('');
  const [hadithAiReply, setHadithAiReply] = useState('');
  const [hadithLoading, setHadithLoading] = useState(false);

  // Learning & Quiz State
  const [activeLearnTopic, setActiveLearnTopic] = useState(null);
  const [learnLessonReply, setLearnLessonReply] = useState('');
  const [learnLoading, setLearnLoading] = useState(false);
  const learnOutputRef = useRef(null);
  const [quizCategory, setQuizCategory] = useState(QUIZ_CATEGORIES[0]);
  const [quizDifficulty, setQuizDifficulty] = useState('متوسط');
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [seenQuizQuestions, setSeenQuizQuestions] = useState([]);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizHistory, setQuizHistory] = useState(() => loadQuizHistory());

  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, activeChatId, sending]);

  const activeChat = useMemo(
    () => conversations.find((c) => c.id === activeChatId) || null,
    [conversations, activeChatId]
  );

  const filteredChats = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title?.toLowerCase().includes(q) ||
        c.messages?.some((m) => m.content?.toLowerCase().includes(q))
    );
  }, [conversations, historySearch]);

  const filteredLocalHadiths = useMemo(() => {
    const q = hadithQuery.trim().toLowerCase();
    if (!q) return VERIFIED_HADITHS;
    return VERIFIED_HADITHS.filter(
      (h) =>
        (h.arabic && h.arabic.includes(q)) ||
        (h.collection && h.collection.includes(q)) ||
        (h.category && h.category.includes(q)) ||
        (h.reference && h.reference.toLowerCase().includes(q)) ||
        (h.translation && h.translation.toLowerCase().includes(q))
    );
  }, [hadithQuery]);

  const updateConversations = (nextList) => {
    setConversations(nextList);
    if (settings.saveHistory) {
      persistAiConversations(nextList, user);
    }
  };

  const handleUpdateSettings = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveAiSettings(next);
    setQuota(getQuotaStatus(next.dailyLimit));
  };

  const createNewChat = () => {
    setActiveChatId(null);
    setErrorBanner('');
    setHistoryOpen(false);
  };

  const handleSendMessage = async (overrideText) => {
    const raw = typeof overrideText === 'string' ? overrideText : (textareaRef.current?.value || '');
    const text = raw.trim();
    if (!text || sending) return;

    if (text.length > MAX_AI_MESSAGE_LENGTH) {
      setErrorBanner(`الرسالة طويلة جداً (الحد الأقصى ${MAX_AI_MESSAGE_LENGTH} حرفاً).`);
      return;
    }

    setErrorBanner('');
    if (!overrideText && textareaRef.current) {
      textareaRef.current.value = '';
      setInputLength(0);
    }

    const nowIso = new Date().toISOString();
    let targetId = activeChatId;
    let workingList = [...conversations];
    const userMsg = { id: `u_${Date.now()}`, role: 'user', content: text, ts: nowIso };

    if (!targetId || !workingList.some((c) => c.id === targetId)) {
      targetId = `chat_${Date.now()}`;
      const newChat = {
        id: targetId,
        title: text.slice(0, 42) + (text.length > 42 ? '...' : ''),
        updatedAt: nowIso,
        messages: [userMsg],
      };
      workingList = [newChat, ...workingList];
      setActiveChatId(targetId);
    } else {
      workingList = workingList.map((c) =>
        c.id === targetId
          ? { ...c, updatedAt: nowIso, messages: [...(c.messages || []), userMsg] }
          : c
      );
    }

    updateConversations(workingList);
    setSending(true);

    try {
      const priorMsgs = workingList.find((c) => c.id === targetId)?.messages?.slice(0, -1) || [];
      const res = await askIslamicAssistant({
        prompt: text,
        history: priorMsgs,
        settings,
        mode: 'chat',
        appContext: { ...(appContext || {}), surahs },
      });

      const assistantMsg = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.text,
        provider: res.provider,
        sourcesUsed: res.sourcesUsed || [],
        ts: new Date().toISOString(),
      };

      const completedList = workingList.map((c) =>
        c.id === targetId
          ? { ...c, updatedAt: new Date().toISOString(), messages: [...(c.messages || []), assistantMsg] }
          : c
      );
      updateConversations(completedList);
      setQuota(getQuotaStatus(settings.dailyLimit));
    } catch (err) {
      let friendly = 'حدث خطأ أثناء الاتصال بالمساعد. تحقق من الإنترنت وحاول مجدداً.';
      if (err.code === 'offline') {
        friendly =
          'أنت غير متصل بالإنترنت حالياً. لا يمكن توليد إجابة ذكاء اصطناعي جديدة بدون اتصال، لكن يمكنك تصفح المحادثات المحفوظة والسور والأذكار المحملة.';
      } else if (err.code === 'daily_limit_reached') {
        friendly = 'بلغت الحد اليومي المحدد للأسئلة الذكية. يمكنك مراجعة الحد من إعدادات المساعد.';
      } else if (err.code === 'rate_limit') {
        friendly = 'تم إرسال طلبات كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة.';
      }
      setErrorBanner(friendly);
    } finally {
      setSending(false);
    }
  };

  const handleGenerateCardsInChat = async (topic) => {
    const cleanTopic = String(topic || '').trim() || 'الثقافة الإسلامية والقرآن الكريم';
    setCardsTopicOpen(false);
    setCardsTopicInput('');
    setErrorBanner('');

    const nowIso = new Date().toISOString();
    let targetId = activeChatId;
    let workingList = [...conversations];
    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: `🃏 أنشئ بطاقات أسئلة وأجوبة تفاعلية حول: ${cleanTopic}`,
      ts: nowIso,
    };

    if (!targetId || !workingList.some((c) => c.id === targetId)) {
      targetId = `chat_${Date.now()}`;
      workingList = [
        {
          id: targetId,
          title: `بطاقات: ${cleanTopic.slice(0, 32)}`,
          updatedAt: nowIso,
          messages: [userMsg],
        },
        ...workingList,
      ];
      setActiveChatId(targetId);
    } else {
      workingList = workingList.map((c) =>
        c.id === targetId ? { ...c, updatedAt: nowIso, messages: [...(c.messages || []), userMsg] } : c
      );
    }

    updateConversations(workingList);
    setSending(true);

    try {
      const res = await generateInteractiveQaCards({ topic: cleanTopic, count: 4, settings });
      const assistantMsg = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.text,
        provider: res.provider,
        ts: new Date().toISOString(),
      };
      const doneList = workingList.map((c) =>
        c.id === targetId ? { ...c, updatedAt: new Date().toISOString(), messages: [...(c.messages || []), assistantMsg] } : c
      );
      updateConversations(doneList);
      setQuota(getQuotaStatus(settings.dailyLimit));
    } catch (err) {
      setErrorBanner(
        err.code === 'offline'
          ? 'يلزم اتصال بالإنترنت لتوليد بطاقات أسئلة جديدة.'
          : 'تعذّر إنشاء بطاقات الأسئلة حالياً. حاول مجدداً.'
      );
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setTab('chat');
      handleSendMessage(initialPrompt);
      if (onClearInitialPrompt) onClearInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleCopyText = async (txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      if (notify) notify('تم نسخ النص بنجاح', 'success');
    } catch {
      // ignore
    }
  };

  const handleShareReply = async (txt) => {
    await shareTextContent({
      title: 'المساعد الإسلامي الذكي — القرآن الكريم',
      text: `${txt}\n\n— عبر تطبيق القرآن الكريم (حمزة اعمرني)`,
    });
  };

  const handleLoadAndExplainVerse = async () => {
    setQLoading(true);
    setQAiExplanation('');
    setQVerseText('');
    setQTafsirText('');

    let exactArabic = '';
    let officialTafsir = '';
    const surahObj = surahs.find((s) => s.id === Number(qSurahId));
    const surahName = surahObj?.name || `سورة ${qSurahId}`;

    // 1. Read exact Arabic text locally first from offline quran.json
    try {
      const resLocal = await fetch('./data/quran.json');
      if (resLocal.ok) {
        const json = await resLocal.json();
        const foundSurah = json?.data?.surahs?.find((s) => s.number === Number(qSurahId));
        const foundAyah = foundSurah?.ayahs?.find((a) => a.numberInSurah === Number(qAyahNum));
        if (foundAyah?.text) exactArabic = foundAyah.text;
      }
    } catch {
      // ignore
    }

    if (!exactArabic && isOnline) {
      try {
        const { data } = await axios.get(`https://api.alquran.cloud/v1/ayah/${qSurahId}:${qAyahNum}/ar`, { timeout: 6000 });
        if (data?.data?.text) exactArabic = data.data.text;
      } catch {
        // ignore
      }
    }

    if (isOnline) {
      try {
        const { data } = await axios.get(`https://quranenc.com/api/v1/translation/aya/arabic_moyassar/${qSurahId}/${qAyahNum}`, { timeout: 6000 });
        if (data?.result?.translation) officialTafsir = data.result.translation;
      } catch {
        // ignore
      }
    }

    setQVerseText(exactArabic || `سورة ${surahName} — الآية ${qAyahNum}`);
    setQTafsirText(officialTafsir);

    if (!isOnline) {
      setQAiExplanation('أنت غير متصل بالإنترنت حالياً؛ تم عرض النص القرآني المحفوظ محلياً فقط بدون توليد شرح ذكاء اصطناعي.');
      setQLoading(false);
      return;
    }

    try {
      const prompt = `اشرح لي هذه الآية الكريمة شرحاً موثوقاً ومنظماً:
السورة: ${surahName} — الآية: ${qAyahNum}
النص القرآني: «${exactArabic || ''}»
${officialTafsir ? `التفسير الميسر المرجعي: ${officialTafsir}` : ''}`;

      const aiRes = await askIslamicAssistant({
        prompt,
        history: [],
        settings,
        mode: 'tafsir',
      });
      setQAiExplanation(aiRes.text);
      setQuota(getQuotaStatus(settings.dailyLimit));
    } catch {
      setQAiExplanation('تعذّر جلب الشرح بالذكاء الاصطناعي حالياً. يمكنك قراءة التفسير الميسر الموثق أعلاه أو إعادة المحاولة.');
    } finally {
      setQLoading(false);
    }
  };

  const handleSearchHadithAi = async () => {
    const q = hadithQuery.trim();
    if (!q) return;
    triggerTapHaptic();
    if (!isOnline) {
      setHadithAiReply('يرجى الاتصال بالإنترنت للبحث عن حديث عبر الذكاء الاصطناعي. يمكنك تصفح الأحاديث الموثقة أدناه بدون إنترنت.');
      return;
    }
    setHadithLoading(true);
    setHadithAiReply('');
    try {
      const res = await askIslamicAssistant({
        prompt: `أعطني توثيقاً وشرحاً لهذا الحديث أو الموضوع: "${q}" مع ذكر النص العربي والترجمة والكتاب ورقم الحديث ودرجة الصحة والشرح، والتنبيه بوضوح إن لم يتوفر توثيق جازم.`,
        history: [],
        settings,
        mode: 'hadith',
        appContext: { ...(appContext || {}), surahs },
      });
      setHadithAiReply(res.text);
      setQuota(getQuotaStatus(settings.dailyLimit));
    } catch {
      setHadithAiReply('تعذّر البحث عن الحديث حالياً. تأكد من الاتصال بالإنترنت.');
    } finally {
      setHadithLoading(false);
    }
  };

  const handleLoadLearningTopic = async (topic, forceRefresh = false) => {
    triggerTapHaptic();
    setActiveLearnTopic(topic);
    if (!isOnline) {
      setLearnLessonReply('## يلزم اتصال بالإنترنت\n- يمكنك حالياً تصفح أقسام التجويد وتعليم الصلاة المتوفرة محلياً بدون إنترنت.');
      return;
    }
    setLearnLoading(true);
    setLearnLessonReply('');
    requestAnimationFrame(() => {
      learnOutputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    try {
      const res = await askIslamicAssistant({
        prompt: topic.prompt,
        history: [],
        settings,
        mode: 'lesson',
        useCache: !forceRefresh,
        appContext: { ...(appContext || {}), surahs },
      });
      setLearnLessonReply(res.text);
      setQuota(getQuotaStatus(settings.dailyLimit));
    } catch {
      setLearnLessonReply('تعذّر تحميل الدرس حالياً. حاول مجدداً.');
    } finally {
      setLearnLoading(false);
    }
  };

  const handleGenerateQuiz = async () => {
    triggerTapHaptic();
    setQuizLoading(true);
    setQuizSubmitted(false);
    setQuizAnswers({});
    try {
      const currentAsked = quizQuestions.map((q) => q.question).filter(Boolean);
      const excludeList = Array.from(new Set([...seenQuizQuestions, ...currentAsked])).slice(-24);
      const result = await generateIslamicQuiz({
        category: quizCategory,
        difficulty: quizDifficulty,
        count: 5,
        settings,
        excludeQuestions: excludeList,
      });
      const qs = Array.isArray(result) ? result : result?.questions || [];
      setQuizQuestions(qs);
      setSeenQuizQuestions((prev) => Array.from(new Set([...prev, ...qs.map((q) => q.question)])).slice(-35));
      setQuota(getQuotaStatus(settings.dailyLimit));
      if (notify && qs.length > 0) {
        notify(
          result?.source === 'ai'
            ? 'تم إنشاء اختبار ذكي جديد بنجاح ✓'
            : 'تم إعداد اختبار جديد بأسئلة موثوقة ✓',
          'success'
        );
      }
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    if (quizQuestions.length === 0) return;
    let score = 0;
    quizQuestions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) score += 1;
    });
    setQuizSubmitted(true);
    const entry = {
      id: Date.now(),
      category: quizCategory,
      difficulty: quizDifficulty,
      score,
      total: quizQuestions.length,
      date: new Date().toISOString(),
    };
    const nextHist = [entry, ...quizHistory];
    setQuizHistory(nextHist);
    saveQuizHistory(nextHist);
  };

  const dayOfYear = useMemo(() => {
    const d = new Date();
    return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
  }, []);
  const dailyRec = DAILY_RECOMMENDATIONS[dayOfYear % DAILY_RECOMMENDATIONS.length];

  return (
    <div className="section-page ai-assistant-page">
      {/* Header Banner */}
      <div className="card ai-hero-card">
        <div className="ai-hero-row">
          <div className="ai-bot-avatar">
            <Bot size={26} />
          </div>
          <div className="ai-hero-title">
            <h2>المساعد الإسلامي الذكي</h2>
            <div className="ai-status-row">
              <span className={`ai-conn-pill ${isOnline ? 'online' : 'offline'}`}>
                {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
                <span>
                  {sending || qLoading || hadithLoading || learnLoading || quizLoading
                    ? 'يكتب الإجابة الآن...'
                    : isOnline
                    ? 'متصل • محادثة نصية فقط'
                    : 'غير متصل بالإنترنت'}
                </span>
              </span>
              <span className="ai-quota-pill">
                {quota.used}/{quota.limit} اليوم
              </span>
            </div>
          </div>
          <div className="ai-hero-actions">
            <button type="button" className="header-icon-btn" onClick={createNewChat} title="محادثة جديدة">
              <Plus size={18} />
            </button>
            <button type="button" className="header-icon-btn" onClick={() => setHistoryOpen(!historyOpen)} title="السجل">
              <History size={18} />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="notif-subtabs-wrap" style={{ marginTop: '0.65rem' }}>
          {[
            { id: 'chat', label: 'المحادثة', icon: MessageSquare },
            { id: 'quran', label: 'فهم القرآن', icon: BookOpen },
            { id: 'hadith', label: 'الأحاديث', icon: ScrollText },
            { id: 'learn', label: 'التعلم والاختبار', icon: GraduationCap },
            { id: 'settings', label: 'الإعدادات', icon: SlidersHorizontal },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`notif-subtab-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* History Drawer Panel */}
      {historyOpen && (
        <div className="card ai-history-panel">
          <div className="ai-history-head">
            <h4>سجل المحادثات ({conversations.length})</h4>
            {conversations.length > 0 && (
              <button
                type="button"
                className="notif-mini-pill"
                style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                onClick={() => {
                  if (window.confirm('هل تريد حذف جميع المحادثات نهائياً؟')) {
                    updateConversations([]);
                    setActiveChatId(null);
                  }
                }}
              >
                حذف الكل
              </button>
            )}
          </div>
          <div className="search-input-wrap" style={{ marginBottom: '0.65rem' }}>
            <Search size={16} className="search-input-icon" />
            <ImeInput
              type="text"
              placeholder="ابحث داخل المحادثات..."
              value={historySearch}
              onChange={(val) => setHistorySearch(val)}
            />
          </div>
          {filteredChats.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', textAlign: 'center', margin: '0.75rem 0' }}>
              لا توجد محادثات محفوظة بعد.
            </p>
          ) : (
            <div className="ai-history-list">
              {filteredChats.map((c) => (
                <div key={c.id} className={`ai-history-item ${c.id === activeChatId ? 'active' : ''}`}>
                  {renamingId === c.id ? (
                    <div style={{ display: 'flex', gap: '0.35rem', flex: 1 }}>
                      <ImeInput
                        type="text"
                        debounceMs={0}
                        value={renameText}
                        onChange={(val) => setRenameText(val)}
                        style={{ padding: '0.35rem 0.55rem', fontSize: '0.82rem' }}
                      />
                      <button
                        type="button"
                        className="notif-mini-pill active"
                        onClick={() => {
                          const next = conversations.map((item) =>
                            item.id === c.id ? { ...item, title: renameText.trim() || item.title } : item
                          );
                          updateConversations(next);
                          setRenamingId(null);
                        }}
                      >
                        حفظ
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="ai-history-select"
                      onClick={() => {
                        setActiveChatId(c.id);
                        setTab('chat');
                        setHistoryOpen(false);
                      }}
                    >
                      <strong>{c.title}</strong>
                      <small>{formatAiTimestamp(c.updatedAt)}</small>
                    </button>
                  )}
                  <button
                    type="button"
                    className="header-icon-btn"
                    style={{ width: '32px', height: '32px' }}
                    onClick={() => {
                      setRenamingId(c.id);
                      setRenameText(c.title);
                    }}
                    title="إعادة تسمية"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    className="header-icon-btn"
                    style={{ width: '32px', height: '32px', color: '#dc2626' }}
                    onClick={() => {
                      const next = conversations.filter((item) => item.id !== c.id);
                      updateConversations(next);
                      if (activeChatId === c.id) setActiveChatId(next[0]?.id || null);
                    }}
                    title="حذف"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: CHAT */}
      {tab === 'chat' && (
        <div className="ai-chat-shell">
          {!isOnline && (
            <div className="ai-offline-notice">
              <WifiOff size={18} />
              <div>
                <strong>لا يوجد اتصال بالإنترنت حالياً</strong>
                <p>
                  المساعد الذكي يحتاج اتصالاً بالإنترنت للإجابة على الأسئلة الجديدة، لكن يمكنك تصفح المحادثات السابقة أو الرجوع إلى{' '}
                  <button type="button" className="ai-inline-link" onClick={() => onNavigate('mushaf')}>
                    المصحف المحمل
                  </button>{' '}
                  و{' '}
                  <button type="button" className="ai-inline-link" onClick={() => onNavigate('adhkar')}>
                    الأذكار
                  </button>
                  .
                </p>
              </div>
            </div>
          )}

          {/* Optional gentle daily recommendation */}
          {(!activeChat || activeChat.messages.length === 0) && (
            <>
              <div className="card ai-daily-rec-card">
                <div className="ai-daily-rec-top">
                  <Sparkles size={17} color="var(--gold)" />
                  <span className="ai-daily-rec-badge">{dailyRec.badge}</span>
                </div>
                <h4>{dailyRec.title}</h4>
                <button
                  type="button"
                  className="surah-filter-pill active"
                  onClick={() => handleSendMessage(dailyRec.prompt)}
                >
                  استكشف التوصية
                </button>
              </div>

              <div className="ai-bubble assistant">
                <div className="ai-bubble-content" style={{ whiteSpace: 'pre-line' }}>
                  {WELCOME_MSG_AR}
                </div>
              </div>

              <div className="ai-suggestions-wrap">
                {QUICK_SUGGESTIONS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    className="ai-suggestion-pill"
                    onClick={() => {
                      if (s.action === 'cards') {
                        handleGenerateCardsInChat(
                          s.label.includes('اختبار')
                            ? 'أركان الإسلام والصلاة والوضوء'
                            : 'القرآن الكريم والسيرة النبوية'
                        );
                      } else {
                        handleSendMessage(s.prompt);
                      }
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Conversation Messages */}
          {activeChat?.messages?.map((msg) => {
            const parsed = msg.role === 'assistant' ? parseCardsFromText(msg.content) : { cleanText: msg.content, cards: [] };
            const copyPlain =
              parsed.cards.length > 0
                ? [
                    parsed.cleanText,
                    ...parsed.cards.map((c, idx) => `${idx + 1}. ${c.question}\nالإجابة: ${c.answer || c.options?.[c.correctIndex] || ''}`),
                  ]
                    .filter(Boolean)
                    .join('\n\n')
                : msg.content;
            return (
              <div key={msg.id} className={`ai-bubble ${msg.role === 'user' ? 'user' : 'assistant'}`}>
                <div className="ai-bubble-content">
                  {msg.role === 'assistant' ? (
                    <>
                      {parsed.cleanText && <FormattedAiText text={parsed.cleanText} />}
                      {parsed.cards.length > 0 && <InteractiveCardsBlock cards={parsed.cards} />}
                    </>
                  ) : (
                    <span dir="auto">{msg.content}</span>
                  )}
                </div>
                {msg.role === 'assistant' && (
                  <div className="ai-bubble-footer">
                    <div className="ai-bubble-actions">
                      <button type="button" onClick={() => handleCopyText(copyPlain)} title="نسخ">
                        <Copy size={14} />
                        <span>نسخ</span>
                      </button>
                      <button type="button" onClick={() => handleShareReply(copyPlain)} title="مشاركة">
                        <Share2 size={14} />
                        <span>مشاركة</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {sending && (
            <AiLoadingWindow
              title="المساعد يحضّر الإجابة..."
              subtitle="يرتّب الشرح في نقاط منظمة وموثوقة"
            />
          )}

          {errorBanner && (
            <div className="ai-error-box">
              <AlertTriangle size={17} />
              <span>{errorBanner}</span>
              {activeChat?.messages?.length > 0 && (
                <button
                  type="button"
                  className="notif-mini-pill"
                  onClick={() => {
                    const lastUser = [...(activeChat.messages || [])].reverse().find((m) => m.role === 'user');
                    if (lastUser) handleSendMessage(lastUser.content);
                  }}
                >
                  <RotateCcw size={13} />
                  <span>إعادة المحاولة</span>
                </button>
              )}
            </div>
          )}

          <div ref={chatEndRef} />

          {/* Quick Interactive Q&A Cards Builder Drawer inside Chat */}
          {cardsTopicOpen && (
            <div className="card ai-cards-builder">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <strong style={{ fontSize: '0.88rem' }}>🃏 إنشاء بطاقات أسئلة مع أزرار الإجابات</strong>
                <button type="button" className="notif-mini-pill" onClick={() => setCardsTopicOpen(false)}>إغلاق</button>
              </div>
              <div className="pill-choice-row" style={{ marginBottom: '0.55rem' }}>
                {['القرآن الكريم', 'السيرة النبوية', 'أركان الصلاة والوضوء', 'قصص الأنبياء', 'الأحاديث النبوية'].map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    className="notif-mini-pill"
                    disabled={sending}
                    onClick={() => handleGenerateCardsInChat(tp)}
                  >
                    {tp}
                  </button>
                ))}
              </div>
              <div className="city-input-group">
                <ImeInput
                  type="text"
                  placeholder="أو اكتب موضوع البطاقات (مثلاً: سورة الكهف)..."
                  value={cardsTopicInput}
                  onChange={(val) => setCardsTopicInput(val)}
                />
                <button
                  type="button"
                  className="login-btn"
                  disabled={sending || !cardsTopicInput.trim()}
                  onClick={() => handleGenerateCardsInChat(cardsTopicInput)}
                >
                  إنشاء
                </button>
              </div>
            </div>
          )}

          {/* Strictly Text-Only Input Box (Android Arabic IME safe uncontrolled textarea) */}
          <div className="card ai-input-bar">
            <div className="ai-input-quick-strip">
              <button
                type="button"
                className={`ai-cards-trigger-pill ${cardsTopicOpen ? 'active' : ''}`}
                onClick={() => setCardsTopicOpen((prev) => !prev)}
              >
                <Layers size={14} />
                <span>بطاقات أسئلة وأجوبة</span>
              </button>
              <small style={{ color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                {inputLength}/{MAX_AI_MESSAGE_LENGTH} • العربية والدارجة والفرنسية
              </small>
            </div>
            <textarea
              ref={textareaRef}
              rows={2}
              dir="auto"
              lang="ar"
              autoComplete="off"
              spellCheck={false}
              maxLength={MAX_AI_MESSAGE_LENGTH}
              placeholder="اكتب سؤالك أو اطلب بطاقات أسئلة بالعربية، الدارجة، أو الفرنسية..."
              onInput={(e) => setInputLength(e.target.value.length)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            <div className="ai-input-footer">
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>محادثة نصية ذكية وموثوقة</span>
              <button
                type="button"
                className="login-btn"
                disabled={inputLength === 0 || sending}
                onClick={() => handleSendMessage()}
              >
                <Send size={16} />
                <span>إرسال</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QURAN EXPLAINER */}
      {tab === 'quran' && (
        <MotionDiv
          key="tab-quran"
          className="notif-section-list"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="card">
            <h3 style={{ marginBottom: '0.75rem' }}>فهم وتدبّر آية من القرآن الكريم</h3>
            <div className="grid-2">
              <div>
                <label className="label">السورة</label>
                <button
                  type="button"
                  className="themed-picker-trigger"
                  onClick={() => setQSurahPickerOpen(true)}
                >
                  <span>
                    {(() => {
                      const f = surahs.find((s) => s.id === Number(qSurahId));
                      return f ? `${f.id}. ${f.name}` : `سورة ${qSurahId}`;
                    })()}
                  </span>
                  <ChevronDown size={18} />
                </button>
                <SurahPickerModal
                  open={qSurahPickerOpen}
                  onClose={() => setQSurahPickerOpen(false)}
                  surahs={surahs}
                  selectedSurahId={qSurahId}
                  onSelect={(s) => {
                    setQSurahId(s.id);
                    setQAyahNum(1);
                  }}
                  title="اختر السورة للشرح"
                />
              </div>
              <div>
                <label className="label">رقم الآية</label>
                <input
                  type="number"
                  min="1"
                  value={qAyahNum}
                  onChange={(e) => setQAyahNum(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
              </div>
            </div>
            <button
              type="button"
              className="login-btn w-full"
              style={{ marginTop: '0.85rem', justifyContent: 'center' }}
              disabled={qLoading}
              onClick={handleLoadAndExplainVerse}
            >
              <Sparkles size={16} />
              <span>{qLoading ? 'جاري الشرح...' : 'جلب الآية والتفسير والشرح الذكي'}</span>
            </button>
          </div>

          {qVerseText && (
            <div className="card">
              <span className="ai-source-badge quran">النص القرآني الأصل (لا يُعدّل)</span>
              <p className="original-ayah-large" style={{ marginTop: '0.5rem' }}>{qVerseText}</p>
            </div>
          )}

          {qTafsirText && (
            <div className="card">
              <span className="ai-source-badge tafsir">التفسير الميسر الموثق</span>
              <p style={{ marginTop: '0.5rem', lineHeight: 1.75 }}>{qTafsirText}</p>
            </div>
          )}

          {qLoading && !qAiExplanation && (
            <AiLoadingWindow
              title="جاري جلب الآية وتحضير التفسير الميسر..."
              subtitle="تنظيم المعاني والدروس والمصادر المعتمدة"
            />
          )}

          {qAiExplanation && (
            <MotionDiv
              className="card"
              initial={{ opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span className="ai-source-badge ai">الشرح والدروس (توليد بالذكاء الاصطناعي)</span>
                <div className="ai-bubble-actions">
                  <button type="button" onClick={() => handleCopyText(qAiExplanation)}>
                    <Copy size={14} />
                  </button>
                  <button type="button" onClick={() => handleShareReply(`${qVerseText}\n\n${qAiExplanation}`)}>
                    <Share2 size={14} />
                  </button>
                </div>
              </div>
              <FormattedAiText text={qAiExplanation} />
            </MotionDiv>
          )}
        </MotionDiv>
      )}

      {/* TAB 3: HADITHS & SOURCES */}
      {tab === 'hadith' && (
        <MotionDiv
          key="tab-hadith"
          className="notif-section-list"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="card">
            <h3 style={{ marginBottom: '0.6rem' }}>البحث عن الأحاديث والتحقق من المصادر</h3>
            <div className="city-input-group">
              <ImeInput
                type="text"
                placeholder="اكتب موضوعاً أو مطلع حديث..."
                value={hadithQuery}
                onChange={(val) => setHadithQuery(val)}
              />
              <button
                type="button"
                className="login-btn"
                disabled={hadithLoading || !hadithQuery.trim()}
                onClick={handleSearchHadithAi}
              >
                <Search size={16} />
                <span>{hadithLoading ? 'جاري البحث...' : 'بحث ذكي'}</span>
              </button>
            </div>
          </div>

          {hadithLoading && (
            <AiLoadingWindow
              title="جاري البحث وتوثيق الحديث..."
              subtitle="التحقق من النص والمصدر ودرجة الصحة"
            />
          )}

          {!hadithLoading && hadithAiReply && (
            <MotionDiv
              className="card"
              initial={{ opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span className="ai-source-badge ai">تحليل الحديث والتخريج</span>
                <div className="ai-bubble-actions">
                  <button type="button" onClick={() => handleCopyText(hadithAiReply)}>
                    <Copy size={14} />
                  </button>
                  <button type="button" onClick={() => handleShareReply(hadithAiReply)}>
                    <Share2 size={14} />
                  </button>
                </div>
              </div>
              <FormattedAiText text={hadithAiReply} />
            </MotionDiv>
          )}

          <div className="card">
            <h4 style={{ marginBottom: '0.7rem' }}>أحاديث صحيحة موثوقة (متوفرة بدون إنترنت)</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {filteredLocalHadiths.length === 0 ? (
                <p className="notif-item-sub" style={{ textAlign: 'center', margin: '0.6rem 0' }}>
                  لا توجد نتائج مطابقة في القائمة المحلية — اضغط «بحث ذكي» للتحقق من الحديث عبر المساعد
                </p>
              ) : (
                filteredLocalHadiths.map((h) => (
                  <div key={h.id} className="notif-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {h.category && <span className="ai-source-badge local">{h.category}</span>}
                      {h.grade && <small style={{ color: 'var(--primary)', fontWeight: 700 }}>{h.grade}</small>}
                    </div>
                    <p style={{ fontFamily: "var(--quran-reading-font, 'Amiri Quran', serif)", fontSize: '1.08rem', lineHeight: 1.9, margin: 0, color: 'var(--text-main)' }}>
                      {h.arabic}
                    </p>
                    <small style={{ color: 'var(--primary)', fontWeight: 700 }}>
                      {h.collection}{h.reference ? ` • ${h.reference}` : ''}
                    </small>
                  </div>
                ))
              )}
            </div>
          </div>
        </MotionDiv>
      )}

      {/* TAB 4: LEARNING & SMART AI QUIZ */}
      {tab === 'learn' && (
        <MotionDiv
          key="tab-learn"
          className="notif-section-list"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="card">
            <div className="ai-learning-header-row">
              <div>
                <h3 style={{ marginBottom: '0.2rem' }}>مساحة التعلم المخصص</h3>
                <small style={{ color: 'var(--text-muted)', fontSize: '0.77rem' }}>
                  اختر مستواك ثم اضغط على أي درس لفتحه منظماً في بطاقات سهلة القراءة
                </small>
              </div>
            </div>
            <div className="pill-choice-row" style={{ margin: '0.65rem 0 0.85rem' }}>
              {[
                { id: 'beginner', label: 'مبتدئ' },
                { id: 'intermediate', label: 'متوسط' },
                { id: 'advanced', label: 'متقدم' },
              ].map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  className={`surah-filter-pill ${settings.knowledgeLevel === lvl.id ? 'active' : ''}`}
                  onClick={() => {
                    triggerTapHaptic();
                    handleUpdateSettings({ knowledgeLevel: lvl.id });
                  }}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
            <div className="ai-learning-grid">
              {LEARNING_TOPICS.map((tp) => {
                const isSelected = activeLearnTopic?.id === tp.id;
                const isBusyThis = learnLoading && isSelected;
                return (
                  <button
                    key={tp.id}
                    type="button"
                    className={`ai-learning-btn ${isSelected ? 'active' : ''} ${isBusyThis ? 'loading' : ''}`}
                    disabled={learnLoading}
                    onClick={() => handleLoadLearningTopic(tp)}
                  >
                    <span className="ai-learning-icon-wrap">
                      {isBusyThis ? <Loader2 size={17} className="spin" /> : <GraduationCap size={17} />}
                    </span>
                    <span className="ai-learning-btn-text">
                      <strong>{tp.title}</strong>
                      {isBusyThis && <small>جاري تجهيز الدرس الآن...</small>}
                    </span>
                  </button>
                );
              })}
            </div>

            <div ref={learnOutputRef}>
              <AnimatePresence mode="wait">
                {learnLoading && (
                  <AiLoadingWindow
                    key="learn-loading"
                    title={`جاري إعداد درس: ${activeLearnTopic?.title || ''}`}
                    subtitle={`حسب المستوى (${
                      settings.knowledgeLevel === 'advanced'
                        ? 'متقدم'
                        : settings.knowledgeLevel === 'intermediate'
                        ? 'متوسط'
                        : 'مبتدئ'
                    }) — تنظيم الدرس في بطاقات واضحة`}
                  />
                )}

                {!learnLoading && learnLessonReply && (
                  <MotionDiv
                    key={`learn-window-${activeLearnTopic?.id || 'res'}`}
                    className="ai-lesson-window"
                    initial={{ opacity: 0, y: 14, scale: 0.975 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                  >
                    <div className="ai-lesson-window-header">
                      <div className="ai-lesson-window-title">
                        <span className="ai-source-badge ai">
                          {settings.knowledgeLevel === 'advanced'
                            ? 'المستوى: متقدم'
                            : settings.knowledgeLevel === 'intermediate'
                            ? 'المستوى: متوسط'
                            : 'المستوى: مبتدئ'}
                        </span>
                        <h4>{activeLearnTopic?.title || 'الدرس التعليمي'}</h4>
                      </div>
                      <div className="ai-bubble-actions">
                        <button
                          type="button"
                          onClick={() => activeLearnTopic && handleLoadLearningTopic(activeLearnTopic, true)}
                          title="إعادة الشرح"
                        >
                          <RotateCcw size={14} />
                        </button>
                        <button type="button" onClick={() => handleCopyText(learnLessonReply)} title="نسخ">
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareReply(`${activeLearnTopic?.title || ''}\n\n${learnLessonReply}`)}
                          title="مشاركة"
                        >
                          <Share2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLearnLessonReply('');
                            setActiveLearnTopic(null);
                          }}
                          title="إغلاق الدرس"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                    <FormattedAiText text={learnLessonReply} />
                  </MotionDiv>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Smart AI Quiz */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <Brain size={21} color="var(--primary)" />
              <h3>الاختبار الإسلامي الذكي</h3>
            </div>

            <label className="label">اختر المجال</label>
            <div className="pill-choice-row" style={{ marginBottom: '0.75rem' }}>
              {QUIZ_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`surah-filter-pill ${quizCategory === cat ? 'active' : ''}`}
                  onClick={() => setQuizCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <label className="label">المستوى</label>
            <div className="pill-choice-row" style={{ marginBottom: '0.85rem' }}>
              {['سهل', 'متوسط', 'متقدم'].map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`surah-filter-pill ${quizDifficulty === d ? 'active' : ''}`}
                  onClick={() => setQuizDifficulty(d)}
                >
                  {d}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="login-btn w-full"
              style={{ justifyContent: 'center' }}
              disabled={quizLoading}
              onClick={handleGenerateQuiz}
            >
              <Sparkles size={16} />
              <span>{quizLoading ? 'جاري إعداد الأسئلة...' : 'إنشاء اختبار ذكي (5 أسئلة)'}</span>
            </button>

            {quizLoading && (
              <AiLoadingWindow
                title={`جاري إعداد اختبار: ${quizCategory}`}
                subtitle="تحضير 5 أسئلة تفاعلية متدرجة..."
              />
            )}

            {!quizLoading && quizQuestions.length > 0 && (
              <MotionDiv
                className="ai-quiz-list"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
              >
                {quizQuestions.map((q, idx) => (
                  <div key={q.id} className="notif-item-card">
                    <h4>{idx + 1}. {q.question}</h4>
                    <div className="ai-quiz-options">
                      {q.options.map((opt, optIdx) => {
                        const selected = quizAnswers[idx] === optIdx;
                        const isCorrect = quizSubmitted && optIdx === q.correctIndex;
                        const isWrong = quizSubmitted && selected && optIdx !== q.correctIndex;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={quizSubmitted}
                            className={`ai-quiz-opt ${selected ? 'selected' : ''} ${isCorrect ? 'correct' : ''} ${isWrong ? 'wrong' : ''}`}
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [idx]: optIdx }))}
                          >
                            <span>{opt}</span>
                            {isCorrect && <CheckCircle2 size={16} />}
                            {isWrong && <XCircle size={16} />}
                          </button>
                        );
                      })}
                    </div>
                    {quizSubmitted && q.explanation && (
                      <p className="notif-item-sub" style={{ marginTop: '0.35rem', color: 'var(--primary)' }}>
                        التوضيح: {q.explanation}
                      </p>
                    )}
                  </div>
                ))}

                {!quizSubmitted ? (
                  <button
                    type="button"
                    className="login-btn w-full"
                    style={{ justifyContent: 'center' }}
                    onClick={handleSubmitQuiz}
                  >
                    تصحيح الاختبار وحساب النتيجة
                  </button>
                ) : (
                  <div className="notif-status-toast">
                    <CheckCircle2 size={18} />
                    <span>
                      النتيجة النهائية:{' '}
                      {quizQuestions.filter((q, idx) => quizAnswers[idx] === q.correctIndex).length} / {quizQuestions.length}
                    </span>
                  </div>
                )}
              </MotionDiv>
            )}

            {quizHistory.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <h4 style={{ fontSize: '0.9rem', marginBottom: '0.45rem' }}>سجل نتائج الاختبارات</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {quizHistory.slice(0, 5).map((h) => (
                    <div key={h.id} className="notif-upcoming-row">
                      <div className="notif-upcoming-badge">{h.score}/{h.total}</div>
                      <div className="notif-upcoming-body">
                        <h5>{h.category} ({h.difficulty})</h5>
                        <span>{formatAiTimestamp(h.date)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </MotionDiv>
      )}

      {/* TAB 5: ASSISTANT SETTINGS & RELIABILITY */}
      {tab === 'settings' && (
        <MotionDiv
          key="tab-settings"
          className="notif-section-list"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="card">
            <h3 style={{ marginBottom: '0.75rem' }}>تخصيص المساعد الإسلامي الذكي</h3>
            <label className="label">لغة الرد المفضلة</label>
            <div className="pill-choice-row" style={{ marginBottom: '0.85rem' }}>
              {[
                { id: 'auto', label: 'تلقائي حسب سؤالي' },
                { id: 'ar', label: 'العربية الفصحى' },
                { id: 'darija', label: 'الدارجة المغربية' },
                { id: 'fr', label: 'Français' },
              ].map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`surah-filter-pill ${settings.responseLanguage === l.id ? 'active' : ''}`}
                  onClick={() => handleUpdateSettings({ responseLanguage: l.id })}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <label className="label">طول الإجابات</label>
            <div className="pill-choice-row" style={{ marginBottom: '0.85rem' }}>
              {[
                { id: 'concise', label: 'مختصر' },
                { id: 'balanced', label: 'متوازن' },
                { id: 'detailed', label: 'مفصّل' },
              ].map((len) => (
                <button
                  key={len.id}
                  type="button"
                  className={`surah-filter-pill ${settings.responseLength === len.id ? 'active' : ''}`}
                  onClick={() => handleUpdateSettings({ responseLength: len.id })}
                >
                  {len.label}
                </button>
              ))}
            </div>

            <div className="setting-row">
              <div>
                <strong>حفظ سجل المحادثات</strong>
                <small style={{ display: 'block', color: 'var(--text-muted)' }}>
                  حفظ المحادثات محلياً ومزامنتها عند تسجيل الدخول
                </small>
              </div>
              <button
                type="button"
                className={`setting-action-pill ${settings.saveHistory ? 'active' : ''}`}
                onClick={() => handleUpdateSettings({ saveHistory: !settings.saveHistory })}
              >
                {settings.saveHistory ? 'مفعّل ✓' : 'معطّل'}
              </button>
            </div>

            <div className="setting-row">
              <div>
                <strong>الحد اليومي للاستخدام</strong>
                <small style={{ display: 'block', color: 'var(--text-muted)' }}>
                  المستهلك اليوم: {quota.used} من أصل {quota.limit} طلب
                </small>
              </div>
              <div className="pill-choice-row compact">
                {[20, 40, 80].map((lim) => (
                  <button
                    key={lim}
                    type="button"
                    className={`notif-mini-pill ${settings.dailyLimit === lim ? 'active' : ''}`}
                    onClick={() => handleUpdateSettings({ dailyLimit: lim })}
                  >
                    {lim}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-btn-stack" style={{ marginTop: '0.85rem' }}>
              <button
                type="button"
                className="setting-secondary-btn"
                onClick={() => {
                  clearAiResponseCache();
                  if (notify) notify('تم مسح ذاكرة التخزين المؤقت للمساعد', 'success');
                }}
              >
                <span>مسح الذاكرة المؤقتة للإجابات</span>
              </button>
              <button
                type="button"
                className="setting-danger-btn"
                onClick={() => {
                  if (window.confirm('هل تريد حذف جميع المحادثات؟')) {
                    updateConversations([]);
                    setActiveChatId(null);
                  }
                }}
              >
                <span>حذف جميع المحادثات نهائياً</span>
              </button>
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
              <ShieldAlert size={20} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h4 style={{ marginBottom: '0.35rem' }}>الموثوقية الدينية والخصوصية</h4>
                <p style={{ fontSize: '0.84rem', lineHeight: 1.65, color: 'var(--text-muted)', margin: 0 }}>
                  هذا المساعد أداة معرفية مساعدة لفهم القرآن والتفسير الميسّر والأحاديث والعبادات الأساسية؛ وهو{' '}
                  <strong>ليس مفتياً شرعياً</strong>. عند وجود نوازل خاصة أو فتاوى معقدة يُنصح بالرجوع إلى أهل العلم المعتبرين.
                  تُرسل الاستفسارات عبر خادم وسيط مؤمّن دون تخزين أي مفاتيح سرية داخل التطبيق.
                </p>
              </div>
            </div>
          </div>
        </MotionDiv>
      )}
    </div>
  );
}
