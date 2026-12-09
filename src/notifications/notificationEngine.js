import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export const NOTIF_PREFS_STORAGE_KEY = 'quran_notif_prefs_v1';
export const NOTIF_SCHEDULE_CACHE_KEY = 'quran_notif_scheduled_cache_v1';
export const ACTION_TYPE_OPEN_SNOOZE = 'QURAN_OPEN_OR_SNOOZE';

const CHANNEL_PREFIX = 'qk_';
const MAX_SCHEDULE_AHEAD_DAYS = 7;
const MIN_SPACING_MINUTES = 18;
const APP_NOTIFICATION_MIN_ID = 10000;
const APP_NOTIFICATION_MAX_ID = 999999;

export const PRAYER_KEYS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
export const PRAYER_OFFSETS = [0, 5, 10, 15];

export const PRAYER_LABELS = {
  Fajr: { ar: 'صلاة الفجر', fr: 'Salat Al-Fajr', emoji: '🌅' },
  Dhuhr: { ar: 'صلاة الظهر', fr: 'Salat Ad-Dhuhr', emoji: '☀️' },
  Asr: { ar: 'صلاة العصر', fr: 'Salat Al-Asr', emoji: '🌤️' },
  Maghrib: { ar: 'صلاة المغرب', fr: 'Salat Al-Maghrib', emoji: '🌇' },
  Isha: { ar: 'صلاة العشاء', fr: 'Salat Al-Isha', emoji: '🌙' },
};

const PRAYER_MESSAGES_AR = [
  'تذكّر الصلاة في وقتها، واجعلها من أولويات يومك.',
  'أرح قلبك بالصلاة، فإنها صلة العبد بربه.',
  'حيّ على الفلاح — بادر إلى الصلاة بخشوع وطمأنينة.',
];

const PRAYER_MESSAGES_FR = [
  'Pensez à accomplir la prière à l’heure et faites-en votre priorité.',
  'Apaisez votre cœur par la prière, lien privilégié avec Allah.',
  'Hâtez-vous vers la réussite — accomplissez votre prière avec sérénité.',
];

const INVOCATION_BLUEPRINTS = [
  {
    id: 'morning_adhkar',
    titleAr: 'أذكار الصباح',
    titleFr: 'Invocations du matin',
    bodyAr: 'ابدأ صباحك بذكر الله: «أصبحنا وأصبح الملك لله» لتنل السكينة والبركة.',
    bodyFr: 'Commencez votre matinée par le rappel d’Allah pour obtenir sérénité et bénédiction.',
    defaultTime: '06:30',
    defaultFreq: 'daily',
    defaultEnabled: true,
    section: 'adhkar',
    category: 'adhkar',
  },
  {
    id: 'evening_adhkar',
    titleAr: 'أذكار المساء',
    titleFr: 'Invocations du soir',
    bodyAr: 'حصّن مساءك بأذكار المساء: «أمسينا وأمسى الملك لله والحمد لله».',
    bodyFr: 'Protégez votre soirée avec les invocations du soir et le dhikr.',
    defaultTime: '17:30',
    defaultFreq: 'daily',
    defaultEnabled: true,
    section: 'adhkar',
    category: 'adhkar',
  },
  {
    id: 'wakeup_adhkar',
    titleAr: 'أذكار الاستيقاظ',
    titleFr: 'Invocations du réveil',
    bodyAr: 'الحمد لله الذي أحيانا بعد ما أماتنا وإليه النشور.',
    bodyFr: 'Louange à Allah qui nous a redonné vie après le sommeil.',
    defaultTime: '06:00',
    defaultFreq: 'daily',
    defaultEnabled: false,
    section: 'adhkar',
    category: 'adhkar',
  },
  {
    id: 'after_prayer_adhkar',
    titleAr: 'أذكار بعد الصلاة',
    titleFr: 'Invocations après la prière',
    bodyAr: 'لا تنسَ أذكار ما بعد الصلاة: استغفر الله ثلاثاً، وسبّح واحمد وكبّر.',
    bodyFr: 'N’oubliez pas le dhikr après la prière : Astaghfirullah, SubhanAllah, Alhamdulillah, Allahu Akbar.',
    defaultTime: '13:45',
    defaultFreq: 'daily',
    defaultEnabled: false,
    section: 'adhkar',
    category: 'adhkar',
  },
  {
    id: 'sleep_adhkar',
    titleAr: 'أذكار النوم ودعاء ما قبل النوم',
    titleFr: 'Invocations et douaa avant de dormir',
    bodyAr: 'اختم يومك بآية الكرسي والمعوذات ودعاء النوم: «باسمك اللهم أموت وأحيا».',
    bodyFr: 'Terminez la journée avec Ayat Al-Kursi, les sourates protectrices et les douas du sommeil.',
    defaultTime: '22:15',
    defaultFreq: 'daily',
    defaultEnabled: true,
    section: 'adhkar',
    category: 'adhkar',
  },
  {
    id: 'entering_exiting',
    titleAr: 'أذكار الدخول والخروج',
    titleFr: 'Invocations d’entrée et de sortie',
    bodyAr: 'تذكّر دعاء الخروج: «بسم الله توكلت على الله ولا حول ولا قوة إلا بالله».',
    bodyFr: 'Rappel du douaa en sortant : Bismillah, tawakkaltu ‘ala Allah.',
    defaultTime: '08:30',
    defaultFreq: 'weekdays',
    defaultEnabled: false,
    section: 'adhkar',
    category: 'adhkar',
  },
  {
    id: 'istighfar_salawat',
    titleAr: 'الاستغفار والصلاة على النبي ﷺ',
    titleFr: 'Istighfar et prière sur le Prophète ﷺ',
    bodyAr: 'عطّر لسانك بقول: «أستغفر الله العظيم» و«اللهم صلِّ وسلِّم على نبينا محمد ﷺ».',
    bodyFr: 'Multipliez l’Istighfar et les salutations sur notre Prophète Muhammad ﷺ.',
    defaultTime: '15:30',
    defaultFreq: 'daily',
    defaultEnabled: false,
    section: 'tasbih',
    category: 'adhkar',
  },
];

