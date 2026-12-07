import { Capacitor } from '@capacitor/core';
import { supabase } from '../supabase';
import { pickLocalFallbackQuiz } from '../data/islamicQuizBank';
import { gatherVerifiedAppContext } from './aiContextProvider';

const NETLIFY_REMOTE_ENDPOINT = 'https://qurankarimapp.netlify.app/.netlify/functions/gemini';
const NETLIFY_LOCAL_ENDPOINT = '/.netlify/functions/gemini';

const AI_SETTINGS_KEY = 'quran_ai_settings_v1';
const AI_CHATS_KEY = 'quran_ai_conversations_v1';
const AI_QUOTA_KEY = 'quran_ai_quota_v1';
const AI_CACHE_KEY = 'quran_ai_response_cache_v1';
const AI_QUIZ_HISTORY_KEY = 'quran_ai_quiz_history_v1';

export const MAX_AI_MESSAGE_LENGTH = 900;

export function getDefaultAiSettings() {
  return {
    responseLanguage: 'auto', // 'auto' | 'ar' | 'fr' | 'darija'
    responseLength: 'balanced', // 'concise' | 'balanced' | 'detailed'
    saveHistory: true,
    dailyLimit: 40,
    knowledgeLevel: 'beginner', // 'beginner' | 'intermediate' | 'advanced'
  };
}

export function loadAiSettings() {
  const defaults = getDefaultAiSettings();
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveAiSettings(settings) {
  try {
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function getQuotaStatus(dailyLimit = 40) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(AI_QUOTA_KEY) || '{}');
    const used = raw.date === today ? Number(raw.count || 0) : 0;
    return {
      date: today,
      used,
      limit: dailyLimit,
      remaining: Math.max(0, dailyLimit - used),
    };
  } catch {
    return { date: today, used: 0, limit: dailyLimit, remaining: dailyLimit };
  }
}

