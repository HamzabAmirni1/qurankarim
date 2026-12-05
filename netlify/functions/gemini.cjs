// Netlify Serverless Function for المساعد الإسلامي الذكي (Quran Karim)
// Powered by Gemini Web RPC (adapted from Hamza Amirni's ZENSTEP architecture) + optional env GEMINI_API_KEY + Pollinations fallback

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQ = 30;
const rateBuckets = new Map();

function checkRateLimit(clientKey) {
  const now = Date.now();
  const entry = rateBuckets.get(clientKey);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rateBuckets.set(clientKey, { windowStart: now, count: 1 });
    return { allowed: true, remaining: RATE_MAX_REQ - 1 };
  }
  if (entry.count >= RATE_MAX_REQ) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_MAX_REQ - entry.count };
}

function isValidReply(txt) {
  if (!txt || typeof txt !== 'string') return false;
  const clean = txt.trim();
  if (clean.length < 4) return false;
  const bad = [
    'missing text parameter',
    'missing parameter',
    'bad request',
    'rate limit',
    'too many requests',
    'error code',
    'internal server error',
    'undefined',
    'null',
    '<html>',
    '<!doctype',
    '404 not found',
    'no response received',
    'quota exceeded',
  ];
  const lower = clean.toLowerCase();
  if (bad.some((b) => lower === b || lower.startsWith(`${b}:`) || lower.startsWith(`${b} `))) {
    return false;
  }
  return true;
}

const ISLAMIC_SYSTEM_PROMPT = `
أنت "المساعد الإسلامي الذكي" المدمج في تطبيق "القرآن الكريم" (تطوير حمزة اعمرني).
أنت أداة تعليمية وتوعوية موثوقة ولست مفتياً ولا مرجعاً للإفتاء في النوازل المعقدة.

قواعد الموثوقية والأمان الديني (إلزامية):
1. لا تؤلف أبداً آية قرآنية ولا تحرّف نص القرآن الكريم أبداً. عند ذكر آية التزم بنصها الدقيق واذكر اسم السورة ورقم الآية إن تيسر.
2. لا تؤلف حديثاً نبوياً ولا تنسب قولاً للنبي ﷺ دون معرفة مصدره (مثل صحيح البخاري، صحيح مسلم، السنن الأربع...). إذا لم تكن متأكداً من الدرجة أو التخريج فصرّح بذلك بوضوح وأمانة.
3. لا تقدّم مسألة فيها خلاف فقهي معتبر كأنها قول وحيد قطعي، ولا تجعل المستحب أو السنن فرضاً أو واجباً.
4. في المسائل الفقهية المعقدة أو الفتاوى الخاصة، وجّه السائل بلطف إلى استشارة عالم أو دار إفتاء معتمدة.
5. قدّم المعلومة بأسلوب واضح، رحيم، مشجّع ومرتّب بنقاط أو خطوات، وفصّل بين النص القرآني، والتفسير الموثوق، والشرح المبسط.
6. استخدم النص المكتوب فقط (بدون ذكر أي محادثة صوتية).

قواعد اللغة:
- إذا كتب السائل بالعربية الفصحى فأجب بالعربية الفصحى السهلة المشرقة.
- إذا كتب السائل بالدارجة المغربية أو الحروف اللاتينية (Arabizi)، فأجب بدارجة مغربية محترمة، واضحة وقريبة من القلب مع الحفاظ على دقة المصطلحات الشرعية والآيات كما هي.
- إذا كتب السائل بالفرنسية، فأجب بالفرنسية الواضحة المهذبة.
`;

// Optional Tier 0: Server-side environment variable Gemini API (if configured in Netlify Dashboard)
async function askOfficialGeminiEnv(prompt, systemPrompt, history = [], timeoutMs = 11000) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('No GEMINI_API_KEY env');
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const contents = [];
    if (Array.isArray(history)) {
      for (const m of history.slice(-6)) {
        const text = m.content || m.text || '';
        if (!text) continue;
        contents.push({
          role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
          parts: [{ text }],
        });
      }
    }
    contents.push({ role: 'user', parts: [{ text: prompt }] });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.45, maxOutputTokens: 1400 },
        }),
        signal: ctrl.signal,
      }
    );
    if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
    const data = await res.json();
    const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (isValidReply(txt)) return txt.trim();
    throw new Error('Empty Gemini API response');
  } finally {
    clearTimeout(tid);
  }
}