const QURAN_BLUEPRINTS = [
  {
    id: 'daily_reading',
    titleAr: 'تذكير قراءة القرآن اليومي',
    titleFr: 'Rappel quotidien de lecture du Coran',
    bodyAr: 'خصص دقائق مباركة لتلاوة ما تيسّر من كتاب الله بتدبّر وخشوع.',
    bodyFr: 'Accordez quelques minutes bénies à la lecture méditée du Saint Coran.',
    defaultTime: '20:00',
    defaultFreq: 'daily',
    defaultEnabled: true,
    section: 'mushaf',
    category: 'quran',
  },
  {
    id: 'daily_wird',
    titleAr: 'الورد اليومي من القرآن',
    titleFr: 'Votre Wird quotidien du Coran',
    bodyAr: 'وردك اليومي بانتظارك — القليل الدائم خيرٌ من الكثير المنقطع.',
    bodyFr: 'Votre wird quotidien vous attend — la régularité est la clé de la bénédiction.',
    defaultTime: '19:30',
    defaultFreq: 'daily',
    defaultEnabled: false,
    section: 'ibadah',
    category: 'quran',
  },
  {
    id: 'hifz_revision',
    titleAr: 'مراجعة الحفظ اليومية',
    titleFr: 'Révision de mémorisation (Hifz)',
    bodyAr: 'تعاهد ما حفظت من كتاب الله اليوم لتثبيت الآيات في صدرك.',
    bodyFr: 'Révisez aujourd’hui les versets que vous avez mémorisés pour les ancrer.',
    defaultTime: '16:30',
    defaultFreq: 'daily',
    defaultEnabled: false,
    section: 'hifz',
    category: 'quran',
  },
  {
    id: 'khatma_plan',
    titleAr: 'متابعة خطة الختمة',
    titleFr: 'Suivi du plan de Khatma',
    bodyAr: 'تابع التقدّم في خطة ختم القرآن الكريم وحافظ على وتيرة يومية مريحة.',
    bodyFr: 'Poursuivez votre progression dans votre plan de lecture complète du Coran.',
    defaultTime: '20:30',
    defaultFreq: 'daily',
    defaultEnabled: false,
    section: 'khatma',
    category: 'quran',
  },
  {
    id: 'continue_surah',
    titleAr: 'العودة إلى آخر سورة أو صفحة',
    titleFr: 'Reprendre la dernière sourate lue',
    bodyAr: 'توقفت سابقاً عند موضع القراءة — اضغط للمتابعة من حيث وصلت.',
    bodyFr: 'Reprenez votre lecture là où vous vous étiez arrêté.',
    defaultTime: '21:15',
    defaultFreq: 'every2days',
    defaultEnabled: false,
    section: 'mushaf',
    category: 'quran',
  },
  {
    id: 'inactivity_nudge',
    titleAr: 'تذكير لطيف عند الانقطاع',
    titleFr: 'Rappel bienveillant de reprise',
    bodyAr: 'نشتاق لتلاوتك الهادئة — افتح المصحف لآيات قليلة تجدد بها قلبك.',
    bodyFr: 'Quelques versets aujourd’hui suffisent pour raviver la lumière dans votre cœur.',
    defaultTime: '18:30',
    defaultFreq: 'every3days',
    defaultEnabled: false,
    section: 'mushaf',
    category: 'quran',
  },
];