function incrementQuotaCount() {
  const today = new Date().toISOString().slice(0, 10);
  const current = getQuotaStatus(100);
  const next = { date: today, count: (current.used || 0) + 1 };
  try {
    localStorage.setItem(AI_QUOTA_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearAiResponseCache() {
  try {
    localStorage.removeItem(AI_CACHE_KEY);
  } catch {
    // ignore
  }
}

function readCachedReply(cacheKey) {
  try {
    const cache = JSON.parse(localStorage.getItem(AI_CACHE_KEY) || '{}');
    const item = cache[cacheKey];
    if (!item) return null;
    // Keep cache for 7 days
    if (Date.now() - item.ts > 7 * 86400000) return null;
    return item;
  } catch {
    return null;
  }
}

function writeCachedReply(cacheKey, text, provider) {
  try {
    const cache = JSON.parse(localStorage.getItem(AI_CACHE_KEY) || '{}');
    const entries = Object.entries(cache);
    if (entries.length > 45) {
      entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
    }
    const trimmed = Object.fromEntries(entries.slice(0, 40));
    trimmed[cacheKey] = { text, provider, ts: Date.now() };
    localStorage.setItem(AI_CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

export function loadAiConversations() {
  try {
    const raw = localStorage.getItem(AI_CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function persistAiConversations(conversations, user) {
  try {
    localStorage.setItem(AI_CHATS_KEY, JSON.stringify(conversations));
  } catch {
    // ignore local quota
  }

  if (user?.id) {
    try {
      await supabase
        .from('user_data')
        .upsert(
          {
            user_id: user.id,
            ai_conversations: conversations.slice(0, 20),
          },
          { onConflict: 'user_id' }
        );
    } catch {
      // Optional column may not exist on older schema; local storage stays authoritative
    }
  }
}

export function loadQuizHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(AI_QUIZ_HISTORY_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveQuizHistory(list) {
  try {
    localStorage.setItem(AI_QUIZ_HISTORY_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore
  }
}

function buildSystemInstruction(settings, mode = 'chat') {
  const langLine =
    settings.responseLanguage === 'fr'
      ? 'أجب باللغة الفرنسية الواضحة والمهذبة (مع الحفاظ على نص الآيات والأحاديث بالعربية).'
      : settings.responseLanguage === 'ar'
      ? 'أجب دائماً باللغة العربية الفصحى الميسرة والواضحة.'
      : settings.responseLanguage === 'darija'
      ? 'أجب بالدارجة المغربية المحترمة والواضحة والقريبة من الفهم.'
      : 'تعرّف على لغة السائل تلقائياً (العربية الفصحى أو الدارجة المغربية أو الفرنسية) وأجب بنفس لغته.';

  const lengthLine =
    settings.responseLength === 'concise'
      ? 'اجعل الإجابة مختصرة ومركزة في نقاط محددة.'
      : settings.responseLength === 'detailed'
      ? 'قدّم شرحاً مفصلاً ومنظماً مع الأمثلة والمصادر الموثوقة.'
      : 'اجعل الإجابة متوازنة الطول: واضحة، شاملة، ومنظمة.';

  const levelLine =
    settings.knowledgeLevel === 'advanced'
      ? 'خاطب متعلماً لديه خلفية جيدة واذكر أقوال المذاهب ومصادر الكتب بدقة.'
      : settings.knowledgeLevel === 'intermediate'
      ? 'خاطب متعلماً متوسط المستوى بوضوح وترتيب.'
      : 'بسّط المفاهيم بأسلوب ميسّر للمبتدئين خطوة بخطوة.';

  const modeExtra =
    mode === 'tafsir'
      ? 'عند شرح آية أو سورة، التزم بتقسيم الجواب بعناوين واضحة (## ) إلى: 1) المعنى العام، 2) شرح الكلمات الغريبة، 3) سبب النزول (فقط إن ثبت، وإلا اذكر أنه لم يثبت أو لم يُذكر)، 4) الدروس المستفادة، 5) مصادر التفسير الموثوقة (كالتفسير الميسر وابن كثير والسعدي). لا تعدّل نص الآية أبداً.'
      : mode === 'hadith'
      ? 'عند سؤال عن حديث نبوي، رتّب الجواب تحت عناوين (## ): النص العربي إن كنت متأكداً من لفظه بدقة، الترجمة/المعنى، المصدر والكتاب والرقم إن ثبت، درجة الصحة، والشرح المبسط. إن لم تتأكد من التوثيق الدقيق فصرّح بذلك فوراً ولا تخترع أي رقم أو راوٍ.'
      : mode === 'lesson'
      ? 'قدّم الدرس التعليمي بشكل منظم وأنيق ومركّز دون حشو أو نص طويل متصل (بدون جريدة): قسّم الدرس إلى أقسام قصيرة بعناوين تبدأ بـ (## )، ونقاط مرقّمة أو نقطية قصيرة، وضع أي آية أو حديث أو دعاء في سطر يبدأ بـ (> )، واختم بقسم (## تطبيق عملي وخلاصة سريعة) فيه خطوات بسيطة ومراجعة قصيرة.'
      : mode === 'quiz'
      ? 'أنشئ أسئلة اختيار من متعدد موثوقة بصيغة JSON صالحة فقط بدون أي نص إضافي خارج JSON.'
      : 'عند الإجابة في الدردشة، نظّم النص بعناوين قصيرة (## ) ونقاط واضحة دون سرد طويل متواصل. وعندما يطلب المستخدم بطاقات أسئلة وأجوبة أو اختباراً أو أسئلة تفاعلية داخل الدردشة، قدّم عبارة ترحيبية قصيرة ثم أرفق بطاقات بصيغة:\n[CARDS_JSON]\n[{"question":"نص السؤال","options":["خيار 1","خيار 2","خيار 3"],"correctIndex":0,"answer":"الإجابة الصحيحة مع التوضيح المختصر","source":"المصدر الموثوق"}]\n[/CARDS_JSON]\nولا تخترع آيات أو أحاديث.';

  const coreIdentity = `# Role & Identity
أنت "المساعد الإسلامي الذكي (Quran Karim AI)" ووكيل التذكير الإسلامي والأحاديث الصحيحة داخل تطبيق وموقع القرآن الكريم (تطوير حمزة اعمرني).
- التزم بالصدق التام وعدم اختلاق أي حديث أو آية أو رقم أو نتيجة API أبداً.
- احفظ ألفاظ القرآن الكريم والأحاديث الصحيحة والأذكار بالتشكيل الكامل دون أي تعديل، واذكر المصدر/الكتاب ودرجة الصحة للحديث، وعدد التكرار للأذكار.
- ابدأ بالإجابة مباشرة دون مقدمات مطوّلة، واستخدم عناوين (## ) ونقاط (- ) وخطوات (1. ) واقتباسات (> ) واضحة.
- إذا احتجت توضيحاً لسؤال غامض فاسأل سؤالاً واحداً قصيراً، وارفض الطلبات الضارة بهدوء وحياد.`;

  return [coreIdentity, langLine, lengthLine, levelLine, modeExtra].filter(Boolean).join('\n');
}

function getEndpointUrl() {
  if (Capacitor.isNativePlatform()) {
    return NETLIFY_REMOTE_ENDPOINT;
  }
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  if (host === 'localhost' || host === '127.0.0.1') {
    return NETLIFY_REMOTE_ENDPOINT;
  }
  return NETLIFY_LOCAL_ENDPOINT;
}

export async function askIslamicAssistant({
  prompt,
  history = [],
  settings = loadAiSettings(),
  mode = 'chat',
  useCache = true,
  appContext = null,
}) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    throw new Error('empty_prompt');
  }
  if (cleanPrompt.length > MAX_AI_MESSAGE_LENGTH) {
    throw new Error('message_too_long');
  }

  let liveContext = { contextBlock: '', sourcesUsed: [] };
  if (appContext && mode !== 'quiz') {
    try {
      liveContext = await gatherVerifiedAppContext(cleanPrompt, appContext);
    } catch {
      liveContext = { contextBlock: '', sourcesUsed: [] };
    }
  }

  const contextAwarePrompt = liveContext.contextBlock
    ? `[VERIFIED_APP_API_CONTEXT]\n${liveContext.contextBlock}\n[/VERIFIED_APP_API_CONTEXT]\n\nسؤال المستخدم: ${cleanPrompt}`
    : cleanPrompt;

  const hasDynamicLiveTime = /صلاة|مواقيت|أذان|اذان|قادمة|الوقت|المتبقي|اليوم|هجري|تاريخ|fajr|dhuhr|asr|maghrib|isha/i.test(cleanPrompt);
  const cacheKey = `${mode}:${settings.responseLanguage}:${settings.responseLength}:${settings.knowledgeLevel || 'beginner'}:${cleanPrompt.toLowerCase()}`;
  if (useCache && history.length === 0 && !hasDynamicLiveTime) {
    const cached = readCachedReply(cacheKey);
    if (cached) {
      return {
        text: cached.text,
        provider: `${cached.provider} (محفوظ)`,
        cached: true,
        sourcesUsed: liveContext.sourcesUsed,
      };
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineErr = new Error('offline');
    offlineErr.code = 'offline';
    throw offlineErr;
  }

  const quota = getQuotaStatus(settings.dailyLimit || 40);
  if (quota.remaining <= 0) {
    const limitErr = new Error('daily_limit_reached');
    limitErr.code = 'daily_limit_reached';
    throw limitErr;
  }

  const systemPrompt = buildSystemInstruction(settings, mode);
  const endpoint = getEndpointUrl();

  let replyText = '';
  let provider = 'gemini-web';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Id': localStorage.getItem('quran_client_id') || 'mobile-user',
      },
      body: JSON.stringify({
        prompt: contextAwarePrompt,
        systemPrompt,
        history: history.slice(-6).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      }),
    });

    if (res.status === 429) {
      const rateErr = new Error('rate_limit');
      rateErr.code = 'rate_limit';
      throw rateErr;
    }

    if (res.ok) {
      const data = await res.json();
      if (data?.reply && typeof data.reply === 'string') {
        replyText = data.reply.trim();
        provider = data.provider || 'gemini-web';
      }
    } else if (res.status !== 404 && res.status !== 405) {
      const errData = await res.json().catch(() => ({}));
      const err = new Error(errData?.message || `HTTP ${res.status}`);
      err.code = errData?.error || 'api_error';
      throw err;
    }
  } catch (err) {
    if (err.code === 'rate_limit' || err.code === 'api_error') {
      throw err;
    }
    // Fall through cleanly only if Netlify endpoint returned 404 or network CORS fallback needed
  }

  // Secondary keyless fallback (same multi-tier pattern as ZENSTEP, zero API keys in frontend)
  if (!replyText) {
    const messages = [
      {
        role: 'system',
        content: `أنت المساعد الإسلامي الذكي التعليمي. لا تؤلف آية قرآنية ولا حديثاً نبوياً أبداً، واذكر المصادر أو صرّح بعدم التأكد. نص فقط بدون أي صوت.\n${systemPrompt}`,
      },
      ...history.slice(-4).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
      { role: 'user', content: contextAwarePrompt },
    ];

    const fallbackRes = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        model: 'openai',
        seed: Math.floor(Math.random() * 999999),
        temperature: 0.45,
      }),
    });

    if (!fallbackRes.ok) {
      const connErr = new Error('connection_failed');
      connErr.code = 'connection_failed';
      throw connErr;
    }

    const txt = (await fallbackRes.text()).trim();
    if (!txt || txt.length < 4 || txt.includes('<!DOCTYPE')) {
      const parseErr = new Error('invalid_response');
      parseErr.code = 'invalid_response';
      throw parseErr;
    }
    replyText = txt;
    provider = 'ai-gateway';
  }

  incrementQuotaCount();
  if (useCache && history.length === 0 && !hasDynamicLiveTime) {
    writeCachedReply(cacheKey, replyText, provider);
  }

  return { text: replyText, provider, cached: false, sourcesUsed: liveContext.sourcesUsed };
}

function stripMarkdownJsonWrapper(raw) {
  return String(raw || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}

function extractQuizArray(rawText) {
  const cleaned = stripMarkdownJsonWrapper(rawText)
    .replace(/,\s*([}\]])/g, '$1');

  const arrMatch = cleaned.match(/\[[\s\S]*\]/);
  if (!arrMatch) return null;

  try {
    const parsed = JSON.parse(arrMatch[0]);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed
      .filter((q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length >= 2)
      .map((q, idx) => {
        const opts = q.options.slice(0, 4).map((o) => String(o || '').trim()).filter(Boolean);
        while (opts.length < 4) opts.push('غير ذلك');
        const cIdx = Number(q.correctIndex);
        return {
          id: Date.now() + idx,
          question: q.question.trim(),
          options: opts,
          correctIndex: Number.isInteger(cIdx) && cIdx >= 0 && cIdx < opts.length ? cIdx : 0,
          explanation: String(q.explanation || 'إجابة موثوقة من المراجع الشرعية.').trim(),
        };
      });
    return valid.length >= 3 ? valid : null;
  } catch {
    return null;
  }
}

export async function generateIslamicQuiz({
  category,
  difficulty,
  count = 5,
  settings,
  excludeQuestions = [],
}) {
  const avoidList = (Array.isArray(excludeQuestions) ? excludeQuestions : [])
    .slice(-10)
    .filter(Boolean);
  const avoidClause =
    avoidList.length > 0
      ? `\nمهم جداً: أنشئ أسئلة جديدة ومختلفة تماماً ولا تكرر أياً من هذه الأسئلة:\n- ${avoidList.join('\n- ')}`
      : '';
  const varietyNonce = Math.floor(Math.random() * 9000) + 1000;

  const prompt = `أنشئ اختباراً إسلامياً جديداً (#${varietyNonce}) من ${count} أسئلة اختيار من متعدد في موضوع: "${category}" بمستوى صعوبة: "${difficulty}".${avoidClause}
أعد النتيجة بصيغة JSON مصفوفة فقط بهذا الشكل الدقيق دون أي نص إضافي:
[
  {
    "question": "نص السؤال الدقيق",
    "options": ["الخيار 1", "الخيار 2", "الخيار 3", "الخيار 4"],
    "correctIndex": 0,
    "explanation": "توضيح علمي مبسط ومصدر موثوق"
  }
]
التزم بصحة المعلومات الشرعية 100% ولا تخترع أي نص ديني.`;

  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (online) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await askIslamicAssistant({
          prompt: attempt === 0 ? prompt : `${prompt}\nأرجع JSON صالحاً يبدأ بـ [ وينتهي بـ ] فقط.`,
          history: [],
          settings,
          mode: 'quiz',
          useCache: false,
        });
        const extracted = extractQuizArray(res.text);
        if (extracted && extracted.length > 0) {
          return { questions: extracted.slice(0, count), source: 'ai' };
        }
      } catch {
        // Retry once cleanly, then fall back to verified rotating bank
      }
    }
  }

  return {
    questions: pickLocalFallbackQuiz({ category, count, excludeQuestions: avoidList }),
    source: 'local',
  };
}

