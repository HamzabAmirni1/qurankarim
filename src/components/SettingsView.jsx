import React from 'react';
import {
  Settings,
  Type,
  Bell,
  Volume2,
  Clock,
  Shield,
  Globe,
  RotateCcw,
  Trash2,
  Download,
} from 'lucide-react';
import { openExternalUrl } from '../mobile';
import { DeveloperBroadcastPanel } from './UpdateAndBroadcastModal';
import { QURAN_FONTS } from '../data/quranFonts';
import { formatArabicDate, formatArabicTime } from '../utils/dateLocale';

const PRAYER_METHODS = [
  { id: 3, name: 'رابطة العالم الإسلامي (المغرب وأغلب الدول)' },
  { id: 4, name: 'أم القرى - مكة المكرمة' },
  { id: 5, name: 'الهيئة المصرية العامة للمساحة' },
  { id: 2, name: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)' },
  { id: 1, name: 'جامعة العلوم الإسلامية بكراتشي' },
];

export default function SettingsView({
  themeMode,
  setThemeMode,
  readingFontSize,
  setReadingFontSize,
  readingFontFamily,
  setReadingFontFamily,
  language,
  setLanguage,
  prayerMethod,
  setPrayerMethod,
  notificationsEnabled,
  setNotificationsEnabled,
  onOpenNotificationCenter,
  playbackPreference,
  onChangePreference,
  onReplayOnboarding,
  onClearCache,
  onExportBackup,
  cloudSyncStatus,
  onSyncCloudNow,
  user,
  notify,
}) {
  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Settings size={24} color="var(--primary)" />
          <h2>الإعدادات</h2>
        </div>
        <p>خصص المظهر، الخط العربي، اللغة، الصوت، والتنبيهات</p>
      </div>

      <div className="settings-list">
        <div className="card settings-group">
          <h3>المظهر واللغة</h3>
          <div className="setting-col">
            <div className="setting-label">
              <div>
                <strong>المظهر</strong>
                <small>نهاري / ليلي / تلقائي حسب الهاتف</small>
              </div>
            </div>
            <div className="pill-choice-row">
              {[
                { id: 'light', label: 'نهاري ☀️' },
                { id: 'dark', label: 'ليلي 🌙' },
                { id: 'auto', label: 'تلقائي 📱' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`setting-action-pill ${themeMode === opt.id ? 'active' : ''}`}
                  onClick={() => setThemeMode(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <Globe size={18} />
              <div>
                <strong>اللغة / Langue</strong>
                <small>العربية • Français</small>
              </div>
            </div>
            <div className="pill-choice-row compact">
              {[
                { id: 'ar', label: 'العربية' },
                { id: 'fr', label: 'Français' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`setting-action-pill ${language === opt.id ? 'active' : ''}`}
                  onClick={() => setLanguage(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card settings-group">
          <h3>القراءة والخط العربي</h3>
          <div className="setting-col">
            <div className="setting-label">
              <Type size={18} />
              <strong>حجم خط القرآن ({readingFontSize}px)</strong>
            </div>
            <input
              type="range"
              min="20"
              max="52"
              value={readingFontSize}
              onChange={(e) => setReadingFontSize(parseInt(e.target.value, 10))}
            />
            <div
              className="font-preview-box"
              style={{ fontSize: `${readingFontSize}px`, fontFamily: readingFontFamily }}
            >
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </div>
          </div>

          <div className="setting-col">
            <label className="label">نوع الخط العربي</label>
            <div className="font-choice-stack">
              {QURAN_FONTS.map((f) => {
                const isSelected = readingFontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`font-choice-card ${isSelected ? 'active' : ''}`}
                    onClick={() => setReadingFontFamily(f.id)}
                  >
                    <span className="font-choice-name">{f.name}</span>
                    <span className="font-choice-sample" style={{ fontFamily: f.id }}>
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card settings-group">
          <h3>الصوت والمواقيت والتنبيهات</h3>
          <div className="setting-row">
            <div className="setting-label">
              <Volume2 size={18} />
              <div>
                <strong>وضع تشغيل السور</strong>
                <small>أونلاين أو من السور المحملة</small>
              </div>
            </div>
            <div className="pill-choice-row compact">
              {[
                { id: 'online', label: 'أونلاين' },
                { id: 'offline', label: 'بدون إنترنت' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`setting-action-pill ${playbackPreference === opt.id ? 'active' : ''}`}
                  onClick={() => onChangePreference(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

            <div className="setting-row">
              <div className="setting-label">
                <Shield size={18} />
                <div>
                  <strong>المزامنة السحابية (أونلاين + أوفلاين)</strong>
                  <small>
                    {!user
                      ? 'سجّل الدخول بحساب Google لمزامنة تقدمك بين الهاتف والموقع تلقائياً'
                      : cloudSyncStatus?.pending
                      ? 'توجد تعديلات محلية محفوظة — ستُرفع تلقائياً عند توفر الإنترنت ⏳'
                      : cloudSyncStatus?.lastSyncedAt
                      ? `متزامن مع حسابك ✓ (${formatArabicDate(cloudSyncStatus.lastSyncedAt, { month: 'short', day: 'numeric' })} • ${formatArabicTime(cloudSyncStatus.lastSyncedAt)})`
                      : 'الحساب متصل ومفعّل للمزامنة التلقائية ✓'}
                  </small>
                </div>
              </div>
              {user && onSyncCloudNow && (
                <button type="button" className="setting-action-pill active" onClick={onSyncCloudNow}>
                  مزامنة الآن
                </button>
              )}
            </div>

          <div className="setting-row">
            <div className="setting-label">
              <Bell size={18} />
              <div>
                <strong>الإشعارات ونافذة الاستغفار والأذان</strong>
                <small>الصلوات الخمس، نافذة الاستغفار المنبثقة، وصوت الأذان بزر الإيقاف</small>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
              {onOpenNotificationCenter && (
                <button
                  type="button"
                  className="setting-action-pill active"
                  onClick={onOpenNotificationCenter}
                >
                  تخصيص
                </button>
              )}
              <button
                type="button"
                className={`setting-action-pill ${notificationsEnabled ? 'active' : ''}`}
                onClick={() => setNotificationsEnabled(!notificationsEnabled)}
              >
                {notificationsEnabled ? 'مفعّل ✓' : 'معطّل'}
              </button>
            </div>
          </div>

          <div className="setting-col">
            <div className="setting-label">
              <Clock size={18} />
              <strong>طريقة حساب مواقيت الصلاة</strong>
            </div>
            <div className="prayer-method-stack">
              {PRAYER_METHODS.map((m) => {
                const isSelected = Number(prayerMethod) === Number(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`method-choice-row ${isSelected ? 'active' : ''}`}
                    onClick={() => setPrayerMethod(m.id)}
                  >
                    <span>{m.name}</span>
                    <span className="method-radio-dot" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card settings-group">
          <h3>الخصوصية والنسخ الاحتياطي</h3>
          <p className="privacy-note">
            <Shield size={16} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '6px' }} />
            بيانات حفظ القراءة والختمة والحفظ والمفضلة تُحفظ محلياً بأمان على جهازك.
          </p>

          <div className="settings-btn-stack">
            <button type="button" className="setting-secondary-btn" onClick={onExportBackup}>
              <Download size={17} />
              <span>نسخ احتياطي لبياناتي (JSON)</span>
            </button>
            <button type="button" className="setting-secondary-btn" onClick={onReplayOnboarding}>
              <RotateCcw size={17} />
              <span>إعادة عرض جولة الترحيب بالتطبيق</span>
            </button>
            <button
              type="button"
              className="setting-secondary-btn"
              onClick={() => openExternalUrl('https://qurankarimapp.netlify.app/')}
            >
              <Globe size={17} />
              <span>الموقع الرسمي: qurankarimapp.netlify.app</span>
            </button>
            <button type="button" className="setting-danger-btn" onClick={onClearCache}>
              <Trash2 size={17} />
              <span>مسح الذاكرة المؤقتة للنصوص</span>
            </button>
          </div>
        </div>

        <DeveloperBroadcastPanel user={user} notify={notify} />
      </div>
    </div>
  );
}