export function getDefaultNotificationPrefs() {
  const prayers = {};
  for (const key of PRAYER_KEYS) {
    prayers[key] = {
      enabled: true,
      offsets: [0],
    };
  }

  const invocations = {};
  for (const item of INVOCATION_BLUEPRINTS) {
    invocations[item.id] = {
      enabled: Boolean(item.defaultEnabled),
      time: item.defaultTime,
      frequency: item.defaultFreq,
    };
  }

  const quran = {};
  for (const item of QURAN_BLUEPRINTS) {
    quran[item.id] = {
      enabled: Boolean(item.defaultEnabled),
      time: item.defaultTime,
      frequency: item.defaultFreq,
    };
  }

  return {
    masterEnabled: true,
    soundEnabled: true,
    soundChoice: 'gentle_chime', // 'gentle_chime' | 'soft_bell' | 'silent'
    vibrationEnabled: true,
    skipIfCompleted: true,
    quietHoursEnabled: true,
    quietStart: '23:00',
    quietEnd: '05:00',
    snoozeDefaultMinutes: 15,
    prayers,
    invocations,
    quran,
  };
}

const CALM_NOTIF_MIGRATION_KEY = 'quran_notif_calm_preset_v1';

export function loadNotificationPrefs() {
  const defaults = getDefaultNotificationPrefs();
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const merged = {
      ...defaults,
      ...parsed,
      prayers: mergeNestedMap(defaults.prayers, parsed.prayers),
      invocations: mergeNestedMap(defaults.invocations, parsed.invocations),
      quran: mergeNestedMap(defaults.quran, parsed.quran),
    };

    // One-time migration from legacy noisy defaults (~23 alerts/day) to calm defaults
    if (!localStorage.getItem(CALM_NOTIF_MIGRATION_KEY)) {
      for (const key of PRAYER_KEYS) {
        merged.prayers[key] = {
          ...(merged.prayers[key] || {}),
          offsets: [0],
        };
      }
      for (const item of INVOCATION_BLUEPRINTS) {
        if (!item.defaultEnabled) {
          merged.invocations[item.id] = {
            ...(merged.invocations[item.id] || {}),
            enabled: false,
          };
        }
      }
      for (const item of QURAN_BLUEPRINTS) {
        if (!item.defaultEnabled) {
          merged.quran[item.id] = {
            ...(merged.quran[item.id] || {}),
            enabled: false,
          };
        }
      }
      localStorage.setItem(CALM_NOTIF_MIGRATION_KEY, '1');
      localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(merged));
    }

    return merged;
  } catch {
    return defaults;
  }
}

function mergeNestedMap(baseMap, overrideMap) {
  const result = {};
  for (const [k, v] of Object.entries(baseMap)) {
    result[k] = {
      ...v,
      ...(overrideMap && typeof overrideMap[k] === 'object' ? overrideMap[k] : {}),
    };
  }
  return result;
}