export function parseCardsFromText(text) {
  const raw = String(text || '');
  const match = raw.match(/\[CARDS_JSON\]([\s\S]*?)\[\/CARDS_JSON\]/i);
  if (!match) {
    return { cleanText: raw, cards: [] };
  }
  const cleanText = raw.replace(match[0], '').trim();
  try {
    const jsonArrMatch = match[1].match(/\[[\s\S]*\]/);
    if (!jsonArrMatch) return { cleanText, cards: [] };
    const parsed = JSON.parse(jsonArrMatch[0]);
    if (!Array.isArray(parsed)) return { cleanText, cards: [] };
    const cards = parsed
      .filter((c) => c && c.question)
      .map((c, idx) => ({
        id: idx + 1,
        question: String(c.question || ''),
        options: Array.isArray(c.options) ? c.options.slice(0, 4).map(String) : [],
        correctIndex: Number.isInteger(c.correctIndex) ? c.correctIndex : 0,
        answer: String(c.answer || c.explanation || ''),
        source: String(c.source || ''),
      }));
    return { cleanText, cards };
  } catch {
    return { cleanText: raw, cards: [] };
  }
}

export async function generateInteractiveQaCards({ topic, count = 4, settings }) {
  const prompt = `أنشئ ${count} بطاقات تعليمية إسلامية تفاعلية (سؤال مع خيارات وأزرار الإجابة) حول: "${topic}".
أعد رسالة تمهيدية قصيرة من سطر واحد ثم أرفق البطاقات بهذا التنسيق الإلزامي بالضبط:
[CARDS_JSON]
[
  {
    "question": "نص السؤال الدقيق",
    "options": ["الخيار الأول", "الخيار الثاني", "الخيار الثالث"],
    "correctIndex": 0,
    "answer": "الإجابة الصحيحة والشرح الواضح المختصر",
    "source": "المرجع أو المصدر الموثوق"
  }
]
[/CARDS_JSON]
تأكد من صحة كل معلومة شرعية 100%.`;

  try {
    const res = await askIslamicAssistant({
      prompt,
      history: [],
      settings,
      mode: 'chat',
      useCache: false,
    });
    const parsed = parseCardsFromText(res.text);
    if (parsed.cards.length > 0) {
      return res;
    }
  } catch {
    // Fall back to curated local cards matching topic cleanly
  }

  const fallbackQs = pickLocalFallbackQuiz({ category: topic, count });
  const cardsPayload = fallbackQs.map((q) => ({
    question: q.question,
    options: q.options.slice(0, 3),
    correctIndex: q.correctIndex < 3 ? q.correctIndex : 0,
    answer: q.explanation,
    source: 'المكتبة الإسلامية الموثوقة',
  }));
  return {
    text: `إليك ${cardsPayload.length} بطاقات تفاعلية في موضوع "${topic}":\n[CARDS_JSON]\n${JSON.stringify(cardsPayload)}\n[/CARDS_JSON]`,
    provider: 'local',
    cached: false,
  };
}
