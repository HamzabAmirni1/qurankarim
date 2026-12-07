import axios from 'axios';
import { VERIFIED_HADITHS } from '../data/islamicContent';
import { formatArabicDate, toLatinDigits } from '../utils/dateLocale';

const CITY_MATCH_MAP = [
  { terms: ['الرباط', 'rabat'], query: 'Rabat', country: 'Morocco' },
  { terms: ['الدار البيضاء', 'كازا', 'casablanca'], query: 'Casablanca', country: 'Morocco' },
  { terms: ['مراكش', 'marrakech', 'marrakesh'], query: 'Marrakech', country: 'Morocco' },
  { terms: ['فاس', 'fes', 'fez'], query: 'Fes', country: 'Morocco' },
  { terms: ['طنجة', 'tanger', 'tangier'], query: 'Tangier', country: 'Morocco' },
  { terms: ['أكادير', 'اكادير', 'agadir'], query: 'Agadir', country: 'Morocco' },
  { terms: ['مكناس', 'meknes'], query: 'Meknes', country: 'Morocco' },
  { terms: ['وجدة', 'oujda'], query: 'Oujda', country: 'Morocco' },
  { terms: ['تطوان', 'tetouan'], query: 'Tetouan', country: 'Morocco' },
  { terms: ['القنيطرة', 'kenitra'], query: 'Kenitra', country: 'Morocco' },
  { terms: ['آسفي', 'safi'], query: 'Safi', country: 'Morocco' },
  { terms: ['مكة', 'makkah', 'mecca'], query: 'Makkah', country: 'Saudi Arabia' },
  { terms: ['المدينة', 'madinah', 'medina'], query: 'Madinah', country: 'Saudi Arabia' },
  { terms: ['الرياض', 'riyadh'], query: 'Riyadh', country: 'Saudi Arabia' },
  { terms: ['القاهرة', 'cairo'], query: 'Cairo', country: 'Egypt' },
  { terms: ['باريس', 'paris'], query: 'Paris', country: 'France' },
  { terms: ['الجزائر', 'algiers'], query: 'Algiers', country: 'Algeria' },
  { terms: ['تونس', 'tunis'], query: 'Tunis', country: 'Tunisia' },
];

let cachedOfflineQuranJson = null;
let cachedOfflineAdhkarJson = null;

async function getOfflineQuranData() {
  if (cachedOfflineQuranJson) return cachedOfflineQuranJson;
  try {
    const res = await fetch('./data/quran.json');
    if (res.ok) {
      cachedOfflineQuranJson = await res.json();
      return cachedOfflineQuranJson;
    }
  } catch {
    // ignore
  }
  return null;
}

async function getOfflineAdhkarEntries(appAdhkar) {
  let sourceDict = appAdhkar && typeof appAdhkar === 'object' ? appAdhkar : null;
  if (!sourceDict) {
    if (!cachedOfflineAdhkarJson) {
      try {
        const res = await fetch('./data/adhkar.json');
        if (res.ok) cachedOfflineAdhkarJson = await res.json();
      } catch {
        // ignore
      }
    }
    sourceDict = cachedOfflineAdhkarJson;
  }
  const flat = [];
  if (sourceDict && typeof sourceDict === 'object') {
    for (const [cat, arr] of Object.entries(sourceDict)) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        const txt = item?.content || item?.text || item?.zikr || '';
        if (!txt) continue;
        flat.push({
          category: item?.category || cat,
          text: txt,
          count: item?.count || 1,
          reference: item?.ref || item?.reference || 'حصن المسلم',
        });
      }
    }
  }
  if (flat.length === 0) {
    flat.push(
      {
        category: 'أذكار الصباح',
        text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لا إِلَهَ إِلا اللَّهُ وَحْدَهُ لا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
        count: 1,
        reference: 'صحيح مسلم',
      },
      {
        category: 'أذكار المساء',
        text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لا إِلَهَ إِلا اللَّهُ وَحْدَهُ لا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
        count: 1,
        reference: 'صحيح مسلم',
      },
      {
        category: 'الاستغفار',
        text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ',
        count: 3,
        reference: 'صحيح الترمذي وأبو داود',
      }
    );
  }
  return flat;
}