export function saveNotificationPrefs(prefs) {
  try {
    localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function getInvocationBlueprints() {
  return INVOCATION_BLUEPRINTS;
}

export function getQuranBlueprints() {
  return QURAN_BLUEPRINTS;
}

export function getChannelIdForPrefs(category, prefs) {
  const isSilent = !prefs.soundEnabled || prefs.soundChoice === 'silent';
  const soundTag = isSilent ? 'muted' : prefs.soundChoice === 'soft_bell' ? 'bell' : 'gentle';
  const vibTag = prefs.vibrationEnabled ? 'vib' : 'novib';
  if (category === 'prayers') return `${CHANNEL_PREFIX}prayers_${soundTag}_${vibTag}_v1`;
  if (category === 'adhkar') return `${CHANNEL_PREFIX}adhkar_${soundTag}_${vibTag}_v1`;
  if (category === 'quran') return `${CHANNEL_PREFIX}quran_${soundTag}_${vibTag}_v1`;
  return `${CHANNEL_PREFIX}silent_v1`;
}

export async function ensureNotificationChannelsAndActions(prefs) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: ACTION_TYPE_OPEN_SNOOZE,
          actions: [
            { id: 'open_section', title: 'فتح التطبيق' },
            { id: 'snooze_15', title: `تأجيل ${prefs.snoozeDefaultMinutes || 15} د` },
          ],
        },
      ],
    });
  } catch {
    // non-fatal
  }

  const isSilent = !prefs.soundEnabled || prefs.soundChoice === 'silent';
  const rawSound = isSilent ? undefined : `${prefs.soundChoice}.wav`;
  const vib = Boolean(prefs.vibrationEnabled);

  const channelConfigs = [
    {
      id: getChannelIdForPrefs('prayers', prefs),
      name: 'مواقيت الصلاة',
      description: 'تنبيهات الصلوات الخمس والتذكير قبل وقتها',
      importance: 4,
      visibility: 1,
      vibration: vib,
      ...(rawSound ? { sound: rawSound } : {}),
    },
    {
      id: getChannelIdForPrefs('adhkar', prefs),
      name: 'الأذكار والأدعية اليومية',
      description: 'أذكار الصباح والمساء والنوم والاستغفار',
      importance: 4,
      visibility: 1,
      vibration: vib,
      ...(rawSound ? { sound: rawSound } : {}),
    },
    {
      id: getChannelIdForPrefs('quran', prefs),
      name: 'القرآن الكريم والورد اليومي',
      description: 'تذكيرات القراءة اليومية والحفظ والختمة',
      importance: 3,
      visibility: 1,
      vibration: vib,
      ...(rawSound ? { sound: rawSound } : {}),
    },
    {
      id: getChannelIdForPrefs('silent', prefs),
      name: 'تنبيهات صامتة هادئة',
      description: 'إشعارات لطيفة بدون صوت',
      importance: 2,
      visibility: 1,
      vibration: false,
    },
  ];

  for (const ch of channelConfigs) {
    try {
      await LocalNotifications.createChannel(ch);
    } catch {
      // ignore if platform does not support channel options
    }
  }
}

export async function checkNotificationPermissions() {
  if (!Capacitor.isNativePlatform()) {
    const supported = typeof Notification !== 'undefined';
    const state = supported ? Notification.permission : 'denied';
    return {
      native: false,
      display: state === 'granted' ? 'granted' : state === 'denied' ? 'denied' : 'prompt',
      exactAlarm: 'granted',
    };
  }

  let display = 'prompt';
  let exactAlarm = 'granted';
  try {
    const perm = await LocalNotifications.checkPermissions();
    display = perm?.display || 'prompt';
  } catch {
    display = 'prompt';
  }
  try {
    const exact = await LocalNotifications.checkExactNotificationSetting();
    exactAlarm = exact?.exact_alarm || 'granted';
  } catch {
    exactAlarm = 'granted';
  }
  return { native: true, display, exactAlarm };
}

export async function requestNotificationPermissions() {
  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined' && Notification.requestPermission) {
      const res = await Notification.requestPermission();
      return {
        native: false,
        display: res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt',
        exactAlarm: 'granted',
      };
    }
    return { native: false, display: 'denied', exactAlarm: 'granted' };
  }

  let display = 'prompt';
  let exactAlarm = 'granted';
  try {
    const perm = await LocalNotifications.requestPermissions();
    display = perm?.display || 'prompt';
  } catch {
    display = 'prompt';
  }
  try {
    const exact = await LocalNotifications.checkExactNotificationSetting();
    exactAlarm = exact?.exact_alarm || 'granted';
  } catch {
    exactAlarm = 'granted';
  }
  return { native: true, display, exactAlarm };
}

export async function requestExactAlarmPermission() {
  if (!Capacitor.isNativePlatform()) return { exactAlarm: 'granted' };
  try {
    const res = await LocalNotifications.changeExactNotificationSetting();
    return { exactAlarm: res?.exact_alarm || 'prompt' };
  } catch {
    return { exactAlarm: 'prompt' };
  }
}

export function playPreviewSoundAndVibration(prefs) {
  if (prefs.vibrationEnabled) {
    try {
      if (window.QuranAndroidSystem && typeof window.QuranAndroidSystem.triggerLightVibration === 'function') {
        window.QuranAndroidSystem.triggerLightVibration();
      } else if (navigator.vibrate) {
        navigator.vibrate([45, 70, 45]);
      }
    } catch {
      // ignore vibration errors
    }
  }

  if (prefs.soundEnabled && prefs.soundChoice !== 'silent') {
    try {
      const file = prefs.soundChoice === 'soft_bell' ? './sounds/soft_bell.wav' : './sounds/gentle_chime.wav';
      const audio = new Audio(file);
      audio.volume = 0.7;
      audio.play().catch(() => {});
    } catch {
      // ignore audio errors
    }
  }
}

