import React, { useState, useEffect } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Volume2,
  VolumeX,
  Vibrate,
  Moon,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  BookOpen,
  HeartHandshake,
  ShieldCheck,
  Smartphone,
  Play,
  CalendarClock,
  AlarmClock,
} from 'lucide-react';
import { formatArabicDate, formatArabicTime } from '../utils/dateLocale';
import {
  PRAYER_KEYS,
  PRAYER_OFFSETS,
  PRAYER_LABELS,
  getDefaultNotificationPrefs,
  getInvocationBlueprints,
  getQuranBlueprints,
  checkNotificationPermissions,
  requestNotificationPermissions,
  requestExactAlarmPermission,
  playPreviewSoundAndVibration,
  sendTestNotification,
  scheduleSnoozeNotification,
  getCachedUpcomingNotifications,
  isXiaomiOrRedmiDevice,
} from '../notifications/notificationEngine';

const FREQ_OPTIONS = [
  { id: 'daily', ar: 'يومياً', fr: 'Quotidien' },
  { id: 'weekdays', ar: 'أيام الأسبوع', fr: 'Jours ouvrés' },
  { id: 'every2days', ar: 'كل يومين', fr: 'Tous les 2 j' },
  { id: 'every3days', ar: 'كل 3 أيام', fr: 'Tous les 3 j' },
];