// Tier 1: Gemini Web RPC (from ZENSTEP architecture)
async function askGeminiWeb(prompt, systemPrompt = '', history = [], timeoutMs = 13000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let histContext = '';
    if (Array.isArray(history) && history.length > 0) {
      histContext =
        '\n\n=== سجل المحادثة السابقة ===\n' +
        history
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'السائل' : 'المساعد'}: ${m.content || m.text || ''}`)
          .join('\n') +
        '\n========================\n';
    }
    const fullPrompt = systemPrompt
      ? `${systemPrompt}${histContext}\n\nسؤال المستخدم: ${prompt}`
      : `${histContext}سؤال المستخدم: ${prompt}`;

    const initRes = await fetch(
      'https://gemini.google.com/_/BardChatUi/data/batchexecute?rpcids=maGuAc&source-path=%2F&bl=boq_assistant-bard-web-server_20250814.06_p1&f.sid=-7816331052118000090&hl=en-US&_reqid=173780&rt=c',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        body: 'f.req=%5B%5B%5B%22maGuAc%22%2C%22%5B0%5D%22%2Cnull%2C%22generic%22%5D%5D%5D&',
        signal: ctrl.signal,
      }
    );
    const cookie = (initRes.headers.get('set-cookie') || '').split(';')[0];

    const payloadArr = [[fullPrompt], ['en-US'], null];
    const outerArr = [null, JSON.stringify(payloadArr)];
    const body = new URLSearchParams({ 'f.req': JSON.stringify(outerArr) }).toString();

    const genRes = await fetch(
      'https://gemini.google.com/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?bl=boq_assistant-bard-web-server_20250729.06_p0&f.sid=4206607810970164620&hl=en-US&_reqid=2813378&rt=c',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'x-goog-ext-525001261-jspb': '[1,null,null,null,"9ec249fc9ad08861",null,null,null,[4]]',
          cookie,
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        body,
        signal: ctrl.signal,
      }
    );

    if (!genRes.ok) throw new Error(`Gemini Web HTTP ${genRes.status}`);
    const text = await genRes.text();
    const chunks = [...text.matchAll(/^\d+\n(.+?)\n/gm)].map((m) => m[1]);
    for (const chunk of chunks.reverse()) {
      try {
        const realArr = JSON.parse(chunk);
        const parse1 = JSON.parse(realArr[0][2]);
        if (parse1 && parse1.length > 4 && parse1[4] && parse1[4].length > 0) {
          const textVal = parse1[4][0][1][0];
          if (isValidReply(textVal)) {
            return textVal.trim();
          }
        }
      } catch {
        // inspect previous chunk
      }
    }
    throw new Error('Gemini Web parsing failed');
  } finally {
    clearTimeout(tid);
  }
}

// Tier 2: Pollinations Fallback
async function askPollinations(prompt, systemPrompt = '', history = [], timeoutMs = 10000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const messages = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    if (Array.isArray(history)) {
      for (const m of history.slice(-6)) {
        messages.push({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content || m.text || '' });
      }
    }
    messages.push({ role: 'user', content: prompt });

    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
      body: JSON.stringify({
        messages,
        model: 'openai',
        seed: Math.floor(Math.random() * 999999),
        temperature: 0.45,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error('Pollinations error');
    const txt = await res.text();
    if (isValidReply(txt)) return txt.trim();
    throw new Error('Invalid Pollinations reply');
  } finally {
    clearTimeout(tid);
  }
}

exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, X-Client-Id',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const clientIp =
      event.headers['x-nf-client-connection-ip'] ||
      event.headers['x-forwarded-for'] ||
      event.headers['x-client-id'] ||
      'anon';
    const rl = checkRateLimit(String(clientIp).split(',')[0].trim());
    if (!rl.allowed) {
      return {
        statusCode: 429,
        headers,
        body: JSON.stringify({
          error: 'rate_limit',
          message: 'تم الوصول للحد المؤقت للطلبات لحماية الخدمة. يرجى المحاولة بعد دقائق قليلة.',
        }),
      };
    }

    const data = JSON.parse(event.body || '{}');
    const { prompt, systemPrompt, history } = data;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing prompt' }) };
    }

    const sanitizedPrompt = prompt.trim().slice(0, 1500);
    const fullSysPrompt = systemPrompt ? `${ISLAMIC_SYSTEM_PROMPT}\n\n${String(systemPrompt).slice(0, 1600)}` : ISLAMIC_SYSTEM_PROMPT;

    let reply = '';
    let provider = 'gemini-web';

    try {
      reply = await askOfficialGeminiEnv(sanitizedPrompt, fullSysPrompt, history, 11000);
      provider = 'gemini-api-env';
    } catch {
      try {
        reply = await askGeminiWeb(sanitizedPrompt, fullSysPrompt, history, 12500);
        provider = 'gemini-web';
      } catch {
        try {
          reply = await askPollinations(sanitizedPrompt, fullSysPrompt, history, 10000);
          provider = 'pollinations';
        } catch (err3) {
          return {
            statusCode: 503,
            headers,
            body: JSON.stringify({
              error: 'upstream_unavailable',
              message: 'تعذّر الاتصال بخادم الذكاء الاصطناعي حالياً. يرجى التحقق من الإنترنت وإعادة المحاولة.',
              detail: err3?.message || 'Service unavailable',
            }),
          };
        }
      }
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        reply: reply.trim(),
        provider,
        remainingQuotaWindow: rl.remaining,
        status: 'ok',
      }),
    };
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'invalid_request', message: 'صيغة الطلب غير صالحة.' }),
    };
  }
};