export async function sendTestNotification({ prefs, language = 'ar' }) {
  const isFr = language === 'fr';
  const title = isFr ? 'Rappel spirituel — Quran Karim 🕌' : 'تذكير روحاني لطيف — القرآن الكريم 🕌';
  const body = isFr
    ? 'Exemple de notification islamique calme avec le son et la vibration sélectionnés.'
    : 'هذه معاينة لشكل الإشعار الهادئ بالمصحف الشريف مع الصوت والاهتزاز المختارين.';

  playPreviewSoundAndVibration(prefs);

  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
    return { ok: true, mode: 'web' };
  }

  await ensureNotificationChannelsAndActions(prefs);
  const channelId = getChannelIdForPrefs('prayers', prefs);
  const at = new Date(Date.now() + 2500);
  const sound = !prefs.soundEnabled || prefs.soundChoice === 'silent' ? undefined : `${prefs.soundChoice}.wav`;

  await LocalNotifications.schedule({
    notifications: [
      {
        id: 990001,
        title,
        body,
        largeBody: body,
        summaryText: isFr ? 'Aperçu' : 'معاينة الإشعار',
        channelId,
        iconColor: '#047857',
        actionTypeId: ACTION_TYPE_OPEN_SNOOZE,
        foreground: true,
        isExactNotification: true,
        ...(sound ? { sound } : {}),
        extra: { section: 'notifications', isTest: true },
        schedule: { at, allowWhileIdle: true },
      },
    ],
  });

  return { ok: true, mode: 'native', at };
}

export async function scheduleSnoozeNotification({ title, body, section = 'home', minutes = 15, prefs }) {
  const activePrefs = prefs || loadNotificationPrefs();
  const at = new Date(Date.now() + Math.max(1, minutes) * 60000);
  const snoozeTitle = title || 'تذكير مؤجّل — القرآن الكريم';
  const snoozeBody = body || 'حان وقت التذكير الذي قمت بتأجيله قبل قليل.';

  if (!Capacitor.isNativePlatform()) {
    return { ok: true, at };
  }

  await ensureNotificationChannelsAndActions(activePrefs);
  const channelId = getChannelIdForPrefs('quran', activePrefs);
  const sound = !activePrefs.soundEnabled || activePrefs.soundChoice === 'silent' ? undefined : `${activePrefs.soundChoice}.wav`;
  const snoozeId = 980000 + Math.floor((Date.now() / 1000) % 10000);

  await LocalNotifications.schedule({
    notifications: [
      {
        id: snoozeId,
        title: snoozeTitle,
        body: snoozeBody,
        largeBody: snoozeBody,
        summaryText: 'تأجيل ذكي',
        channelId,
        smallIcon: 'ic_stat_quran',
        iconColor: '#047857',
        actionTypeId: ACTION_TYPE_OPEN_SNOOZE,
        foreground: true,
        isExactNotification: true,
        ...(sound ? { sound } : {}),
        extra: { section, snoozed: true },
        schedule: { at, allowWhileIdle: true },
      },
    ],
  });

  return { ok: true, at, id: snoozeId };
}

function parseTimeHHMM(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const clean = timeStr.trim().split(' ')[0];
  const parts = clean.split(':');
  if (parts.length < 2) return null;
  const h = Number.parseInt(parts[0], 10);
  const m = Number.parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return { hour: Math.max(0, Math.min(23, h)), minute: Math.max(0, Math.min(59, m)) };
}

function isInsideQuietHours(date, prefs) {
  if (!prefs.quietHoursEnabled) return false;
  const start = parseTimeHHMM(prefs.quietStart || '23:00');
  const end = parseTimeHHMM(prefs.quietEnd || '05:00');
  if (!start || !end) return false;

  const currentMins = date.getHours() * 60 + date.getMinutes();
  const startMins = start.hour * 60 + start.minute;
  const endMins = end.hour * 60 + end.minute;

  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  return currentMins >= startMins || currentMins < endMins;
}

function matchesFrequency(dayOffset, date, frequency) {
  if (frequency === 'weekdays') {
    const dow = date.getDay();
    return dow !== 5 && dow !== 6;
  }
  if (frequency === 'every2days') {
    return dayOffset % 2 === 0;
  }
  if (frequency === 'every3days') {
    return dayOffset % 3 === 0;
  }
  return true;
}