function normalizeArabicLoose(str) {
  return String(str || '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/^سورة\s+/i, '')
    .trim();
}

export async function gatherVerifiedAppContext(prompt, appContext = {}) {
  const cleanPrompt = String(prompt || '').trim();
  const lower = cleanPrompt.toLowerCase();
  const normPrompt = normalizeArabicLoose(cleanPrompt);
  const parts = [];
  const sourcesUsed = [];
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

  // 1. Live User App Snapshot (City, Prayer Times, Hijri Date, Reading Progress)
  const appLines = [];
  const todayGregorian = formatArabicDate(new Date(), {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  appLines.push(`التاريخ اليوم: ${todayGregorian}${appContext.hijriDateStr ? ` • ${toLatinDigits(appContext.hijriDateStr)}` : ''}`);

  if (appContext.city) {
    appLines.push(`مدينة المستخدم الحالية في التطبيق: ${appContext.city}`);
  }
  if (appContext.prayerTimes) {
    const pt = appContext.prayerTimes;
    appLines.push(
      `مواقيت الصلاة اليوم (${appContext.city || 'المدينة الحالية'}) من Aladhan API: الفجر ${toLatinDigits(pt.Fajr || '--')} | الشروق ${toLatinDigits(pt.Sunrise || '--')} | الظهر ${toLatinDigits(pt.Dhuhr || '--')} | العصر ${toLatinDigits(pt.Asr || '--')} | المغرب ${toLatinDigits(pt.Maghrib || '--')} | العشاء ${toLatinDigits(pt.Isha || '--')}`
    );
    sourcesUsed.push('Aladhan Prayer API');
  }
  if (appContext.nextPrayerInfo?.name) {
    appLines.push(
      `الصلاة القادمة: ${appContext.nextPrayerInfo.name} الساعة ${toLatinDigits(appContext.nextPrayerInfo.time || '')} (المتبقي: ${toLatinDigits(appContext.nextPrayerInfo.countdown || '')})`
    );
  }
  if (appContext.lastRead?.surahName) {
    appLines.push(
      `آخر قراءة مسجلة للمستخدم: سورة ${appContext.lastRead.surahName} — آية ${toLatinDigits(appContext.lastRead.ayahNumber)}`
    );
  }
  if (appContext.selectedReciter?.name) {
    appLines.push(`القارئ المحدد حالياً: ${appContext.selectedReciter.name}`);
  }
  if (appContext.khatmaPlan?.days) {
    const done = Array.isArray(appContext.completedKhatmaDays) ? appContext.completedKhatmaDays.length : 0;
    appLines.push(`خطة الختمة: ${toLatinDigits(done)} من ${toLatinDigits(appContext.khatmaPlan.days)} يوم مكتمل`);
  }
  parts.push(`=== بيانات التطبيق الحالية (موثوقة ومباشرة من الجهاز/API) ===\n${appLines.join('\n')}`);

  // 2. Dynamic Aladhan API lookup if user asks about prayer times for a specific other city
  const asksPrayer = /صلاة|مواقيت|أذان|اذان|الفجر|الظهر|العصر|المغرب|العشاء|fajr|dhuhr|asr|maghrib|isha|pri[eè]re/i.test(cleanPrompt);
  if (asksPrayer && isOnline) {
    const matchedCity = CITY_MATCH_MAP.find((c) => c.terms.some((term) => lower.includes(term.toLowerCase())));
    if (matchedCity && matchedCity.query.toLowerCase() !== String(appContext.city || '').toLowerCase()) {
      try {
        const { data } = await axios.get('https://api.aladhan.com/v1/timingsByCity', {
          params: {
            city: matchedCity.query,
            country: matchedCity.country,
            method: appContext.prayerMethod || 3,
          },
          timeout: 4500,
        });
        const t = data?.data?.timings;
        const h = data?.data?.date?.hijri;
        if (t) {
          parts.push(
            `=== نتائج Aladhan API المباشرة لمدينة ${matchedCity.query} ===\nالتاريخ الهجري: ${toLatinDigits(h?.day || '')} ${h?.month?.ar || ''} ${toLatinDigits(h?.year || '')} هـ\nالفجر: ${toLatinDigits(t.Fajr)} | الشروق: ${toLatinDigits(t.Sunrise)} | الظهر: ${toLatinDigits(t.Dhuhr)} | العصر: ${toLatinDigits(t.Asr)} | المغرب: ${toLatinDigits(t.Maghrib)} | العشاء: ${toLatinDigits(t.Isha)}`
          );
          sourcesUsed.push(`Aladhan API (${matchedCity.query})`);
        }
      } catch {
        parts.push(`=== تنبيه Aladhan API ===\nتعذر جلب مواقيت مدينة ${matchedCity.query} من الخادم حالياً.`);
      }
    }
  }

  // 3. Quran Verse / Surah API & Offline Quran JSON + QuranEnc Tafsir Lookup
  let targetSurahNum = null;
  let targetAyahNum = null;

  if (/آية الكرسي|اية الكرسي|kursi/i.test(cleanPrompt)) {
    targetSurahNum = 2;
    targetAyahNum = 255;
  } else {
    const colonMatch = cleanPrompt.match(/\b(\d{1,3})\s*:\s*(\d{1,3})\b/);
    if (colonMatch) {
      const s = Number(colonMatch[1]);
      const a = Number(colonMatch[2]);
      if (s >= 1 && s <= 114 && a >= 1) {
        targetSurahNum = s;
        targetAyahNum = a;
      }
    } else if (Array.isArray(appContext.surahs) && appContext.surahs.length > 0) {
      const foundSurah = appContext.surahs.find((s) => {
        const cleanS = normalizeArabicLoose(s.name);
        return cleanS.length >= 2 && normPrompt.includes(cleanS);
      });
      if (foundSurah) {
        targetSurahNum = foundSurah.id;
        const ayahMatch = toLatinDigits(cleanPrompt).match(/(?:الآية|اية|آية|آيه|رقم|verse)\s*(\d{1,3})/i);
        if (ayahMatch) {
          targetAyahNum = Number(ayahMatch[1]);
        }
      }
    }
  }

  if (targetSurahNum) {
    const qData = await getOfflineQuranData();
    const surahObj = qData?.data?.surahs?.find((s) => s.number === Number(targetSurahNum));
    if (surahObj) {
      if (targetAyahNum) {
        const ay = surahObj.ayahs?.find((a) => a.numberInSurah === Number(targetAyahNum));
        if (ay?.text) {
          let tafsirSnippet = '';
          if (isOnline) {
            try {
              const { data } = await axios.get(
                `https://quranenc.com/api/v1/translation/aya/arabic_moyassar/${targetSurahNum}/${targetAyahNum}`,
                { timeout: 4000 }
              );
              if (data?.result?.translation) tafsirSnippet = data.result.translation;
            } catch {
              // fallback silently
            }
          }
          parts.push(
            `=== النص القرآني الموثق (${surahObj.name} — الآية ${targetAyahNum}) ===\nالنص بالرسم والتشكيل (التزم به حرفياً ولا تغيّره): «${ay.text}»${
              tafsirSnippet ? `\nالتفسير الميسر (QuranEnc API): ${tafsirSnippet}` : ''
            }`
          );
          sourcesUsed.push('مصدر القرآن الموثق + التفسير الميسر');
        }
      } else if (Array.isArray(surahObj.ayahs)) {
        const previewAyahs = surahObj.ayahs
          .slice(0, 7)
          .map((a) => `(${a.numberInSurah}) ${a.text}`)
          .join(' ');
        parts.push(
          `=== معلومات سورة ${surahObj.name} (رقم ${surahObj.number} — عدد الآيات: ${surahObj.ayahs.length}) ===\nمطلع السورة الموثق: ${previewAyahs}`
        );
        sourcesUsed.push('بيانات القرآن المحلية الموثقة');
      }
    }
  }

  // 4. Verified Authentic Adhkar Lookup
  const asksAdhkar = /أذكار|اذكار|ذكر|دعاء|الصباح|المساء|النوم|الاستيقاظ|الاستغفار|تسبيح|adkar|adhkar/i.test(cleanPrompt);
  if (asksAdhkar) {
    const allAdhkar = await getOfflineAdhkarEntries(appContext.adhkar);
    const matches = allAdhkar.filter((d) => {
      const hay = normalizeArabicLoose(`${d.category} ${d.text} ${d.reference}`);
      if (normPrompt.includes('صباح') && hay.includes('صباح')) return true;
      if (normPrompt.includes('مساء') && hay.includes('مساء')) return true;
      if (normPrompt.includes('نوم') && hay.includes('نوم')) return true;
      if ((normPrompt.includes('استغفار') || normPrompt.includes('توب')) && hay.includes('استغفر')) return true;
      if (normPrompt.includes('بعد الصلا') && hay.includes('بعد الصلا')) return true;
      return false;
    }).slice(0, 5);

    const pool = matches.length > 0 ? matches : allAdhkar.slice(0, 4);
    const formatted = pool
      .map(
        (d, idx) =>
          `${idx + 1}. [${d.category}] (عدد التكرار: ${d.count}) — «${d.text}» — المصدر: ${d.reference || 'حصن المسلم'}`
      )
      .join('\n');
    parts.push(`=== أذكار موثقة من قاعدة بيانات التطبيق (حافظ على اللفظ والتشكيل وعدد التكرار كما هو) ===\n${formatted}`);
    sourcesUsed.push('قاعدة الأذكار الموثقة');
  }

  // 5. Verified Sahih Hadith Lookup
  const asksHadith = /حديث|أحاديث|احاديث|صحيح|البخاري|مسلم|hadith|سنن/i.test(cleanPrompt);
  if (asksHadith) {
    const tokens = normPrompt.split(/\s+/).filter((w) => w.length >= 3);
    const matchedHadiths = VERIFIED_HADITHS.filter((h) => {
      const hay = normalizeArabicLoose(`${h.arabic} ${h.category || ''} ${h.collection || ''}`);
      return tokens.some((tok) => hay.includes(tok));
    }).slice(0, 4);

    const pool = matchedHadiths.length > 0 ? matchedHadiths : VERIFIED_HADITHS.slice(0, 3);
    const formatted = pool
      .map(
        (h, idx) =>
          `${idx + 1}. «${h.arabic}»\n   المصدر: ${h.collection || ''} ${h.reference || ''} • الدرجة: ${h.grade || 'صحيح'}`
      )
      .join('\n');
    parts.push(`=== أحاديث صحيحة موثقة من قاعدة التطبيق (لا تغيّر نص الحديث أو رقمه) ===\n${formatted}`);
    sourcesUsed.push('قاعدة الأحاديث الصحيحة');
  }

  return {
    contextBlock: parts.join('\n\n'),
    sourcesUsed,
  };
}
