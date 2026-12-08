import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  BookOpen,
  Headphones,
  Heart,
  Bookmark,
  BookText,
  Search,
  BookCheck,
  GraduationCap,
  TrendingUp,
  BarChart3,
  Sparkles,
  Clock,
  Compass,
  CircleDot,
  CheckSquare,
  BookMarked,
  Landmark,
  ScrollText,
  Users,
  Star,
  HelpCircle,
  Calendar,
  Moon,
  Award,
  Settings,
  Bell,
  Bot,
  DownloadCloud,
  Info,
  MessageCircle,
  X,
  User,
  LogOut,
} from 'lucide-react';
import { isNativePlatform } from '../mobile';
import { CURRENT_APK_VERSION_NAME } from '../services/remoteConfigService';

const MotionDiv = motion.div;

const DRAWER_GROUPS = [
  {
    groupTitle: 'الرئيسية',
    items: [
      { id: 'home', label: 'الرئيسية', icon: Home },
      { id: 'ai-assistant', label: 'المساعد الإسلامي الذكي', icon: Bot },
    ],
  },
  {
    groupTitle: 'القرآن الكريم',
    items: [
      { id: 'mushaf', label: 'القرآن الكريم', icon: BookOpen },
      { id: 'tafsir', label: 'تفسير القرآن', icon: BookText },
      { id: 'surahs', label: 'الاستماع للقرآن', icon: Headphones },
      { id: 'downloads', label: 'التنزيلات بدون إنترنت', icon: DownloadCloud },
      { id: 'search', label: 'البحث في القرآن', icon: Search },
      { id: 'favorites', label: 'المفضلة', icon: Heart },
      { id: 'bookmarks', label: 'علامات القراءة', icon: Bookmark },
    ],
  },
  {
    groupTitle: 'برامجي',
    items: [
      { id: 'khatma', label: 'خطة ختم القرآن', icon: BookCheck },
      { id: 'hifz', label: 'خطة حفظ القرآن', icon: GraduationCap },
      { id: 'journey', label: 'رحلتي مع القرآن', icon: TrendingUp },
      { id: 'stats', label: 'الإحصائيات الشخصية', icon: BarChart3 },
    ],
  },
  {
    groupTitle: 'العبادات',
    items: [
      { id: 'prayers', label: 'مواقيت الصلاة', icon: Clock },
      { id: 'qibla', label: 'اتجاه القبلة', icon: Compass },
      { id: 'adhkar', label: 'الأذكار والأدعية', icon: Sparkles },
      { id: 'tasbih', label: 'المسبحة الإلكترونية', icon: CircleDot },
      { id: 'ibadah', label: 'متابعة العبادات', icon: CheckSquare },
    ],
  },
  {
    groupTitle: 'التعلم الإسلامي',
    items: [
      { id: 'tajwid', label: 'تعلم التجويد', icon: BookMarked },
      { id: 'learn-prayer', label: 'تعلم الصلاة', icon: Landmark },
      { id: 'hadiths', label: 'الأحاديث النبوية', icon: ScrollText },
      { id: 'prophets', label: 'قصص الأنبياء', icon: Users },
      { id: 'names99', label: 'أسماء الله الحسنى', icon: Star },
      { id: 'quiz', label: 'الاختبارات الإسلامية', icon: HelpCircle },
    ],
  },
  {
    groupTitle: 'الأدوات',
    items: [
      { id: 'calendar', label: 'التقويم الهجري', icon: Calendar },
      { id: 'ramadan', label: 'وضع رمضان', icon: Moon },
      { id: 'challenges', label: 'التحدي اليومي', icon: Award },
    ],
  },
  {
    groupTitle: 'التطبيق',
    items: [
      { id: 'notifications', label: 'مركز الإشعارات', icon: Bell },
      { id: 'settings', label: 'الإعدادات', icon: Settings },
      { id: 'about', label: 'حول التطبيق', icon: Info },
      { id: 'contact', label: 'تواصل مع المطور', icon: MessageCircle },
    ],
  },
];

export default function Drawer({
  open,
  onClose,
  activeSection,
  onNavigate,
  user,
  onLogin,
  onLogout,
}) {
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  const avatarUrl =
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    user?.identities?.[0]?.identity_data?.avatar_url ||
    user?.identities?.[0]?.identity_data?.picture ||
    '';

  const displayName = user?.user_metadata?.full_name || user?.user_metadata?.name || 'مستخدم القرآن';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'Q';

  return (
    <AnimatePresence>
      {open && (
        <MotionDiv
          className="drawer-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <MotionDiv
            className="drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.24, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-top">
              <div className="drawer-brand-row">
                <div className="drawer-logo-badge">
                  <BookOpen size={22} />
                </div>
                <div className="drawer-brand-text">
                  <h2>تطبيق القرآن الكريم</h2>
                  <span>وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</span>
                </div>
                <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="إغلاق القائمة">
                  <X size={20} />
                </button>
              </div>

              <div className="drawer-profile-card">
                {user ? (
                  <>
                    {avatarUrl && !avatarFailed ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="drawer-user-avatar"
                      />
                    ) : (
                      <div className="drawer-user-placeholder" style={{ background: 'var(--primary)', color: '#fff', fontWeight: 800 }}>
                        {initials}
                      </div>
                    )}
                    <div className="drawer-user-meta">
                      <strong>{displayName}</strong>
                      <small>{user.email}</small>
                    </div>
                    <button type="button" className="drawer-auth-btn" onClick={onLogout} title="تسجيل الخروج">
                      <LogOut size={16} />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="drawer-user-placeholder">
                      <User size={18} />
                    </div>
                    <div className="drawer-user-meta">
                      <strong>وضع الضيف</strong>
                      <small>سجّل الدخول لمزامنة بياناتك</small>
                    </div>
                    <button type="button" className="drawer-auth-btn primary" onClick={onLogin}>
                      دخول
                    </button>
                  </>
                )}
              </div>
            </div>

            <nav className="drawer-nav-list">
              {!isNativePlatform() && (
                <a
                  href="/QuranKarim.apk"
                  download="QuranKarim.apk"
                  className="drawer-apk-install-cta"
                  onClick={onClose}
                >
                  <DownloadCloud size={18} />
                  <span>تحميل تطبيق الأندرويد (APK)</span>
                </a>
              )}
              {DRAWER_GROUPS.map((group) => (
                <div key={group.groupTitle} className="drawer-group">
                  <div className="drawer-group-title">{group.groupTitle}</div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`drawer-nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          onNavigate(item.id);
                          onClose();
                        }}
                      >
                        <span className="drawer-nav-icon">
                          <Icon size={18} />
                        </span>
                        <span className="drawer-nav-label">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="drawer-footer">
              <strong>Hamza Amirni • حمزة اعمرني</strong>
              <div>مطور ومبرمج برمجيات إسلامية • الإصدار {CURRENT_APK_VERSION_NAME}</div>
            </div>
          </MotionDiv>
        </MotionDiv>
      )}
    </AnimatePresence>
  );
}