function hashStableId(key) {
  let hash = 5381;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 33) ^ key.charCodeAt(i);
  }
  const normalized = Math.abs(hash) % (APP_NOTIFICATION_MAX_ID - APP_NOTIFICATION_MIN_ID);
  return APP_NOTIFICATION_MIN_ID + normalized;
}

function isTodayGoalAlreadyDone(id, todayLog, activityStats, todayStr) {
  if (!todayLog) return false;
  if (id === 'morning_adhkar' && todayLog.morningAdhkar) return true;
  if (id === 'evening_adhkar' && todayLog.eveningAdhkar) return true;
  if ((id === 'daily_reading' || id === 'daily_wird') && todayLog.quranDaily) return true;
  if (id === 'istighfar_salawat' && todayLog.tasbihGoal) return true;
  if (id === 'inactivity_nudge' && activityStats?.lastActiveDate === todayStr && (activityStats?.versesReadToday || 0) > 0) {
    return true;
  }
  return false;
}

export function buildUpcomingSchedulePlan({
  prefs,
  prayerTimes,
  city = '',
  language = 'ar',
  ibadahLog = {},
  activityStats = {},
  khatmaPlan = null,
  lastRead = null,
}) {
  if (!prefs || !prefs.masterEnabled) return [];

  const now = new Date();
  const isFr = language === 'fr';
  const todayStr = now.toISOString().slice(0, 10);
  const todayLog = ibadahLog[todayStr] || {};
  const candidates = [];

  const sound = !prefs.soundEnabled || prefs.soundChoice === 'silent' ? undefined : `${prefs.soundChoice}.wav`;

  let adhanPrefs = null;
  try {
    adhanPrefs = JSON.parse(localStorage.getItem('quran_adhan_prefs_v1') || 'null');
  } catch {
    adhanPrefs = null;
  }
  const nativeAdhanActive = Capacitor.isNativePlatform() && adhanPrefs?.enabled !== false;

  for (let dayOffset = 0; dayOffset < MAX_SCHEDULE_AHEAD_DAYS; dayOffset += 1) {
    const dayBase = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 0, 0, 0, 0);

    // 1. Five Daily Prayers (if Adhan is already enabled on Android for that prayer at offset 0, avoid duplicate popup)
    if (prayerTimes) {
      for (let pIdx = 0; pIdx < PRAYER_KEYS.length; pIdx += 1) {
        const key = PRAYER_KEYS[pIdx];
        const prayerCfg = prefs.prayers?.[key];
        const parsedTime = parseTimeHHMM(prayerTimes[key]);
        if (!prayerCfg?.enabled || !parsedTime) continue;

        const offsets = Array.isArray(prayerCfg.offsets) && prayerCfg.offsets.length > 0 ? prayerCfg.offsets : [0];
        const labelObj = PRAYER_LABELS[key];

        for (const offsetMin of offsets) {
          if (nativeAdhanActive && offsetMin === 0 && adhanPrefs?.prayers?.[key] !== false) {
            continue;
          }
          const triggerAt = new Date(
            dayBase.getFullYear(),
            dayBase.getMonth(),
            dayBase.getDate(),
            parsedTime.hour,
            parsedTime.minute - offsetMin,
            0,
            0
          );

          if (triggerAt.getTime() <= now.getTime() + 15000) continue;

          const citySuffix = city ? (isFr ? ` (${city})` : ` — ${city}`) : '';
          const msgPool = isFr ? PRAYER_MESSAGES_FR : PRAYER_MESSAGES_AR;
          const variantBody = msgPool[(dayOffset + pIdx + offsetMin) % msgPool.length];

          const title =
            offsetMin === 0
              ? isFr
                ? `${labelObj.fr} maintenant ${labelObj.emoji}`
                : `حان الآن موعد ${labelObj.ar} ${labelObj.emoji}`
              : isFr
              ? `Dans ${offsetMin} min : ${labelObj.fr} ${labelObj.emoji}`
              : `تبقى ${offsetMin} دقائق على ${labelObj.ar} ${labelObj.emoji}`;

          const body =
            offsetMin === 0
              ? `${variantBody}${citySuffix}`
              : isFr
              ? `Préparez-vous avec sérénité et ablutions.${citySuffix}`
              : `تهيّأ للصلاة بالوضوء والسكينة.${citySuffix}`;

          candidates.push({
            id: hashStableId(`prayer_${key}_${offsetMin}_${dayOffset}`),
            category: 'prayers',
            priority: 1,
            title,
            body,
            largeBody: body,
            summaryText: isFr ? 'Heures de prière' : 'مواقيت الصلاة',
            channelId: getChannelIdForPrefs('prayers', prefs),
            sound,
            section: 'prayers',
            at: triggerAt,
          });
        }
      }
    }

    // 2. Daily Invocations
    for (let iIdx = 0; iIdx < INVOCATION_BLUEPRINTS.length; iIdx += 1) {
      const bp = INVOCATION_BLUEPRINTS[iIdx];
      const cfg = prefs.invocations?.[bp.id];
      if (!cfg?.enabled) continue;
      const parsedTime = parseTimeHHMM(cfg.time || bp.defaultTime);
      if (!parsedTime) continue;

      if (dayOffset === 0 && prefs.skipIfCompleted && isTodayGoalAlreadyDone(bp.id, todayLog, activityStats, todayStr)) {
        continue;
      }

      const triggerAt = new Date(
        dayBase.getFullYear(),
        dayBase.getMonth(),
        dayBase.getDate(),
        parsedTime.hour,
        parsedTime.minute,
        0,
        0
      );

      if (triggerAt.getTime() <= now.getTime() + 15000) continue;
      if (!matchesFrequency(dayOffset, triggerAt, cfg.frequency || bp.defaultFreq)) continue;
      if (isInsideQuietHours(triggerAt, prefs)) continue;

      const title = isFr ? bp.titleFr : bp.titleAr;
      const body = isFr ? bp.bodyFr : bp.bodyAr;

      candidates.push({
        id: hashStableId(`inv_${bp.id}_${dayOffset}`),
        category: 'adhkar',
        priority: 2,
        title,
        body,
        largeBody: body,
        summaryText: isFr ? 'Invocations' : 'الأذكار والأدعية',
        channelId: getChannelIdForPrefs('adhkar', prefs),
        sound,
        section: bp.section,
        at: triggerAt,
      });
    }

    // 3. Quran & Wird & Hifz & Khatma reminders
    for (let qIdx = 0; qIdx < QURAN_BLUEPRINTS.length; qIdx += 1) {
      const bp = QURAN_BLUEPRINTS[qIdx];
      const cfg = prefs.quran?.[bp.id];
      if (!cfg?.enabled) continue;
      const parsedTime = parseTimeHHMM(cfg.time || bp.defaultTime);
      if (!parsedTime) continue;

      if (dayOffset === 0 && prefs.skipIfCompleted && isTodayGoalAlreadyDone(bp.id, todayLog, activityStats, todayStr)) {
        continue;
      }

      const triggerAt = new Date(
        dayBase.getFullYear(),
        dayBase.getMonth(),
        dayBase.getDate(),
        parsedTime.hour,
        parsedTime.minute,
        0,
        0
      );

      if (triggerAt.getTime() <= now.getTime() + 15000) continue;
      if (!matchesFrequency(dayOffset, triggerAt, cfg.frequency || bp.defaultFreq)) continue;
      if (isInsideQuietHours(triggerAt, prefs)) continue;

      let title = isFr ? bp.titleFr : bp.titleAr;
      let body = isFr ? bp.bodyFr : bp.bodyAr;

      if (bp.id === 'continue_surah' && lastRead?.surahName) {
        body = isFr
          ? `Reprenez votre lecture à ${lastRead.surahName} (verset ${lastRead.ayahNumber || 1}).`
          : `توقفت عند ${lastRead.surahName} (الآية ${lastRead.ayahNumber || 1}) — اضغط للمتابعة.`;
      } else if (bp.id === 'khatma_plan' && khatmaPlan?.dailyPages) {
        body = isFr
          ? `Objectif du jour : ${khatmaPlan.dailyPages} pages pour avancer dans votre Khatma.`
          : `ورد خطة الختمة اليومي: ${khatmaPlan.dailyPages} صفحة لإتمام الختمة بانتظام.`;
      }

      candidates.push({
        id: hashStableId(`quran_${bp.id}_${dayOffset}`),
        category: 'quran',
        priority: 3,
        title,
        body,
        largeBody: body,
        summaryText: isFr ? 'Saint Coran' : 'القرآن الكريم',
        channelId: getChannelIdForPrefs('quran', prefs),
        sound,
        section: bp.section,
        at: triggerAt,
      });
    }
  }

  // Sort chronologically, deduplicate IDs, and space non-prayer notifications so they never overwhelm the user
  candidates.sort((a, b) => a.at.getTime() - b.at.getTime());

  const seenIds = new Set();
  const accepted = [];
  let lastNonPrayerTs = 0;

  for (const item of candidates) {
    let uniqueId = item.id;
    while (seenIds.has(uniqueId)) {
      uniqueId += 1;
    }
    seenIds.add(uniqueId);
    item.id = uniqueId;

    if (item.category !== 'prayers') {
      // Shift slightly forward if within MIN_SPACING_MINUTES of previous non-prayer alert
      if (lastNonPrayerTs > 0 && item.at.getTime() - lastNonPrayerTs < MIN_SPACING_MINUTES * 60000) {
        const shiftedAt = new Date(lastNonPrayerTs + MIN_SPACING_MINUTES * 60000);
        if (isInsideQuietHours(shiftedAt, prefs)) {
          continue;
        }
        item.at = shiftedAt;
      }
      lastNonPrayerTs = item.at.getTime();
    }

    accepted.push(item);
    if (accepted.length >= 60) break; // Android AlarmManager stays reliable and well under OS alarm caps
  }

  return accepted;
}