export default function NotificationCenterView({
  prefs,
  onUpdatePrefs,
  prayerTimes,
  city,
  language = 'ar',
  onNavigate,
}) {
  const isFr = language === 'fr';
  const [subTab, setSubTab] = useState('prayers'); // prayers | adhkar | quran | sound | upcoming
  const [permState, setPermState] = useState({ native: false, display: 'prompt', exactAlarm: 'granted' });
  const [statusBanner, setStatusBanner] = useState('');
  const [upcomingList, setUpcomingList] = useState([]);
  const [isXiaomi] = useState(() => isXiaomiOrRedmiDevice());

  const invocations = getInvocationBlueprints();
  const quranItems = getQuranBlueprints();

  useEffect(() => {
    let active = true;
    checkNotificationPermissions().then((res) => {
      if (!active) return;
      setPermState(res);
      setUpcomingList(getCachedUpcomingNotifications());
    });
    const refreshTimer = setTimeout(() => {
      if (active) setUpcomingList(getCachedUpcomingNotifications());
    }, 450);
    return () => {
      active = false;
      clearTimeout(refreshTimer);
    };
  }, [prefs, prayerTimes]);

  const showStatus = (msg) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  const handleToggleMaster = () => {
    onUpdatePrefs({ ...prefs, masterEnabled: !prefs.masterEnabled });
  };

  const handleEnableAll = () => {
    const next = getDefaultNotificationPrefs();
    // Preserve user sound/quiet choices while enabling every reminder category cleanly
    next.soundEnabled = prefs.soundEnabled;
    next.soundChoice = prefs.soundChoice;
    next.vibrationEnabled = prefs.vibrationEnabled;
    next.quietHoursEnabled = prefs.quietHoursEnabled;
    next.quietStart = prefs.quietStart;
    next.quietEnd = prefs.quietEnd;
    onUpdatePrefs(next);
    showStatus(isFr ? 'Toutes les catégories ont été activées.' : 'تم تفعيل جميع فئات الإشعارات بنجاح.');
  };

  const handleDisableAll = () => {
    const nextPrayers = {};
    for (const k of PRAYER_KEYS) {
      nextPrayers[k] = { ...prefs.prayers[k], enabled: false };
    }
    const nextInv = {};
    for (const [k, v] of Object.entries(prefs.invocations || {})) {
      nextInv[k] = { ...v, enabled: false };
    }
    const nextQuran = {};
    for (const [k, v] of Object.entries(prefs.quran || {})) {
      nextQuran[k] = { ...v, enabled: false };
    }
    onUpdatePrefs({
      ...prefs,
      masterEnabled: false,
      prayers: nextPrayers,
      invocations: nextInv,
      quran: nextQuran,
    });
    showStatus(isFr ? 'Toutes les notifications sont en pause.' : 'تم إيقاف جميع الإشعارات مؤقتاً.');
  };

  const handleResetDefaults = () => {
    onUpdatePrefs(getDefaultNotificationPrefs());
    showStatus(isFr ? 'Paramètres par défaut restaurés.' : 'تمت استعادة الإعدادات الافتراضية المريحة.');
  };

  const handleRequestPerms = async () => {
    const res = await requestNotificationPermissions();
    setPermState(res);
    if (res.display === 'granted') {
      showStatus(isFr ? 'Autorisation accordée avec succès.' : 'تم منح إذن الإشعارات بنجاح.');
    } else {
      showStatus(
        isFr
          ? 'Autorisation refusée. Activez-la depuis les paramètres Android.'
          : 'لم يتم منح الإذن بعد — يمكنك تفعيله من إعدادات النظام.'
      );
    }
  };

  const handleRequestExact = async () => {
    const res = await requestExactAlarmPermission();
    setPermState((prev) => ({ ...prev, exactAlarm: res.exactAlarm }));
  };

  const handleTogglePrayer = (key) => {
    const current = prefs.prayers?.[key] || { enabled: true, offsets: [0] };
    onUpdatePrefs({
      ...prefs,
      prayers: {
        ...prefs.prayers,
        [key]: { ...current, enabled: !current.enabled },
      },
    });
  };

  const handleTogglePrayerOffset = (key, offset) => {
    const current = prefs.prayers?.[key] || { enabled: true, offsets: [0] };
    const existing = Array.isArray(current.offsets) ? current.offsets : [0];
    const has = existing.includes(offset);
    let updated = has ? existing.filter((x) => x !== offset) : [...existing, offset];
    if (updated.length === 0) {
      updated = [0];
    }
    updated.sort((a, b) => a - b);
    onUpdatePrefs({
      ...prefs,
      prayers: {
        ...prefs.prayers,
        [key]: { ...current, enabled: true, offsets: updated },
      },
    });
  };

  const handleUpdateItem = (groupKey, itemId, patch) => {
    const group = prefs[groupKey] || {};
    const existing = group[itemId] || {};
    onUpdatePrefs({
      ...prefs,
      [groupKey]: {
        ...group,
        [itemId]: { ...existing, ...patch },
      },
    });
  };

  const handleTestPreview = async () => {
    await sendTestNotification({ prefs, language });
    showStatus(
      isFr
        ? 'Notification de test envoyée (elle apparaîtra dans 2 secondes).'
        : 'تم إرسال إشعار تجريبي — سيظهر خلال ثانيتين مع النغمة المختارة.'
    );
  };

  const handleQuickSnooze = async () => {
    const mins = prefs.snoozeDefaultMinutes || 15;
    await scheduleSnoozeNotification({
      title: isFr ? 'Rappel différé — Quran Karim' : 'تذكير مؤجّل — القرآن الكريم',
      body: isFr
        ? `Voici votre rappel reporté de ${mins} minutes.`
        : `حان موعد التذكير الذي أجّلته (${mins} دقيقة).`,
      section: 'quran',
      minutes: mins,
      prefs,
    });
    showStatus(
      isFr
        ? `Rappel programmé dans ${mins} minutes.`
        : `تم ضبط تأجيل ذكي بعد ${mins} دقيقة بنجاح.`
    );
  };

  const openAndroidSystem = (fnName) => {
    try {
      if (window.QuranAndroidSystem && typeof window.QuranAndroidSystem[fnName] === 'function') {
        window.QuranAndroidSystem[fnName]();
      } else {
        showStatus(isFr ? 'Disponible sur l’application Android (APK).' : 'متاح مباشرة داخل تطبيق الأندرويد (APK).');
      }
    } catch {
      showStatus(isFr ? 'Impossible d’ouvrir les paramètres système.' : 'تعذّر فتح شاشة الإعدادات تلقائياً.');
    }
  };

  const activePrayersCount = PRAYER_KEYS.filter((k) => prefs.prayers?.[k]?.enabled).length;
  const activeInvCount = invocations.filter((x) => prefs.invocations?.[x.id]?.enabled).length;
  const activeQuranCount = quranItems.filter((x) => prefs.quran?.[x.id]?.enabled).length;

  return (
    <div className="notif-center-view">
      {/* Hero Banner */}
      <div className="notif-hero-card">
        <div className="notif-hero-top">
          <div className="notif-hero-icon-wrap">
            {prefs.masterEnabled ? <BellRing size={26} /> : <BellOff size={26} />}
          </div>
          <div className="notif-hero-text">
            <h2>{isFr ? 'Centre des notifications intelligentes' : 'نظام الإشعارات الإسلامية الذكية'}</h2>
            <p>
              {isFr
                ? 'Rappels hors ligne précis pour les prières, les adhkar et votre wird coranique'
                : 'تنبيهات مريحة ودقيقة تعمل بدون إنترنت للصلوات والأذكار والورد القرآني'}
            </p>
          </div>
          <button
            type="button"
            className={`notif-master-switch ${prefs.masterEnabled ? 'active' : ''}`}
            onClick={handleToggleMaster}
            aria-label={prefs.masterEnabled ? 'إيقاف الإشعارات' : 'تفعيل الإشعارات'}
          >
            <span className="notif-switch-knob" />
          </button>
        </div>

        <div className="notif-stats-strip">
          <div className="notif-stat-pill">
            <strong>{activePrayersCount}/5</strong>
            <span>{isFr ? 'Prières' : 'الصلوات'}</span>
          </div>
          <div className="notif-stat-pill">
            <strong>{activeInvCount}/{invocations.length}</strong>
            <span>{isFr ? 'Adhkar' : 'الأذكار'}</span>
          </div>
          <div className="notif-stat-pill">
            <strong>{activeQuranCount}/{quranItems.length}</strong>
            <span>{isFr ? 'Coran' : 'القرآن'}</span>
          </div>
          <div className="notif-stat-pill">
            <strong>{upcomingList.length}</strong>
            <span>{isFr ? 'Programmées' : 'مجدول'}</span>
          </div>
        </div>

        <div className="notif-quick-actions">
          <button type="button" className="notif-action-btn primary" onClick={handleTestPreview}>
            <Play size={15} />
            <span>{isFr ? 'Tester notification' : 'معاينة إشعار'}</span>
          </button>
          <button
            type="button"
            className="notif-action-btn"
            onClick={() => {
              playPreviewSoundAndVibration(prefs);
              showStatus(isFr ? 'Son et vibration testés.' : 'تم اختبار الصوت والاهتزاز اللطيف.');
            }}
          >
            <Volume2 size={15} />
            <span>{isFr ? 'Tester le son' : 'اختبار الصوت'}</span>
          </button>
          <button type="button" className="notif-action-btn" onClick={handleEnableAll}>
            <CheckCircle2 size={15} />
            <span>{isFr ? 'Tout activer' : 'تفعيل الكل'}</span>
          </button>
          <button type="button" className="notif-action-btn" onClick={handleDisableAll}>
            <BellOff size={15} />
            <span>{isFr ? 'Tout suspendre' : 'إيقاف الكل'}</span>
          </button>
          <button type="button" className="notif-action-btn" onClick={handleResetDefaults}>
            <RotateCcw size={15} />
            <span>{isFr ? 'Défaut' : 'الافتراضي'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="notif-status-toast">
          <Sparkles size={16} />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Permissions Banner if needed */}
      {(permState.display !== 'granted' || permState.exactAlarm !== 'granted') && (
        <div className="notif-perm-card">
          <div className="notif-perm-header">
            <AlertTriangle size={20} className="notif-warn-icon" />
            <div>
              <h4>
                {isFr
                  ? 'Autorisations Android requises pour la ponctualité'
                  : 'أذونات النظام لضمان وصول التذكير في وقته الدقيق'}
              </h4>
              <p>
                {permState.display === 'denied'
                  ? isFr
                    ? 'Les notifications ont été refusées. Activez-les manuellement dans les paramètres Android.'
                    : 'تم رفض إذن الإشعارات سابقاً؛ يمكنك فتح إعدادات التطبيق وتفعيل الإشعارات في أي وقت.'
                  : isFr
                  ? 'Autorisez les notifications et alarmes exactes pour que les heures de prière ne soient jamais retardées.'
                  : 'اسمح بإشعارات التطبيق والتنبيه الدقيق حتى تصلك مواقيت الصلاة في لحظتها حتى عند إغلاق الشاشة.'}
              </p>
            </div>
          </div>
          <div className="notif-perm-actions">
            {permState.display !== 'granted' && (
              <button type="button" className="notif-action-btn primary" onClick={handleRequestPerms}>
                <Bell size={15} />
                <span>{isFr ? 'Autoriser les notifications' : 'منح إذن الإشعارات'}</span>
              </button>
            )}
            {permState.exactAlarm !== 'granted' && (
              <button type="button" className="notif-action-btn" onClick={handleRequestExact}>
                <AlarmClock size={15} />
                <span>{isFr ? 'Activer alarmes exactes' : 'تفعيل التوقيت الدقيق'}</span>
              </button>
            )}
            <button
              type="button"
              className="notif-action-btn"
              onClick={() => openAndroidSystem('openNotificationSettings')}
            >
              <Smartphone size={15} />
              <span>{isFr ? 'Paramètres Android' : 'إعدادات الأندرويد'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="notif-subtabs-wrap">
        {[
          { id: 'prayers', ar: 'الصلوات', fr: 'Prières', icon: Clock },
          { id: 'adhkar', ar: 'الأذكار', fr: 'Adhkar', icon: HeartHandshake },
          { id: 'quran', ar: 'القرآن', fr: 'Coran', icon: BookOpen },
          { id: 'sound', ar: 'الصوت والذكاء', fr: 'Son & Règles', icon: Volume2 },
          { id: 'upcoming', ar: 'القادمة', fr: 'À venir', icon: CalendarClock },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`notif-subtab-btn ${subTab === tab.id ? 'active' : ''}`}
              onClick={() => setSubTab(tab.id)}
            >
              <Icon size={15} />
              <span>{isFr ? tab.fr : tab.ar}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: FIVE DAILY PRAYERS */}
      {subTab === 'prayers' && (
        <div className="notif-section-list">
          <div className="notif-section-hint">
            <span>
              {city
                ? isFr
                  ? `Calcul selon la ville : ${city}`
                  : `محسوبة محلياً لمدينة: ${city} — يمكنك اختيار تذكير واحد أو أكثر لكل صلاة`
                : isFr
                ? 'Choisissez un ou plusieurs rappels par prière (à l’heure, 5, 10 ou 15 min avant)'
                : 'اختر تذكيراً واحداً أو أكثر لكل صلاة بشكل مستقل (عند الأذان أو قبله بـ 5/10/15 دقيقة)'}
            </span>
          </div>

          {PRAYER_KEYS.map((key) => {
            const labelObj = PRAYER_LABELS[key];
            const cfg = prefs.prayers?.[key] || { enabled: true, offsets: [0] };
            const currentOffsets = Array.isArray(cfg.offsets) ? cfg.offsets : [0];
            const timeVal = prayerTimes?.[key] || '--:--';

            return (
              <div key={key} className={`notif-item-card ${cfg.enabled ? 'enabled' : 'disabled'}`}>
                <div className="notif-item-head">
                  <div className="notif-item-title-block">
                    <span className="notif-prayer-emoji">{labelObj.emoji}</span>
                    <div>
                      <h4>{isFr ? labelObj.fr : labelObj.ar}</h4>
                      <span className="notif-prayer-clock">{timeVal}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`notif-toggle-pill ${cfg.enabled ? 'on' : ''}`}
                    onClick={() => handleTogglePrayer(key)}
                    aria-label={labelObj.ar}
                  >
                    <span className="notif-switch-knob" />
                  </button>
                </div>

                {cfg.enabled && (
                  <div className="notif-offsets-row">
                    {PRAYER_OFFSETS.map((off) => {
                      const active = currentOffsets.includes(off);
                      return (
                        <button
                          key={off}
                          type="button"
                          className={`notif-chip-btn ${active ? 'active' : ''}`}
                          onClick={() => handleTogglePrayerOffset(key, off)}
                        >
                          {off === 0
                            ? isFr
                              ? 'À l’heure'
                              : 'عند دخول الوقت'
                            : isFr
                            ? `-${off} min`
                            : `قبل ${off} د`}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: DAILY INVOCATIONS */}
      {subTab === 'adhkar' && (
        <div className="notif-section-list">
          {invocations.map((bp) => {
            const cfg = prefs.invocations?.[bp.id] || {
              enabled: true,
              time: bp.defaultTime,
              frequency: bp.defaultFreq,
            };
            return (
              <div key={bp.id} className={`notif-item-card ${cfg.enabled ? 'enabled' : 'disabled'}`}>
                <div className="notif-item-head">
                  <div className="notif-item-title-block">
                    <div>
                      <h4>{isFr ? bp.titleFr : bp.titleAr}</h4>
                      <p className="notif-item-sub">{isFr ? bp.bodyFr : bp.bodyAr}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`notif-toggle-pill ${cfg.enabled ? 'on' : ''}`}
                    onClick={() => handleUpdateItem('invocations', bp.id, { enabled: !cfg.enabled })}
                  >
                    <span className="notif-switch-knob" />
                  </button>
                </div>

                {cfg.enabled && (
                  <div className="notif-schedule-controls">
                    <label className="notif-time-field">
                      <Clock size={14} />
                      <input
                        type="time"
                        value={cfg.time || bp.defaultTime}
                        onChange={(e) => handleUpdateItem('invocations', bp.id, { time: e.target.value })}
                      />
                    </label>
                    <div className="notif-freq-pills">
                      {FREQ_OPTIONS.slice(0, 3).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`notif-mini-pill ${(cfg.frequency || bp.defaultFreq) === f.id ? 'active' : ''}`}
                          onClick={() => handleUpdateItem('invocations', bp.id, { frequency: f.id })}
                        >
                          {isFr ? f.fr : f.ar}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: QURAN & Hifz & Khatma */}
      {subTab === 'quran' && (
        <div className="notif-section-list">
          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div>
                <h4>{isFr ? 'Éviter les rappels redondants' : 'تجنّب التكرار عند إتمام الهدف'}</h4>
                <p className="notif-item-sub">
                  {isFr
                    ? 'Ne pas envoyer le rappel si vous avez déjà lu ou fait vos adhkar aujourd’hui.'
                    : 'إيقاف تذكير الورد أو الأذكار لليوم تلقائياً إذا أنجزته بالفعل.'}
                </p>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${prefs.skipIfCompleted ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ ...prefs, skipIfCompleted: !prefs.skipIfCompleted })}
              >
                <span className="notif-switch-knob" />
              </button>
            </div>
          </div>

          {quranItems.map((bp) => {
            const cfg = prefs.quran?.[bp.id] || {
              enabled: true,
              time: bp.defaultTime,
              frequency: bp.defaultFreq,
            };
            return (
              <div key={bp.id} className={`notif-item-card ${cfg.enabled ? 'enabled' : 'disabled'}`}>
                <div className="notif-item-head">
                  <div className="notif-item-title-block">
                    <div>
                      <h4>{isFr ? bp.titleFr : bp.titleAr}</h4>
                      <p className="notif-item-sub">{isFr ? bp.bodyFr : bp.bodyAr}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`notif-toggle-pill ${cfg.enabled ? 'on' : ''}`}
                    onClick={() => handleUpdateItem('quran', bp.id, { enabled: !cfg.enabled })}
                  >
                    <span className="notif-switch-knob" />
                  </button>
                </div>

                {cfg.enabled && (
                  <div className="notif-schedule-controls">
                    <label className="notif-time-field">
                      <Clock size={14} />
                      <input
                        type="time"
                        value={cfg.time || bp.defaultTime}
                        onChange={(e) => handleUpdateItem('quran', bp.id, { time: e.target.value })}
                      />
                    </label>
                    <div className="notif-freq-pills">
                      {FREQ_OPTIONS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`notif-mini-pill ${(cfg.frequency || bp.defaultFreq) === f.id ? 'active' : ''}`}
                          onClick={() => handleUpdateItem('quran', bp.id, { frequency: f.id })}
                        >
                          {isFr ? f.fr : f.ar}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: SOUND, VIBRATION, QUIET HOURS & XIAOMI RELIABILITY */}
      {subTab === 'sound' && (
        <div className="notif-section-list">
          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                {prefs.soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
                <div>
                  <h4>{isFr ? 'Son doux et respectueux' : 'نغمة التنبيه الهادئة'}</h4>
                  <p className="notif-item-sub">
                    {isFr
                      ? 'Choisissez un carillon apaisant ou le mode silencieux'
                      : 'نغمات لطيفة قصيرة وغير مزعجة تراعي وضع الصامت في الهاتف'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${prefs.soundEnabled ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ ...prefs, soundEnabled: !prefs.soundEnabled })}
              >
                <span className="notif-switch-knob" />
              </button>
            </div>

            {prefs.soundEnabled && (
              <div className="notif-offsets-row">
                {[
                  { id: 'gentle_chime', ar: 'نغمة هادئة لطيفة', fr: 'Carillon doux' },
                  { id: 'soft_bell', ar: 'رنين ناعم قصير', fr: 'Clochette apaisante' },
                  { id: 'silent', ar: 'صامت تماماً', fr: 'Silencieux' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`notif-chip-btn ${prefs.soundChoice === opt.id ? 'active' : ''}`}
                    onClick={() => {
                      const updated = { ...prefs, soundChoice: opt.id };
                      onUpdatePrefs(updated);
                      playPreviewSoundAndVibration(updated);
                    }}
                  >
                    {isFr ? opt.fr : opt.ar}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                <Vibrate size={20} />
                <div>
                  <h4>{isFr ? 'Vibration légère' : 'الاهتزاز الخفيف'}</h4>
                  <p className="notif-item-sub">
                    {isFr
                      ? 'Courte vibration discrète (respecte le mode silencieux).'
                      : 'نبضة اهتزاز خفيفة ومريحة عند التنبيه.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${prefs.vibrationEnabled ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ ...prefs, vibrationEnabled: !prefs.vibrationEnabled })}
              >
                <span className="notif-switch-knob" />
              </button>
            </div>
          </div>

          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                <Moon size={20} />
                <div>
                  <h4>{isFr ? 'Heures de sommeil / silence' : 'ساعات الهدوء والنوم'}</h4>
                  <p className="notif-item-sub">
                    {isFr
                      ? 'Aucun rappel secondaire envoyé pendant ces heures (les prières restent prioritaires).'
                      : 'منع التذكيرات الثانوية ليلاً حتى لا تزعجك أثناء النوم.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={`notif-toggle-pill ${prefs.quietHoursEnabled ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ ...prefs, quietHoursEnabled: !prefs.quietHoursEnabled })}
              >
                <span className="notif-switch-knob" />
              </button>
            </div>

            {prefs.quietHoursEnabled && (
              <div className="notif-schedule-controls">
                <label className="notif-time-field">
                  <span>{isFr ? 'De' : 'من'}</span>
                  <input
                    type="time"
                    value={prefs.quietStart || '23:00'}
                    onChange={(e) => onUpdatePrefs({ ...prefs, quietStart: e.target.value })}
                  />
                </label>
                <label className="notif-time-field">
                  <span>{isFr ? 'À' : 'إلى'}</span>
                  <input
                    type="time"
                    value={prefs.quietEnd || '05:00'}
                    onChange={(e) => onUpdatePrefs({ ...prefs, quietEnd: e.target.value })}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="notif-item-card enabled">
            <div className="notif-item-head">
              <div className="notif-item-title-block">
                <AlarmClock size={20} />
                <div>
                  <h4>{isFr ? 'Durée de report (Snooze)' : 'مدة التأجيل الذكي (Snooze)'}</h4>
                  <p className="notif-item-sub">
                    {isFr
                      ? 'Bouton « Reporter » disponible directement sur la notification.'
                      : 'عند الضغط على «تأجيل» في الإشعار يُعاد إرساله بعد هذه المدة.'}
                  </p>
                </div>
              </div>
            </div>
            <div className="notif-offsets-row">
              {[10, 15, 30].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`notif-chip-btn ${prefs.snoozeDefaultMinutes === m ? 'active' : ''}`}
                  onClick={() => onUpdatePrefs({ ...prefs, snoozeDefaultMinutes: m })}
                >
                  {isFr ? `${m} min` : `${m} دقيقة`}
                </button>
              ))}
              <button type="button" className="notif-chip-btn" onClick={handleQuickSnooze}>
                {isFr ? 'Tester report' : 'تجربة التأجيل الآن'}
              </button>
            </div>
          </div>

          {/* Android & Xiaomi/Redmi Reliability Guide */}
          <div className="notif-xiaomi-card">
            <div className="notif-perm-header">
              <ShieldCheck size={22} className="notif-shield-icon" />
              <div>
                <h4>
                  {isXiaomi
                    ? isFr
                      ? 'Optimisation Xiaomi / Redmi (MIUI / HyperOS)'
                      : 'ضمان عمل الإشعارات على هواتف Xiaomi و Redmi'
                    : isFr
                    ? 'Fiabilité en arrière-plan Android'
                    : 'ضمان وصول الإشعارات في الخلفية دائماً'}
                </h4>
                <p>
                  {isFr
                    ? 'Sur Android et surtout Xiaomi/Redmi, activez le Démarrage automatique et désactivez la restriction de batterie pour que les prières sonnent toujours même écran éteint.'
                    : 'لتفادي توقف التذكيرات عند إغلاق التطبيق أو تفعيل توفير الطاقة (خصوصاً في MIUI / HyperOS)، يُنصح بتفعيل «التشغيل التلقائي» واستثناء التطبيق من قيود البطارية.'}
                </p>
              </div>
            </div>
            <div className="notif-perm-actions">
              <button
                type="button"
                className="notif-action-btn primary"
                onClick={() => openAndroidSystem('openXiaomiAutoStart')}
              >
                <Smartphone size={15} />
                <span>{isFr ? 'Démarrage automatique' : 'تفعيل التشغيل التلقائي'}</span>
              </button>
              <button
                type="button"
                className="notif-action-btn"
                onClick={() => openAndroidSystem('openAppBatterySettings')}
              >
                <ShieldCheck size={15} />
                <span>{isFr ? 'Sans restriction batterie' : 'إعدادات البطارية'}</span>
              </button>
              <button
                type="button"
                className="notif-action-btn"
                onClick={() => openAndroidSystem('openNotificationSettings')}
              >
                <Bell size={15} />
                <span>{isFr ? 'Canaux système' : 'إعدادات الإشعارات'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: UPCOMING SCHEDULED NOTIFICATIONS */}
      {subTab === 'upcoming' && (
        <div className="notif-section-list">
          {upcomingList.length === 0 ? (
            <div className="notif-empty-state">
              <BellOff size={34} />
              <p>
                {isFr
                  ? 'Aucune notification programmée pour le moment.'
                  : 'لا توجد إشعارات مجدولة حالياً — تأكد من تفعيل الإشعارات.'}
              </p>
            </div>
          ) : (
            upcomingList.slice(0, 20).map((item) => {
              const dt = item.atDate || new Date(item.at);
              const dateLabel = isFr
                ? dt.toLocaleDateString('fr-FR', { weekday: 'short', month: 'short', day: 'numeric' })
                : formatArabicDate(dt, { weekday: 'short', month: 'short', day: 'numeric' });
              const timeLabel = isFr
                ? dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                : formatArabicTime(dt);
              return (
                <div key={item.id} className="notif-upcoming-row">
                  <div className="notif-upcoming-badge" data-cat={item.category}>
                    {timeLabel}
                  </div>
                  <div className="notif-upcoming-body">
                    <h5>{item.title}</h5>
                    <p>{item.body}</p>
                    <span>{dateLabel}</span>
                  </div>
                  {onNavigate && item.section && (
                    <button
                      type="button"
                      className="notif-mini-pill"
                      onClick={() => onNavigate(item.section)}
                    >
                      {isFr ? 'Ouvrir' : 'فتح'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