export async function syncAllLocalNotifications(context) {
  const prefs = context?.prefs || loadNotificationPrefs();
  const plan = buildUpcomingSchedulePlan({ ...context, prefs });

  try {
    localStorage.setItem(
      NOTIF_SCHEDULE_CACHE_KEY,
      JSON.stringify(
        plan.map((p) => ({
          id: p.id,
          category: p.category,
          title: p.title,
          body: p.body,
          section: p.section,
          at: p.at.toISOString(),
        }))
      )
    );
  } catch {
    // ignore storage errors
  }

  if (!Capacitor.isNativePlatform()) {
    return { scheduledCount: plan.length, items: plan, native: false };
  }

  try {
    const pending = await LocalNotifications.getPending();
    if (pending?.notifications?.length > 0) {
      const toCancel = pending.notifications
        .filter((n) => n.id >= APP_NOTIFICATION_MIN_ID && n.id <= APP_NOTIFICATION_MAX_ID)
        .map((n) => ({ id: n.id }));
      if (toCancel.length > 0) {
        await LocalNotifications.cancel({ notifications: toCancel });
      }
    }
    if (!localStorage.getItem('quran_notif_tray_cleaned_v41')) {
      const delivered = await LocalNotifications.getDeliveredNotifications();
      const staleDelivered = (delivered?.notifications || []).filter(
        (n) => n.id >= APP_NOTIFICATION_MIN_ID && n.id <= APP_NOTIFICATION_MAX_ID
      );
      if (staleDelivered.length > 0) {
        await LocalNotifications.removeDeliveredNotifications({ notifications: staleDelivered });
      }
      localStorage.setItem('quran_notif_tray_cleaned_v41', '1');
    }
  } catch {
    // ignore cancel errors
  }

  if (!prefs.masterEnabled || plan.length === 0) {
    return { scheduledCount: 0, items: [], native: true };
  }

  const perm = await checkNotificationPermissions();
  if (perm.display === 'denied') {
    return { scheduledCount: 0, items: plan, native: true, permissionDenied: true };
  }

  await ensureNotificationChannelsAndActions(prefs);

  const notificationsPayload = plan.map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    largeBody: item.largeBody,
    summaryText: item.summaryText,
    channelId: item.channelId,
    smallIcon: 'ic_stat_quran',
    iconColor: '#047857',
    actionTypeId: ACTION_TYPE_OPEN_SNOOZE,
    foreground: true,
    isExactNotification: item.category === 'prayers',
    ...(item.sound ? { sound: item.sound } : {}),
    extra: {
      section: item.section,
      category: item.category,
      title: item.title,
      body: item.body,
    },
    schedule: {
      at: item.at,
      allowWhileIdle: true,
    },
  }));

  await LocalNotifications.schedule({ notifications: notificationsPayload });
  return { scheduledCount: notificationsPayload.length, items: plan, native: true };
}

export function getCachedUpcomingNotifications() {
  try {
    const raw = localStorage.getItem(NOTIF_SCHEDULE_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed
      .map((item) => ({ ...item, atDate: new Date(item.at) }))
      .filter((item) => item.atDate.getTime() > now)
      .sort((a, b) => a.atDate.getTime() - b.atDate.getTime());
  } catch {
    return [];
  }
}

export function isXiaomiOrRedmiDevice() {
  try {
    if (window.QuranAndroidSystem && typeof window.QuranAndroidSystem.isXiaomiDevice === 'function') {
      return Boolean(window.QuranAndroidSystem.isXiaomiDevice());
    }
  } catch {
    // fallback
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return /xiaomi|redmi|poco|miui|hyperos/i.test(ua);
}
