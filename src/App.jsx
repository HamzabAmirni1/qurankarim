import React, { useState, useEffect, useRef, useMemo } from 'react';
import axios from 'axios';
import {
  Play, Pause, Download, Search, Loader2,
  Heart, BookOpen, X, Moon, Sun,
  MessageCircle, Instagram, Youtube, Facebook, Send, Globe, Bookmark,
  Sunrise, Sunset, MoonStar, BookCheck, MapPin, SkipForward, SkipBack,
  CheckCircle, Clock, WifiOff, Menu, Bell, LayoutGrid, List, ChevronDown, Bot, DownloadCloud,
  Copy, Share2, RotateCcw, ChevronLeft, ChevronRight, Sparkles, BookText,
  Volume2, Repeat, Maximize2, Image as ImageIcon, Languages, Type, Check
} from 'lucide-react';
import {
  QURAN_FONTS,
  LINE_HEIGHT_STORAGE_KEY,
  CONTRAST_STORAGE_KEY,
  getFontById,
  getRecommendedFontForRiwaya,
  isFontCompatibleWithRiwaya,
} from './data/quranFonts';
import {
  getAllRiwayat,
  getRiwayaById,
  getStoredRiwayaId,
  setStoredRiwayaId,
} from './data/riwayatRegistry';
import {
  getHafsAyahNumbersForRiwaya,
  getSurahForRiwaya,
  matchReciterForRiwaya,
} from './services/riwayatService';
import { restoreOfflineDownloadedFonts } from './services/fontManagerService';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from './supabase';
import confetti from 'canvas-confetti';
import { SURAH_META } from './data/surahMeta';
import { t } from './i18n';
import Onboarding from './components/Onboarding';
import BatchDownloader from './components/BatchDownloader';
import Drawer from './components/Drawer';
import BottomNav from './components/BottomNav';
import HomeView from './components/HomeView';
import QuranSearchView from './components/QuranSearchView';
import HifzPlannerView from './components/HifzPlannerView';
import QiblaView from './components/QiblaView';
import FavoritesView from './components/FavoritesView';
import SettingsView from './components/SettingsView';
import NotificationCenterView from './components/NotificationCenterView';
import SurahPickerModal from './components/SurahPickerModal';
import IslamicAssistantView from './components/IslamicAssistantView';
import DownloadsManagerView from './components/DownloadsManagerView';
import LaunchSplash from './components/LaunchSplash';
import ImeInput from './components/ImeInput';
import TasbihView from './components/TasbihView';
import {
  loadDownloadSettings,
  saveDownloadSettings,
  loadAudioMetadataIndex,
  upsertMetadataEntry,
  verifyAndPruneMetadataIndex,
  canAutoDownloadNow,
  executeManagedDownload,
  removeDownloadedEntry,
  removeReciterEntries,
  clearAllOfflineDownloads,
  makeAudioEntryKey,
} from './services/downloadManager';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { UpdateAndBroadcastOverlay } from './components/UpdateAndBroadcastModal';
import {
  CURRENT_APK_VERSION_NAME,
  checkRemoteUpdatesAndBroadcasts,
  dismissUpdateForSession,
  isUpdateDismissedForSession,
  markBroadcastSeen,
  trackAppUserPresence,
} from './services/remoteConfigService';
import {
  getCloudSyncStatusInfo,
  hasPendingCloudSync,
  installLocalStorageSyncHook,
  pullAndMergeCloudState,
  pushCloudSyncState,
} from './services/cloudSyncService';
import {
  loadAdhanPrefs,
  syncNativeAdhanSchedule,
  syncNativeOverlaySchedule,
} from './services/nativeOverlayService';
import { formatArabicDate, formatHijriDate } from './utils/dateLocale';
import {
  loadNotificationPrefs,
  saveNotificationPrefs,
  syncAllLocalNotifications,
  scheduleSnoozeNotification,
  requestNotificationPermissions,
} from './notifications/notificationEngine';
import IbadahTrackerView from './components/IbadahTrackerView';
import JourneyStatsView from './components/JourneyStatsView';
import AudioPlayerModal from './components/AudioPlayerModal';
import {
  HijriCalendarView,
  RamadanModeView,
  DailyChallengesView,
} from './components/CalendarRamadanView';
import {
  TajwidView,
  LearnPrayerView,
  HadithsView,
  ProphetsStoriesView,
  Names99View,
  IslamicQuizView,
} from './components/IslamicLearningViews';
import {
  isNativePlatform,
  OAUTH_REDIRECT_URL,
  syncStatusBar,
  hideSplashScreen,
  registerMobileListeners,
  getDeviceCoordinates,
  openExternalUrl,
  closeExternalBrowser,
  getPlayableAudioSource,
  getSurahFileName,
  listDownloadedSurahsForReciter,
  updateMediaSession,
  shareTextContent,
  shareCanvasDataUrl,
} from './mobile';
import './App.css';

const MotionDiv = motion.div;

const API_BASE = 'https://mp3quran.net/api/v3';
const PRAYER_API = 'https://api.aladhan.com/v1/timingsByCity';
const TAFSIR_API = 'https://quranenc.com/api/v1/translation/aya/arabic_moyassar';
const ADHKAR_URL = 'https://raw.githubusercontent.com/nawafalqari/azkar-api/56df51279ab6eb86dc2f6202c7de26c8948331c1/azkar.json';
const APP_SITE_URL = 'https://qurankarimapp.netlify.app/';
const DEFAULT_OFFLINE_PRAYERS = {
  Fajr: '05:35',
  Sunrise: '07:05',
  Dhuhr: '13:20',
  Asr: '16:30',
  Maghrib: '18:50',
  Isha: '20:10',
};

const AUTHENTIC_ADHKAR_PRESETS = {
  'أذكار الصباح': [
    { content: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لا إِلَهَ إِلا اللَّهُ وَحْدَهُ لا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', count: 1, ref: 'صحيح مسلم' },
    { content: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ', count: 1, ref: 'الترمذي' },
    { content: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ', count: 3, ref: 'الحاكم (صحيح)' },
  ],
  'أذكار المساء': [
    { content: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لا إِلَهَ إِلا اللَّهُ وَحْدَهُ لا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', count: 1, ref: 'صحيح مسلم' },
    { content: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ', count: 1, ref: 'الترمذي' },
  ],
  'أذكار النوم': [
    { content: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا، بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ', count: 1, ref: 'البخاري ومسلم' },
    { content: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ', count: 3, ref: 'أبو داود والترمذي' },
  ],
  'أذكار الاستيقاظ': [
    { content: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', count: 1, ref: 'صحيح البخاري' },
    { content: 'الْحَمْدُ لِلَّهِ الَّذِي عَافَانِي فِي جَسَدِي، وَرَدَّ عَلَيَّ رُوحِي، وَأَذِنَ لِي بِذِكْرِهِ', count: 1, ref: 'الترمذي' },
  ],
  'أذكار بعد الصلاة': [
    { content: 'أَسْتَغْفِرُ اللَّهَ (ثَلاثًا) اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', count: 1, ref: 'صحيح مسلم' },
    { content: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ (ثَلاثًا وَثَلاثِينَ)، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', count: 33, ref: 'صحيح مسلم' },
  ],
  'أذكار الدخول والخروج': [
    { content: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ (عند الخروج من المنزل)', count: 1, ref: 'أبو داود والترمذي' },
    { content: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ (عند دخول المسجد)', count: 1, ref: 'صحيح مسلم' },
    { content: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ (عند الخروج من المسجد)', count: 1, ref: 'صحيح مسلم' },
  ],
  'أدعية قرآنية': [
    { content: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', count: 1, ref: 'سورة البقرة: 201' },
    { content: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً إِنَّكَ أَنْتَ الْوَهَّابُ', count: 1, ref: 'سورة آل عمران: 8' },
    { content: 'رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ', count: 1, ref: 'سورة إبراهيم: 40' },
  ],
  'أدعية نبوية': [
    { content: 'اللَّهُمَّ أَنْتَ رَبِّي لا إِلَهَ إِلا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لا يَغْفِرُ الذُّنُوبَ إِلا أَنْتَ', count: 1, ref: 'سيد الاستغفار - البخاري' },
    { content: 'اللَّهُمَّ لا سَهْلَ إِلا مَا جَعَلْتَهُ سَهْلاً، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلاً', count: 1, ref: 'صحيح ابن حبان' },
    { content: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى', count: 1, ref: 'صحيح مسلم' },
  ],
};

const SOCIAL_LINKS = [
  { name: 'قناة الواتساب', icon: <MessageCircle size={18} />, url: 'https://whatsapp.com/channel/0029ValXRoHCnA7yKopcrn1p' },
  { name: 'مجموعة الواتساب', icon: <MessageCircle size={18} />, url: 'https://chat.whatsapp.com/DDb3fGPuZPB1flLc1BV9gJ' },
  { name: 'إنستغرام 1', icon: <Instagram size={18} />, url: 'https://instagram.com/hamza_amirni_01' },
  { name: 'إنستغرام 2', icon: <Instagram size={18} />, url: 'https://instagram.com/hamza_amirni_02' },
  { name: 'قناة الإنستغرام', icon: <Instagram size={18} />, url: 'https://www.instagram.com/channel/AbbqrMVbExH_EZLD/' },
  { name: 'فيسبوك', icon: <Facebook size={18} />, url: 'https://www.facebook.com/6kqzuj3y4e' },
  { name: 'صفحة الفيسبوك', icon: <Facebook size={18} />, url: 'https://www.facebook.com/profile.php?id=61564527797752' },
  { name: 'يوتيوب', icon: <Youtube size={18} />, url: 'https://www.youtube.com/@Hamzaamirni01' },
  { name: 'تلغرام', icon: <Send size={18} />, url: 'https://t.me/hamzaamirni' },
  { name: 'موقع التطبيق', icon: <Globe size={18} />, url: APP_SITE_URL },
  { name: 'موقعي الشخصي', icon: <Globe size={18} />, url: 'https://hamzaamirni.netlify.app' }
];

const MOROCCAN_CITIES = [
  'Agadir', 'Al Hoceima', 'Arfoud', 'Assilah', 'Azemour', 'Azilal', 'Azrou', 'Ben Slimane',
  'Bengrire', 'Beni Mellal', 'Berkane', 'Berrechid', 'Bouarfa', 'Boujad', 'Boujdour',
  'Boulemane', 'Bouznika', 'Casablanca', 'Chefchaouen', 'Dakhla', 'El Jadida',
  'El Kelaa des Sraghna', 'Errachidia', 'Essaouira', 'Fes', 'Figuig', 'Guelmim', 'Guercif',
  'Ifrane', 'Kenitra', 'Khemisset', 'Khenifra', 'Khouribga', 'Ksar El Kebir', 'Laayoune',
  'Larache', 'Marrakesh', 'Meknes', 'Midelt', 'Missour', 'Mohammedia', 'Nador', 'Ouarzazate',
  'Oued Zem', 'Oujda', 'Rabat', 'Safi', 'Sefrou', 'Settat', 'Sidi Ifni', 'Sidi Kacem',
  'Sidi Slimane', 'Skhirat', 'Smara', 'Tan-Tan', 'Tangier', 'Taourirt', 'Taroudant', 'Tata',
  'Taza', 'Temara', 'Tetouan', 'Tifelt', 'Tinghir', 'Tiznit', 'Youssoufia', 'Zagora'
].sort();

function enrichSurahs(rawList = []) {
  return rawList.map((s) => {
    const meta = SURAH_META[s.id] || {};
    return {
      ...s,
      englishName: s.englishName || meta.en || `Surah ${s.id}`,
      numberOfAyahs: s.numberOfAyahs || meta.ayahs || null,
      revelationType: s.revelationType || meta.rev || (s.makkia === 1 ? 'Meccan' : 'Medinan'),
    };
  });
}

function resolveEffectiveTheme(mode) {
  if (mode === 'auto') {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode === 'dark' ? 'dark' : 'light';
}

function App() {
  const [reciters, setReciters] = useState([]);
  const [selectedReciter, setSelectedReciter] = useState(null);
  const [surahs, setSurahs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [revelationFilter, setRevelationFilter] = useState('all');
  const [surahSort, setSurahSort] = useState('order');
  const [surahViewMode, setSurahViewMode] = useState('grid');

  // Audio Player States
  const [currentSurah, setCurrentSurah] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [repeatSurah, setRepeatSurah] = useState(false);
  const [continuousPlay, setContinuousPlay] = useState(() => localStorage.getItem('continuousPlay') !== 'false');
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');

  const [downloadSettings, setDownloadSettings] = useState(() => loadDownloadSettings());
  const [downloadedEntries, setDownloadedEntries] = useState(() => loadAudioMetadataIndex());
  const [downloadQueue, setDownloadQueue] = useState([]);

  const [activeSection, setActiveSection] = useState(() => localStorage.getItem('activeSection') || 'home');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('themeMode') || localStorage.getItem('theme') || 'light');
  const effectiveTheme = resolveEffectiveTheme(themeMode);

  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'ar');
  const isNativeApp = isNativePlatform();
  const [showLaunchSplash, setShowLaunchSplash] = useState(true);
  const [initProgress, setInitProgress] = useState(20);
  const [showOnboarding, setShowOnboarding] = useState(
    () => isNativeApp && localStorage.getItem('onboardingCompleted') !== 'true'
  );
  const [notification, setNotification] = useState(null);

  const [playbackPreference, setPlaybackPreference] = useState(
    () => localStorage.getItem('playbackPreference') || (navigator.onLine === false ? 'offline' : 'online')
  );
  const [downloadedSurahIds, setDownloadedSurahIds] = useState([]);
  const [playingOffline, setPlayingOffline] = useState(false);
  const [batchState, setBatchState] = useState({
    active: false,
    paused: false,
    currentSurahName: '',
    completed: 0,
    total: 0,
    failedCount: 0,
    percent: 0,
    filePercent: 0,
  });
  const [updateInfo, setUpdateInfo] = useState(null);
  const [remoteAnnouncement, setRemoteAnnouncement] = useState(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState(() => getCloudSyncStatusInfo());

  const [user, setUser] = useState(null);
  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem('local_favorites') || '[]'));
  const [favoriteAyahs, setFavoriteAyahs] = useState(() => JSON.parse(localStorage.getItem('favorite_ayahs') || '[]'));
  const [bookmarks, setBookmarks] = useState(() => JSON.parse(localStorage.getItem('reading_bookmarks') || '[]'));
  const [pinnedMarks, setPinnedMarks] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('reading_pinned_marks') || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  });
  const [flashAyahNum, setFlashAyahNum] = useState(null);
  const [notes, setNotes] = useState(() => JSON.parse(localStorage.getItem('personal_notes') || '[]'));
  const [lastRead, setLastRead] = useState(
    () => JSON.parse(localStorage.getItem('lastRead') || localStorage.getItem('lastReadBook') || 'null')
  );
  const [lastReadByRiwaya, setLastReadByRiwaya] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('quran_last_read_by_riwaya_v1') || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  // Reading Room States
  const [readingSurah, setReadingSurah] = useState(null);
  const [surahText, setSurahText] = useState(null);
  const [readingLoading, setReadingLoading] = useState(false);
  const [activeAyah, setActiveAyah] = useState(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [surahTranslation, setSurahTranslation] = useState(null);
  const [repeatAyah, setRepeatAyah] = useState(false);
  const [selectedTafsir, setSelectedTafsir] = useState(null);
  const [tafsirModalOpen, setTafsirModalOpen] = useState(false);
  const [tafsirModalError, setTafsirModalError] = useState('');
  const [playingAyahKey, setPlayingAyahKey] = useState('');
  const [locationPromptOpen, setLocationPromptOpen] = useState(false);
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [readingFontSize, setReadingFontSize] = useState(() => parseInt(localStorage.getItem('readingFontSize'), 10) || 28);
  const [readingFontFamily, setReadingFontFamily] = useState(() => {
    const saved = localStorage.getItem('readingFontFamily');
    if (QURAN_FONTS.some((f) => f.id === saved)) return saved;
    return getRecommendedFontForRiwaya(getStoredRiwayaId()).id;
  });
  const [readingLineHeight, setReadingLineHeight] = useState(() => {
    const v = parseFloat(localStorage.getItem(LINE_HEIGHT_STORAGE_KEY));
    return Number.isFinite(v) ? v : 2.15;
  });
  const [readingContrast, setReadingContrast] = useState(() => localStorage.getItem(CONTRAST_STORAGE_KEY) || 'normal');
  const [riwayaId, setRiwayaId] = useState(() => getStoredRiwayaId());
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [readingTheme, setReadingTheme] = useState(() => localStorage.getItem('readingTheme') || 'sepia');

  // Tafsir Tab
  const [tafsirSurahId, setTafsirSurahId] = useState(1);
  const [tafsirSurahPickerOpen, setTafsirSurahPickerOpen] = useState(false);
  const [tafsirAyahId, setTafsirAyahId] = useState(1);
  const [independentTafsir, setIndependentTafsir] = useState(null);

  // Prayers & Notifications
  const [prayerTimes, setPrayerTimes] = useState(
    () => JSON.parse(localStorage.getItem('cached_prayers') || 'null')?.timings || DEFAULT_OFFLINE_PRAYERS
  );
  const [city, setCity] = useState(() => localStorage.getItem('city') || 'Casablanca');
  const [prayerMethod, setPrayerMethod] = useState(() => parseInt(localStorage.getItem('prayerMethod'), 10) || 3);
  const [notifPrefs, setNotifPrefs] = useState(() => loadNotificationPrefs());
  const notificationsEnabled = Boolean(notifPrefs.masterEnabled);
  const setNotificationsEnabled = (val) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, masterEnabled: Boolean(val) };
      saveNotificationPrefs(next);
      return next;
    });
  };
  const handleUpdateNotifPrefs = (nextPrefs) => {
    saveNotificationPrefs(nextPrefs);
    setNotifPrefs(nextPrefs);
  };

  // Adhkar
  const [adhkar, setAdhkar] = useState(AUTHENTIC_ADHKAR_PRESETS);
  const [selectedAdhkarCategory, setSelectedAdhkarCategory] = useState('أذكار الصباح');
  const [adhkarCounts, setAdhkarCounts] = useState({});

  // Khatma Planner & 30-Day Challenge
  const [khatmaPlan, setKhatmaPlan] = useState(() => JSON.parse(localStorage.getItem('khatmaPlan') || 'null'));
  const [completedKhatmaDays, setCompletedKhatmaDays] = useState(() => JSON.parse(localStorage.getItem('completedKhatmaDays') || '[]'));
  const [khatmaInputs, setKhatmaInputs] = useState({ khatmas: 1, days: 30, sessions: 5, reminderTime: '20:00' });
  const [hijriDay, setHijriDay] = useState(() => parseInt(localStorage.getItem('hijri_day'), 10) || 1);
  const [hijriDateStr, setHijriDateStr] = useState(() => formatHijriDate(new Date()));
  const [challengeCompleted, setChallengeCompleted] = useState(false);

  // Real Ibadah & Activity Tracking
  const [ibadahLog, setIbadahLog] = useState(() => JSON.parse(localStorage.getItem('ibadah_log') || '{}'));
  const [activityStats, setActivityStats] = useState(() =>
    JSON.parse(
      localStorage.getItem('activity_stats') ||
        JSON.stringify({ surahsOpened: [], totalPagesRead: 0, readingDays: [], totalTasbih: 0, adhkarToday: 0, pagesToday: 0, lastDay: '' })
    )
  );

  const [nextPrayerInfo, setNextPrayerInfo] = useState({ key: 'Maghrib', name: 'المغرب', time: '', countdown: '--:--:--' });
  const [currentPrayerKey, setCurrentPrayerKey] = useState('Asr');

  const audioRef = useRef(new Audio());
  const ayahAudioRef = useRef(new Audio());
  const ayahAudioQueueRef = useRef([]);
  const ayahAudioMetaRef = useRef(null);
  const readingSurahRef = useRef(readingSurah);
  const surahTextRef = useRef(surahText);
  const riwayaIdRef = useRef(riwayaId);
  const playbackRateRef = useRef(playbackRate);
  const repeatAyahRef = useRef(false);
  const repeatSurahRef = useRef(repeatSurah);
  const continuousPlayRef = useRef(true);
  const nextSurahCallbackRef = useRef(null);
  const prevSurahCallbackRef = useRef(null);
  const batchCancelRef = useRef(false);
  const selectedReciterRef = useRef(selectedReciter);
  const syncDownloadsRef = useRef(null);
  const playAyahAudioRef = useRef(null);
  const userRef = useRef(user);
  const uiStateRef = useRef({ drawerOpen: false, fullPlayerOpen: false, readingSurah: null, tafsirModalOpen: false, locationPromptOpen: false, activeSection: 'home' });

  const currentRiwayaLastRead = useMemo(() => {
    const entry = lastReadByRiwaya?.[riwayaId];
    if (entry && entry.surahId) return entry;
    if (lastRead && (!lastRead.riwayaId || lastRead.riwayaId === riwayaId)) return lastRead;
    return null;
  }, [lastReadByRiwaya, riwayaId, lastRead]);

  useEffect(() => {
    readingSurahRef.current = readingSurah;
    surahTextRef.current = surahText;
    riwayaIdRef.current = riwayaId;
    playbackRateRef.current = playbackRate;
    if (ayahAudioRef.current) {
      ayahAudioRef.current.playbackRate = playbackRate || 1;
    }
  }, [readingSurah, surahText, riwayaId, playbackRate]);

  useEffect(() => {
    repeatAyahRef.current = repeatAyah;
  }, [repeatAyah]);

  useEffect(() => {
    repeatSurahRef.current = repeatSurah;
  }, [repeatSurah]);

  useEffect(() => {
    selectedReciterRef.current = selectedReciter;
  }, [selectedReciter]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    uiStateRef.current = { drawerOpen, fullPlayerOpen, readingSurah, tafsirModalOpen, locationPromptOpen, activeSection };
  }, [drawerOpen, fullPlayerOpen, readingSurah, tafsirModalOpen, locationPromptOpen, activeSection]);

  useEffect(() => {
    localStorage.setItem('activeSection', activeSection);
  }, [activeSection]);

  useEffect(() => {
    document.body.setAttribute('data-theme', effectiveTheme);
    localStorage.setItem('themeMode', themeMode);
    localStorage.setItem('theme', effectiveTheme);
    syncStatusBar(effectiveTheme);
  }, [themeMode, effectiveTheme]);

  useEffect(() => { localStorage.setItem('language', language); }, [language]);
  useEffect(() => { localStorage.setItem('readingFontSize', String(readingFontSize)); }, [readingFontSize]);
  useEffect(() => {
    localStorage.setItem('readingFontFamily', readingFontFamily);
    document.documentElement.style.setProperty('--quran-reading-font', readingFontFamily);
    const fObj = getFontById(readingFontFamily);
    if (fObj?.fontFamilyKey && typeof document !== 'undefined' && document.fonts?.load) {
      document.fonts.load(`24px "${fObj.fontFamilyKey}"`).catch(() => {});
    }
  }, [readingFontFamily]);
  useEffect(() => { localStorage.setItem(LINE_HEIGHT_STORAGE_KEY, String(readingLineHeight)); }, [readingLineHeight]);
  useEffect(() => { localStorage.setItem(CONTRAST_STORAGE_KEY, readingContrast); }, [readingContrast]);
  useEffect(() => { localStorage.setItem('readingTheme', readingTheme); }, [readingTheme]);
  useEffect(() => { localStorage.setItem('prayerMethod', String(prayerMethod)); }, [prayerMethod]);
  useEffect(() => { localStorage.setItem('notificationsEnabled', String(notificationsEnabled)); }, [notificationsEnabled]);

  const notifPrefsRef = useRef(notifPrefs);
  useEffect(() => {
    notifPrefsRef.current = notifPrefs;
  }, [notifPrefs]);

  useEffect(() => {
    if (isNativePlatform() && !localStorage.getItem('notif_perm_asked_v1')) {
      localStorage.setItem('notif_perm_asked_v1', '1');
      requestNotificationPermissions().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      syncAllLocalNotifications({
        prefs: notifPrefs,
        prayerTimes,
        city,
        language,
        ibadahLog,
        activityStats,
        khatmaPlan,
        lastRead,
      }).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [notifPrefs, prayerTimes, city, language, ibadahLog, activityStats, khatmaPlan, lastRead]);

  useEffect(() => {
    if (!isNativePlatform()) return undefined;
    let listenerHandle = null;
    LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const actionId = event?.actionId;
      const extra = event?.notification?.extra || {};
      if (actionId === 'snooze_15') {
        const activePrefs = notifPrefsRef.current;
        const mins = activePrefs?.snoozeDefaultMinutes || 15;
        scheduleSnoozeNotification({
          title: extra.title || event?.notification?.title,
          body: extra.body || event?.notification?.body,
          section: extra.section || 'home',
          minutes: mins,
          prefs: activePrefs,
        }).catch(() => {});
        notify(`تم تأجيل التذكير ${mins} دقيقة`, 'info');
        return;
      }
      if (extra.section) {
        setActiveSection(extra.section);
      }
    })
      .then((handle) => {
        listenerHandle = handle;
      })
      .catch(() => {});

    return () => {
      if (listenerHandle && typeof listenerHandle.remove === 'function') {
        listenerHandle.remove();
      }
    };
  }, []);

  const notify = (msg, type = 'info') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  const recordReadingActivity = (surahId, pagesEstimate = 1) => {
    const today = new Date().toISOString().slice(0, 10);
    setActivityStats((prev) => {
      const isNewDay = prev.lastDay !== today;
      const surahsOpened = prev.surahsOpened.includes(surahId) ? prev.surahsOpened : [...prev.surahsOpened, surahId];
      const readingDays = prev.readingDays.includes(today) ? prev.readingDays : [...prev.readingDays, today];
      const next = {
        ...prev,
        surahsOpened,
        readingDays,
        totalPagesRead: (prev.totalPagesRead || 0) + pagesEstimate,
        pagesToday: (isNewDay ? 0 : prev.pagesToday || 0) + pagesEstimate,
        adhkarToday: isNewDay ? 0 : prev.adhkarToday || 0,
        lastDay: today,
      };
      localStorage.setItem('activity_stats', JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    let completedSteps = 1; // Step 1/5: prefs, theme, language, and saved state already loaded
    const markStepReady = () => {
      completedSteps = Math.min(5, completedSteps + 1);
      const pct = Math.min(100, completedSteps * 20);
      setInitProgress((prev) => Math.max(prev, pct));
    };

    const failsafeTimer = setTimeout(() => {
      setInitProgress(100);
      setLoading(false);
      hideSplashScreen();
    }, 900);

    Promise.allSettled([
      fetchReciters().finally(markStepReady),
      fetchSurahs().finally(markStepReady),
      fetchAdhkar().finally(markStepReady),
      Promise.allSettled([
        fetchPrayerTimes(city, prayerMethod, false),
        verifyAndPruneMetadataIndex().then((valid) => {
          if (Array.isArray(valid)) setDownloadedEntries(valid);
        }),
      ]).finally(markStepReady),
    ]).finally(() => {
      clearTimeout(failsafeTimer);
      setInitProgress(100);
      setLoading(false);
      hideSplashScreen();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      userRef.current = nextUser;
      setUser(nextUser);
      if (nextUser) {
        fetchUserData(nextUser).catch(() => {});
      }
      trackAppUserPresence({ user: nextUser, city }).catch(() => {});
    });

    const cleanupMobile = registerMobileListeners({
      onBackButton: ({ exitApp }) => {
        const state = uiStateRef.current;
        if (state.drawerOpen) setDrawerOpen(false);
        else if (state.locationPromptOpen) setLocationPromptOpen(false);
        else if (state.fullPlayerOpen) setFullPlayerOpen(false);
        else if (state.tafsirModalOpen) {
          setTafsirModalOpen(false);
          setSelectedTafsir(null);
        }
        else if (state.readingSurah) setReadingSurah(null);
        else if (state.activeSection !== 'home') setActiveSection('home');
        else exitApp();
      },
      onAppUrlOpen: async (url) => {
        if (!url || !url.startsWith(OAUTH_REDIRECT_URL)) return;
        await closeExternalBrowser();
        try {
          const parsed = new URL(url);
          const code = parsed.searchParams.get('code');
          if (code) {
            await supabase.auth.exchangeCodeForSession(code);
            notify('تم تسجيل الدخول بنجاح', 'success');
            return;
          }
          const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
          const access_token = hashParams.get('access_token');
          const refresh_token = hashParams.get('refresh_token');
          if (access_token && refresh_token) {
            await supabase.auth.setSession({ access_token, refresh_token });
            notify('تم تسجيل الدخول بنجاح', 'success');
          }
        } catch {
          notify('تعذر إتمام تسجيل الدخول', 'error');
        }
      },
    });

    const audio = audioRef.current;
    const updateProgress = () => {
      setAudioCurrentTime(audio.currentTime || 0);
      setAudioDuration(audio.duration || 0);
      if (audio.duration) setProgress((audio.currentTime / audio.duration) * 100 || 0);
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleAudioError = () => {
      setIsPlaying(false);
      notify('تعذر تشغيل التلاوة، تأكد من الاتصال بالإنترنت', 'error');
    };
    const handleEndedContinuous = () => {
      if (repeatSurahRef.current) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      setIsPlaying(false);
      setProgress(0);
      if (continuousPlayRef.current && nextSurahCallbackRef.current) {
        nextSurahCallbackRef.current();
      }
    };

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEndedContinuous);
    audio.addEventListener('error', handleAudioError);

    verifyAndPruneMetadataIndex().then((valid) => {
      if (Array.isArray(valid)) setDownloadedEntries(valid);
    }).catch(() => {});

    window.__onQuranNativeAudioEvent = (ev) => {
      if (!ev || !ev.type) return;
      if (ev.type === 'progress') {
        setAudioCurrentTime(ev.currentTime || 0);
        setAudioDuration(ev.duration || 0);
        if (ev.duration > 0) setProgress((ev.currentTime / ev.duration) * 100 || 0);
      } else if (ev.type === 'play') {
        setIsPlaying(true);
      } else if (ev.type === 'pause') {
        setIsPlaying(false);
      } else if (ev.type === 'stop') {
        setIsPlaying(false);
        setProgress(0);
        setFullPlayerOpen(false);
        setCurrentSurah(null);
      } else if (ev.type === 'prev') {
        if (prevSurahCallbackRef.current) prevSurahCallbackRef.current();
      } else if (ev.type === 'next') {
        if (nextSurahCallbackRef.current) nextSurahCallbackRef.current();
      } else if (ev.type === 'ended') {
        if (repeatSurahRef.current) return;
        setIsPlaying(false);
        setProgress(0);
        if (continuousPlayRef.current && nextSurahCallbackRef.current) {
          nextSurahCallbackRef.current();
        }
      } else if (ev.type === 'loop') {
        const nextLoop = Boolean(ev.currentTime >= 0.5);
        setRepeatSurah(nextLoop);
        repeatSurahRef.current = nextLoop;
      } else if (ev.type === 'error') {
        setIsPlaying(false);
        notify('تعذر تشغيل التلاوة، تأكد من الاتصال بالإنترنت', 'error');
      }
    };

    const syncDownloadsNow = async () => {
      try {
        if (window.QuranNativeDownloader?.getStatusSnapshot) {
          const raw = window.QuranNativeDownloader.getStatusSnapshot();
          const snap = raw ? JSON.parse(raw) : null;
          if (snap && typeof snap === 'object') {
            setBatchState((prev) => {
              if (!snap.active && !snap.paused && prev.active && prev.total > 0) {
                return {
                  ...prev,
                  active: false,
                  paused: false,
                  completed: snap.completed ?? prev.completed,
                  total: snap.total ?? prev.total,
                  failedCount: snap.failedCount ?? prev.failedCount,
                  percent: snap.overallPercent ?? 100,
                  filePercent: 100,
                };
              }
              if (snap.active) {
                return {
                  ...prev,
                  active: true,
                  paused: false,
                  currentSurahName: snap.surahName || prev.currentSurahName,
                  completed: snap.completed ?? prev.completed,
                  total: snap.total ?? prev.total,
                  failedCount: snap.failedCount ?? prev.failedCount,
                  percent: snap.overallPercent ?? prev.percent,
                  filePercent: snap.filePercent ?? prev.filePercent,
                };
              }
              return prev;
            });
          }
        }
      } catch {
        // ignore snapshot parse issues
      }

      try {
        const valid = await verifyAndPruneMetadataIndex();
        if (Array.isArray(valid)) setDownloadedEntries(valid);
      } catch {
        // ignore
      }

      const activeRec = selectedReciterRef.current;
      if (activeRec) {
        if (isNativePlatform()) {
          try {
            const ids = await listDownloadedSurahsForReciter(activeRec);
            setDownloadedSurahIds(ids);
            try {
              localStorage.setItem(`downloaded_ids_${activeRec.id}`, JSON.stringify(ids));
            } catch { /* ignore */ }
          } catch {
            // ignore
          }
        } else {
          try {
            const localIds = JSON.parse(localStorage.getItem(`downloaded_ids_${activeRec.id}`) || '[]');
            setDownloadedSurahIds(localIds);
          } catch { /* ignore */ }
        }
      }
    };
    syncDownloadsRef.current = syncDownloadsNow;

    window.__onQuranDownloadEvent = (ev) => {
      if (!ev || !ev.type) return;
      if (ev.type === 'progress') {
        setBatchState((prev) => ({
          ...prev,
          active: true,
          paused: false,
          currentSurahName: ev.surahName || prev.currentSurahName,
          completed: ev.completed ?? prev.completed,
          total: ev.total ?? prev.total,
          failedCount: ev.failedCount ?? prev.failedCount,
          percent: ev.overallPercent ?? prev.percent,
          filePercent: ev.filePercent ?? prev.filePercent,
        }));
      } else if (ev.type === 'file_done') {
        const sId = Number(ev.surahId);
        const rId = Number(ev.reciterId);
        const entry = {
          key: makeAudioEntryKey(rId, sId),
          surahId: sId,
          surahName: ev.surahName,
          reciterId: rId,
          reciterName: ev.reciterName,
          relativePath: ev.relativePath || '',
          directory: ev.directory || 'data',
          sizeBytes: Number(ev.sizeBytes || 0),
          durationSec: 0,
          downloadedAt: new Date().toISOString(),
          status: 'completed',
          sourceUrl: ev.sourceUrl || '',
        };
        const updated = upsertMetadataEntry(loadAudioMetadataIndex(), entry);
        setDownloadedEntries(updated);
        try {
          const savedIds = JSON.parse(localStorage.getItem(`downloaded_ids_${rId}`) || '[]');
          const nextSaved = savedIds.includes(sId) ? savedIds : [...savedIds, sId];
          localStorage.setItem(`downloaded_ids_${rId}`, JSON.stringify(nextSaved));
        } catch { /* ignore */ }
        if (Number(selectedReciterRef.current?.id) === rId) {
          setDownloadedSurahIds((prev) => (prev.includes(sId) ? prev : [...prev, sId]));
        }
        setBatchState((prev) => ({
          ...prev,
          completed: ev.completed ?? prev.completed,
          total: ev.total ?? prev.total,
          failedCount: ev.failedCount ?? prev.failedCount,
          percent: ev.total > 0 ? Math.round(((ev.completed || 0) * 100) / ev.total) : prev.percent,
          filePercent: 100,
        }));
        if (Number(ev.total) === 1 && ev.surahName) {
          notify(`تم تحميل سورة ${ev.surahName} للاستماع بدون إنترنت ✓`, 'success');
        }
      } else if (ev.type === 'paused') {
        setBatchState((prev) => ({
          ...prev,
          active: false,
          paused: true,
          completed: ev.completed ?? prev.completed,
          total: ev.total ?? prev.total,
        }));
        syncDownloadsNow();
        notify('تم إيقاف التحميل مؤقتاً — تم حفظ السور المكتملة', 'info');
      } else if (ev.type === 'cancelled') {
        setBatchState({
          active: false,
          paused: false,
          currentSurahName: '',
          completed: 0,
          total: 0,
          failedCount: 0,
          percent: 0,
          filePercent: 0,
        });
        syncDownloadsNow();
        notify('تم إلغاء التحميل وتنظيف الملفات المؤقتة', 'info');
      } else if (ev.type === 'batch_done') {
        setBatchState((prev) => ({ ...prev, active: false, paused: false, percent: 100, filePercent: 100 }));
        syncDownloadsNow();
        if ((ev.failedCount || 0) === 0) {
          notify('تم تحميل التلاوات للاستماع بدون إنترنت بنجاح!', 'success');
          confetti({ particleCount: 110, spread: 70, origin: { y: 0.6 }, colors: ['#047857', '#10b981', '#ffffff', '#c89b3c'] });
        } else {
          notify(`اكتمل التحميل مع تعذر ${ev.failedCount} سورة`, 'info');
        }
      }
    };

    const runRemoteCheck = () => {
      checkRemoteUpdatesAndBroadcasts({ user: userRef.current })
        .then(({ updateInfo: upd, announcement }) => {
          if (upd && !upd.forceUpdate && isUpdateDismissedForSession(upd.versionCode)) {
            setUpdateInfo(null);
          } else {
            setUpdateInfo(upd || null);
          }
          setRemoteAnnouncement(announcement || null);
        })
        .catch(() => {});
    };
    let lastPresencePingAt = 0;
    const pingPresence = (force = false) => {
      const now = Date.now();
      if (!force && now - lastPresencePingAt < 120000) return;
      lastPresencePingAt = now;
      trackAppUserPresence({ user: userRef.current, city }).catch(() => {});
    };

    runRemoteCheck();
    pingPresence(true);

    installLocalStorageSyncHook();
    restoreOfflineDownloadedFonts().catch(() => {});
    syncNativeOverlaySchedule();
    syncNativeAdhanSchedule();
    let syncDebounceTimer = null;
    const refreshSyncBanner = () => setCloudSyncStatus(getCloudSyncStatusInfo());
    const handleCloudSyncDirty = () => {
      refreshSyncBanner();
      if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
      syncDebounceTimer = setTimeout(() => {
        if (userRef.current && navigator.onLine !== false) {
          pushCloudSyncState(userRef.current)
            .then(() => refreshSyncBanner())
            .catch(() => {});
        }
      }, 1200);
    };
    const handleOnlineFlushSync = () => {
      if (userRef.current) {
        fetchUserData(userRef.current)
          .then(() => refreshSyncBanner())
          .catch(() => {});
      }
      pingPresence(true);
    };

    const handleResumeSync = () => {
      runRemoteCheck();
      pingPresence(false);
      syncDownloadsNow();
      if (userRef.current && navigator.onLine !== false && hasPendingCloudSync()) {
        fetchUserData(userRef.current).catch(() => {});
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        handleResumeSync();
      }
    };

    window.addEventListener('quran-remote-refresh', runRemoteCheck);
    window.addEventListener('quran-cloud-sync-dirty', handleCloudSyncDirty);
    window.addEventListener('online', handleOnlineFlushSync);
    window.addEventListener('focus', handleResumeSync);
    document.addEventListener('visibilitychange', handleVisibility);

    let appStateHandle = null;
    if (isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) handleResumeSync();
      }).then((h) => { appStateHandle = h; }).catch(() => {});
    }

    const ayahAudio = ayahAudioRef.current;
    const handleAyahEnded = () => {
      if (ayahAudioQueueRef.current.length > 0) {
        const nextSeg = ayahAudioQueueRef.current.shift();
        ayahAudio.src = nextSeg.url;
        ayahAudio.playbackRate = playbackRateRef.current || 1;
        ayahAudioMetaRef.current = {
          ...(ayahAudioMetaRef.current || {}),
          fallbackUrl: nextSeg.fallbackUrl,
        };
        ayahAudio.play().catch(() => {
          setPlayingAyahKey('');
          ayahAudioQueueRef.current = [];
        });
        return;
      }
      const meta = ayahAudioMetaRef.current;
      if (repeatAyahRef.current && meta) {
        if (playAyahAudioRef.current) {
          playAyahAudioRef.current(meta.surahId, meta.ayahNumber, true, meta.continuous);
          return;
        }
        ayahAudio.currentTime = 0;
        ayahAudio.play().catch(() => {});
        return;
      }
      if (meta?.continuous && readingSurahRef.current?.id === meta.surahId) {
        const ayahs = surahTextRef.current?.ayahs || [];
        const idx = ayahs.findIndex((a) => Number(a.numberInSurah) === Number(meta.ayahNumber));
        const nextAyah = idx >= 0 && idx + 1 < ayahs.length ? ayahs[idx + 1] : null;
        if (nextAyah && playAyahAudioRef.current) {
          setActiveAyah(nextAyah);
          scrollToAyah(nextAyah.numberInSurah);
          playAyahAudioRef.current(meta.surahId, nextAyah.numberInSurah, true, true);
          return;
        }
      }
      ayahAudioMetaRef.current = null;
      setPlayingAyahKey('');
    };
    const handleAyahPause = () => {
      if (!repeatAyahRef.current && ayahAudioQueueRef.current.length === 0 && !ayahAudioMetaRef.current?.switching) {
        setPlayingAyahKey('');
      }
    };
    const handleAyahError = () => {
      const fb = ayahAudioMetaRef.current?.fallbackUrl;
      if (fb && ayahAudio.src !== fb) {
        ayahAudioMetaRef.current.fallbackUrl = null;
        ayahAudio.src = fb;
        ayahAudio.playbackRate = playbackRateRef.current || 1;
        ayahAudio.play().catch(() => setPlayingAyahKey(''));
        return;
      }
      ayahAudioQueueRef.current = [];
      ayahAudioMetaRef.current = null;
      setPlayingAyahKey('');
      notify('تعذر تشغيل صوت هذه الآية — تحقق من الاتصال بالإنترنت', 'error');
    };
    ayahAudio.addEventListener('ended', handleAyahEnded);
    ayahAudio.addEventListener('pause', handleAyahPause);
    ayahAudio.addEventListener('error', handleAyahError);

    return () => {
      if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
      clearTimeout(failsafeTimer);
      delete window.__onQuranNativeAudioEvent;
      delete window.__onQuranDownloadEvent;
      window.removeEventListener('quran-remote-refresh', runRemoteCheck);
      window.removeEventListener('quran-cloud-sync-dirty', handleCloudSyncDirty);
      window.removeEventListener('online', handleOnlineFlushSync);
      window.removeEventListener('focus', handleResumeSync);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (appStateHandle && typeof appStateHandle.remove === 'function') appStateHandle.remove();
      subscription.unsubscribe();
      cleanupMobile();
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEndedContinuous);
      audio.removeEventListener('error', handleAudioError);
      ayahAudio.removeEventListener('ended', handleAyahEnded);
      ayahAudio.removeEventListener('pause', handleAyahPause);
      ayahAudio.removeEventListener('error', handleAyahError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyRestoredState = (restored = {}) => {
    const parseJson = (key, fallback) => {
      try {
        return JSON.parse(restored[key]);
      } catch {
        return fallback;
      }
    };
    if (restored.local_favorites) setFavorites(parseJson('local_favorites', []));
    if (restored.favorite_ayahs) setFavoriteAyahs(parseJson('favorite_ayahs', []));
    if (restored.lastRead) setLastRead(parseJson('lastRead', null));
    if (restored.reading_bookmarks) setBookmarks(parseJson('reading_bookmarks', []));
    if (restored.reading_pinned_marks) setPinnedMarks(parseJson('reading_pinned_marks', {}));
    if (restored.personal_notes) setNotes(parseJson('personal_notes', []));
    if (restored.khatmaPlan) setKhatmaPlan(parseJson('khatmaPlan', null));
    if (restored.completedKhatmaDays) setCompletedKhatmaDays(parseJson('completedKhatmaDays', []));
    if (restored.ibadah_log) setIbadahLog(parseJson('ibadah_log', {}));
    if (restored.activity_stats) setActivityStats(parseJson('activity_stats', {}));
    if (restored.quran_notif_prefs_v1) setNotifPrefs(parseJson('quran_notif_prefs_v1', notifPrefs));
    if (restored.city) setCity(restored.city);
    if (restored.prayerMethod) setPrayerMethod(parseInt(restored.prayerMethod, 10) || 3);
    if (restored.themeMode) setThemeMode(restored.themeMode);
    if (restored.readingTheme) setReadingTheme(restored.readingTheme);
    if (restored.readingFontSize) setReadingFontSize(parseInt(restored.readingFontSize, 10) || 26);
    if (restored.readingFontFamily) setReadingFontFamily(restored.readingFontFamily);
    if (restored.quran_selected_riwaya_v1) setRiwayaId(restored.quran_selected_riwaya_v1);
    if (restored.quran_line_height_v1) setReadingLineHeight(parseFloat(restored.quran_line_height_v1) || 2.15);
    if (restored.quran_text_contrast_v1) setReadingContrast(restored.quran_text_contrast_v1);
    if (restored.language) setLanguage(restored.language);
    if (restored.playbackPreference) setPlaybackPreference(restored.playbackPreference);
    if (restored.continuousPlay !== undefined) setContinuousPlay(restored.continuousPlay !== 'false');
    window.dispatchEvent(new CustomEvent('quran-cloud-state-restored', { detail: { restored } }));
  };

  const fetchUserData = async (userOrId) => {
    const targetUser = typeof userOrId === 'string' ? { id: userOrId } : userOrId;
    if (!targetUser?.id) return;
    const result = await pullAndMergeCloudState(targetUser);
    setCloudSyncStatus(getCloudSyncStatusInfo());
    if (result?.ok && result.restored && Object.keys(result.restored).length > 0) {
      applyRestoredState(result.restored);
    }
  };

  const fetchReciters = async () => {
    // 1. Load offline/cached reciters IMMEDIATELY so first launch without internet enters instantly
    let initialList = JSON.parse(localStorage.getItem('cached_reciters') || 'null');
    if (!initialList?.length) {
      try {
        const res = await fetch('./data/reciters.json');
        const bundled = await res.json();
        initialList = bundled.reciters || [];
      } catch { /* ignore */ }
    }
    if (initialList?.length) {
      setReciters(initialList);
      setSelectedReciter((prev) => matchReciterForRiwaya(initialList, riwayaId, prev?.id).chosen || initialList[0]);
    }
    setLoading(false);
    hideSplashScreen();

    // 2. Non-blocking background refresh when online
    if (navigator.onLine === false) return;
    axios.get(`${API_BASE}/reciters?language=ar`, { timeout: 4500 })
      .then(({ data }) => {
        if (data?.reciters?.length) {
          setReciters(data.reciters);
          localStorage.setItem('cached_reciters', JSON.stringify(data.reciters));
          setSelectedReciter((prev) => matchReciterForRiwaya(data.reciters, riwayaId, prev?.id).chosen || data.reciters[0]);
        }
      })
      .catch(() => {
        // Offline / unreachable: local bundled list already loaded cleanly
      });
  };

  const fetchSurahs = async () => {
    // 1. Load offline/cached surahs IMMEDIATELY
    let initialList = JSON.parse(localStorage.getItem('cached_surahs') || 'null');
    if (!initialList?.length) {
      try {
        const res = await fetch('./data/suwar.json');
        const bundled = await res.json();
        initialList = bundled.suwar || [];
      } catch { /* ignore */ }
    }
    if (initialList?.length) {
      setSurahs(enrichSurahs(initialList));
    }

    // 2. Non-blocking background refresh when online
    if (navigator.onLine === false) return;
    axios.get(`${API_BASE}/suwar?language=ar`, { timeout: 4500 })
      .then(({ data }) => {
        if (data?.suwar?.length) {
          const enriched = enrichSurahs(data.suwar);
          setSurahs(enriched);
          localStorage.setItem('cached_surahs', JSON.stringify(enriched));
        }
      })
      .catch(() => {
        // Offline / unreachable: bundled 114 surahs already loaded
      });
  };

  const setupHijriInfo = (hijri) => {
    if (!hijri) return;
    const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    const englishNumerals = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const toEn = (str) => String(str).replace(/[٠-٩]/g, (d) => englishNumerals[arabicNumerals.indexOf(d)]);
    const hDay = parseInt(toEn(hijri.day), 10) || 1;
    const hMonth = hijri.month?.ar || '';
    const hYear = toEn(hijri.year);
    setHijriDay(hDay);
    localStorage.setItem('hijri_day', String(hDay));
    setHijriDateStr(`${hDay} ${hMonth} ${hYear} هـ`);
  };

  const fetchPrayerTimes = async (customCity = city, method = prayerMethod, showToast = true) => {
    const cached = JSON.parse(localStorage.getItem('cached_prayers') || 'null');
    if (cached?.timings && !prayerTimes) {
      setPrayerTimes(cached.timings);
      setupHijriInfo(cached.hijri);
    }
    if (navigator.onLine === false) {
      if (showToast && !cached?.timings) notify('لم يتم العثور على المدينة أو لا يوجد اتصال', 'error');
      return;
    }
    try {
      const { data } = await axios.get(
        `${PRAYER_API}?city=${encodeURIComponent(customCity)}&country=Morocco&method=${method}`,
        { timeout: 6000 }
      );
      setPrayerTimes(data.data.timings);
      localStorage.setItem('cached_prayers', JSON.stringify({ timings: data.data.timings, hijri: data.data.date?.hijri }));
      setupHijriInfo(data.data.date?.hijri);
      setCity(customCity);
      localStorage.setItem('city', customCity);
      syncNativeAdhanSchedule(loadAdhanPrefs(), data.data.timings, customCity);
      if (showToast && customCity !== 'الموقع الحالي') {
        notify(`تم تحديث مواقيت الصلاة لمدينة ${customCity}`, 'success');
      }
    } catch {
      if (!cached?.timings && showToast) {
        notify('لم يتم العثور على المدينة أو لا يوجد اتصال', 'error');
      }
    }
  };

  const detectLocation = async () => {
    notify('جاري تحديد موقعك...', 'info');
    try {
      const { latitude, longitude, city: fallbackIpCity } = await getDeviceCoordinates();
      const [prayerRes, geoRes] = await Promise.all([
        axios.get(`https://api.aladhan.com/v1/timings?latitude=${latitude}&longitude=${longitude}&method=${prayerMethod}`, { timeout: 8000 }),
        axios.get(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=ar`, { timeout: 5000 }).catch(() => null),
      ]);
      const timings = prayerRes.data.data.timings;
      setPrayerTimes(timings);
      const hijri = prayerRes.data.data.date.hijri;
      setupHijriInfo(hijri);
      localStorage.setItem('cached_prayers', JSON.stringify({ timings, hijri }));

      const detectedCity = geoRes?.data?.city || geoRes?.data?.locality || fallbackIpCity || 'الموقع الحالي';
      setCity(detectedCity);
      localStorage.setItem('city', detectedCity);
      syncNativeAdhanSchedule(loadAdhanPrefs(), timings, detectedCity);
      notify(`تم تحديد موقعك: ${detectedCity}`, 'success');
    } catch (e) {
      if (e?.message?.includes('denied')) notify('يرجى السماح بصلاحية الموقع من إعدادات الهاتف', 'error');
      else notify('فشل تحديد الموقع أو جلب أوقات الصلاة — يمكنك اختيار المدينة يدوياً', 'error');
    }
  };

  useEffect(() => {
    const updatePrayerCountdown = () => {
      if (!prayerTimes) return;
      const now = new Date();
      const toEn = (str) => {
        const arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
        return String(str).replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)));
      };

      const prayers = [
        { name: 'الفجر', key: 'Fajr' },
        { name: 'الظهر', key: 'Dhuhr' },
        { name: 'العصر', key: 'Asr' },
        { name: 'المغرب', key: 'Maghrib' },
        { name: 'العشاء', key: 'Isha' }
      ];

      let nextPrayer = null;
      let minDiff = Infinity;
      let lastPassed = prayers[4].key;

      prayers.forEach((p) => {
        const timeStr = toEn(prayerTimes[p.key]).split(' ')[0];
        const [h, m] = timeStr.split(':');
        const pDate = new Date();
        pDate.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
        const diff = pDate - now;
        if (diff >= 0) {
          if (diff < minDiff) {
            minDiff = diff;
            nextPrayer = { key: p.key, name: p.name, time: timeStr, diff };
          }
        } else {
          lastPassed = p.key;
        }
      });

      if (!nextPrayer) {
        const timeStr = toEn(prayerTimes.Fajr).split(' ')[0];
        const [h, m] = timeStr.split(':');
        const tomorrowFajr = new Date();
        tomorrowFajr.setDate(tomorrowFajr.getDate() + 1);
        tomorrowFajr.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
        nextPrayer = { key: 'Fajr', name: 'الفجر', time: timeStr, diff: tomorrowFajr - now };
      }

      setCurrentPrayerKey(lastPassed);
      const hrs = Math.floor(nextPrayer.diff / 3600000).toString().padStart(2, '0');
      const mins = Math.floor((nextPrayer.diff % 3600000) / 60000).toString().padStart(2, '0');
      const secs = Math.floor((nextPrayer.diff % 60000) / 1000).toString().padStart(2, '0');
      setNextPrayerInfo({
        key: nextPrayer.key,
        name: nextPrayer.name,
        time: nextPrayer.time,
        countdown: `${hrs}:${mins}:${secs}`,
      });
    };

    updatePrayerCountdown();
    const timer = setInterval(updatePrayerCountdown, 60000);
    return () => clearInterval(timer);
  }, [prayerTimes]);

  const fetchAdhkar = async () => {
    let data = JSON.parse(localStorage.getItem('cached_adhkar') || 'null');
    if (!data) {
      try {
        const res = await fetch('./data/adhkar.json');
        data = await res.json();
      } catch { /* ignore */ }
    }
    if (data) setAdhkar({ ...AUTHENTIC_ADHKAR_PRESETS, ...data });

    if (navigator.onLine === false) return;
    axios.get(ADHKAR_URL, { timeout: 4500 })
      .then((res) => {
        if (res?.data) {
          setAdhkar({ ...AUTHENTIC_ADHKAR_PRESETS, ...res.data });
          localStorage.setItem('cached_adhkar', JSON.stringify(res.data));
        }
      })
      .catch(() => {
        // Offline: bundled adhkar already loaded cleanly
      });
  };

  const fetchTafsir = async (surahId, ayahId, isIndependent = false) => {
    const activeRiwaya = riwayaIdRef.current || riwayaId;
    const hafsAyahs = getHafsAyahNumbersForRiwaya(activeRiwaya, surahId, ayahId);
    const cacheKey = `cached_tafsir_v2_${activeRiwaya}_${surahId}_${ayahId}`;
    const cachedTafsir = (() => {
      try {
        return JSON.parse(localStorage.getItem(cacheKey) || 'null');
      } catch {
        return null;
      }
    })();

    // Always resolve exact displayed Arabic verse text in the active Riwaya first
    let riwayaAyahText = '';
    if (!isIndependent && readingSurah?.id === Number(surahId)) {
      const match = surahText?.ayahs?.find((a) => Number(a.numberInSurah) === Number(ayahId));
      if (match?.text) riwayaAyahText = match.text;
    }
    if (!riwayaAyahText) {
      try {
        const loaded = await getSurahForRiwaya(activeRiwaya, surahId);
        const match = loaded?.surahData?.ayahs?.find((a) => Number(a.numberInSurah) === Number(ayahId));
        if (match?.text) riwayaAyahText = match.text;
      } catch { /* fallback to API arabic_text */ }
    }

    if (!isIndependent) {
      setTafsirModalError('');
      setTafsirModalOpen(true);
      if (cachedTafsir) {
        setSelectedTafsir(riwayaAyahText ? { ...cachedTafsir, arabic_text: riwayaAyahText } : cachedTafsir);
        return;
      }
      setSelectedTafsir(null);
    }

    setTafsirLoading(true);
    try {
      const responses = await Promise.all(
        hafsAyahs.map((hNum) => axios.get(`${TAFSIR_API}/${surahId}/${hNum}`, { timeout: 6000 }))
      );
      const items = responses.map((r) => r?.data?.result).filter(Boolean);
      const first = items[0] || null;
      const surahMeta = surahs.find((s) => s.id === Number(surahId));
      const result = first
        ? {
            ...first,
            aya: Number(ayahId),
            sura: surahMeta?.name || first.sura,
            arabic_text: riwayaAyahText || items.map((it) => it.arabic_text).join(' ۝ '),
            translation: items.map((it) => it.translation).filter(Boolean).join('\n\n'),
            riwayaId: activeRiwaya,
          }
        : null;
      if (result) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(result));
        } catch { /* ignore */ }
      }
      if (isIndependent) setIndependentTafsir(result);
      else setSelectedTafsir(result);
    } catch {
      if (cachedTafsir) {
        const finalCached = riwayaAyahText ? { ...cachedTafsir, arabic_text: riwayaAyahText } : cachedTafsir;
        if (isIndependent) setIndependentTafsir(finalCached);
        else setSelectedTafsir(finalCached);
      } else if (isIndependent) {
        notify('يتطلب جلب التفسير اتصالاً بالإنترنت', 'error');
      } else {
        setTafsirModalError('تعذّر جلب التفسير حالياً — تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
      }
    } finally {
      setTafsirLoading(false);
    }
  };

  const login = async () => {
    notify('جاري توجيهك لتسجيل الدخول...', 'info');
    if (isNativePlatform()) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: OAUTH_REDIRECT_URL, skipBrowserRedirect: true },
      });
      if (error || !data?.url) {
        notify('تعذر فتح صفحة تسجيل الدخول', 'error');
        return;
      }
      await openExternalUrl(data.url);
    } else {
      supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    }
  };

  const logout = () => {
    supabase.auth.signOut();
    notify('تم تسجيل الخروج بنجاح', 'success');
  };

  const toggleFavorite = async (surahId) => {
    const newFavs = favorites.includes(surahId) ? favorites.filter((id) => id !== surahId) : [...favorites, surahId];
    setFavorites(newFavs);
    localStorage.setItem('local_favorites', JSON.stringify(newFavs));
    notify(favorites.includes(surahId) ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة إلى المفضلة', 'success');
    if (user) {
      await supabase.from('user_data').upsert({ user_id: user.id, favorites: newFavs }, { onConflict: 'user_id' });
    }
  };

  const toggleFavoriteAyah = (surah, ayah) => {
    if (!surah || !ayah) return;
    const ayahNum = ayah.numberInSurah || ayah.ayahNumber;
    const exists = favoriteAyahs.some((a) => a.surahId === surah.id && a.ayahNumber === ayahNum);
    const next = exists
      ? favoriteAyahs.filter((a) => !(a.surahId === surah.id && a.ayahNumber === ayahNum))
      : [{ surahId: surah.id, surahName: surah.name, ayahNumber: ayahNum, text: ayah.text }, ...favoriteAyahs];
    setFavoriteAyahs(next);
    localStorage.setItem('favorite_ayahs', JSON.stringify(next));
    notify(exists ? 'تمت إزالة الآية من المفضلة' : 'تم حفظ الآية في المفضلة', 'success');
  };

  const removeFavoriteAyah = (surahId, ayahNumber) => {
    const next = favoriteAyahs.filter((a) => !(a.surahId === surahId && a.ayahNumber === ayahNumber));
    setFavoriteAyahs(next);
    localStorage.setItem('favorite_ayahs', JSON.stringify(next));
    notify('تمت إزالة الآية من المفضلة', 'success');
  };

  const saveBookmark = async (ayah) => {
    if (!readingSurah || !ayah) return;
    const activeR = riwayaIdRef.current || riwayaId;
    const activeRDef = getRiwayaById(activeR);
    const data = {
      surahId: readingSurah.id,
      surahName: readingSurah.name,
      ayahNumber: ayah.numberInSurah,
      riwayaId: activeR,
      riwayaName: activeRDef.shortName || activeRDef.nameAr,
      date: formatArabicDate(new Date()),
    };
    setLastRead(data);
    localStorage.setItem('lastRead', JSON.stringify(data));
    localStorage.setItem('lastReadBook', JSON.stringify(data));
    setLastReadByRiwaya((prev) => {
      const nextMap = { ...(prev || {}), [activeR]: data };
      try {
        localStorage.setItem('quran_last_read_by_riwaya_v1', JSON.stringify(nextMap));
      } catch { /* ignore */ }
      return nextMap;
    });
    setActiveAyah(ayah);

    setBookmarks((prev) => {
      const filtered = prev.filter(
        (b) => !(b.surahId === data.surahId && b.ayahNumber === data.ayahNumber && (b.riwayaId || activeR) === data.riwayaId)
      );
      const next = [data, ...filtered].slice(0, 40);
      localStorage.setItem('reading_bookmarks', JSON.stringify(next));
      return next;
    });

    if (user) {
      await supabase.from('user_data').upsert({ user_id: user.id, last_read: data }, { onConflict: 'user_id' });
    }
  };

  const scrollToAyah = (ayahNumber) => {
    if (!ayahNumber) return;
    let attempts = 0;
    const tryScroll = () => {
      const el = document.querySelector(`[data-ayah-num="${ayahNumber}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setFlashAyahNum(Number(ayahNumber));
        setTimeout(() => {
          setFlashAyahNum((curr) => (curr === Number(ayahNumber) ? null : curr));
        }, 1800);
      } else if (attempts < 16) {
        attempts += 1;
        setTimeout(tryScroll, 80);
      }
    };
    setTimeout(tryScroll, 60);
  };

  const togglePinReadingMark = (surah, ayah) => {
    if (!surah || !ayah) return;
    const ayahNum = Number(ayah.numberInSurah);
    setPinnedMarks((prev) => {
      const isSame = Number(prev[surah.id]) === ayahNum;
      const next = { ...prev };
      if (isSame) {
        delete next[surah.id];
        notify('تمت إزالة علامة موضع القراءة', 'info');
      } else {
        next[surah.id] = ayahNum;
        notify(`تم حفظ علامة الوقوف عند الآية ${ayahNum} 🔖`, 'success');
      }
      try {
        localStorage.setItem('reading_pinned_marks', JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
    saveBookmark(ayah);
  };

  const compatibleReciters = useMemo(
    () => matchReciterForRiwaya(reciters, riwayaId, selectedReciter?.id).compatible,
    [reciters, riwayaId, selectedReciter?.id]
  );

  const handleSelectRiwaya = async (nextRiwayaId) => {
    const def = getRiwayaById(nextRiwayaId);
    setRiwayaId(def.id);
    setStoredRiwayaId(def.id);

    // Match reciter & moshaf cleanly to this Riwaya (so audio fits the chosen narration)
    if (reciters.length > 0) {
      const matched = matchReciterForRiwaya(reciters, def.id, selectedReciter?.id);
      if (matched.chosen) {
        setSelectedReciter(matched.chosen);
      }
    }

    // Switch automatically to compatible KFGQPC Mushaf font when needed
    const currentFont = getFontById(readingFontFamily);
    const isSingleRiwayaFont = Array.isArray(currentFont?.compatibleRiwayat) && currentFont.compatibleRiwayat.length === 1;
    if (!isFontCompatibleWithRiwaya(currentFont, def.id) || isSingleRiwayaFont) {
      setReadingFontFamily(getRecommendedFontForRiwaya(def.id).id);
    }

    notify(`تم التبديل إلى ${def.nameAr} ✓`, 'success');
    const savedForRiwaya = lastReadByRiwaya?.[def.id];
    if (savedForRiwaya) {
      setLastRead(savedForRiwaya);
    }

    // If a Surah is currently open in Reading Room, reload its text immediately in the new Riwaya
    if (readingSurah) {
      openReadingMode(readingSurah, activeAyah?.numberInSurah || null, def.id);
    }
  };

  const openReadingMode = async (surah, focusAyahNumber = null, overrideRiwayaId = null) => {
    if (!surah) return;
    const targetRiwayaId = overrideRiwayaId || riwayaId;
    setReadingSurah(surah);
    setReadingLoading(true);
    setSelectedTafsir(null);
    setTafsirModalOpen(false);
    setActiveAyah(null);
    setSurahTranslation(null);
    recordReadingActivity(surah.id, 1);

    const applySurahData = (formatted) => {
      setReadingSurah((prev) =>
        prev ? { ...prev, revelationType: formatted.revelationType, numberOfAyahs: formatted.numberOfAyahs } : prev
      );
      setSurahText(formatted);
      if (focusAyahNumber) {
        const target = formatted.ayahs.find((a) => a.numberInSurah === Number(focusAyahNumber));
        if (target) {
          setActiveAyah(target);
          scrollToAyah(target.numberInSurah);
        }
      }
    };

    try {
      const result = await getSurahForRiwaya(targetRiwayaId, surah.id);
      applySurahData(result.surahData);
    } catch (err) {
      if (err?.code === 'riwaya_offline_not_downloaded') {
        const rDef = getRiwayaById(targetRiwayaId);
        notify(`يرجى الاتصال بالإنترنت أو تحميل ${rDef.nameAr} من الإعدادات لقراءتها أوفلاين.`, 'error');
      } else {
        notify('خطأ في تحميل نص السورة بهذه الرواية', 'error');
      }
    } finally {
      setReadingLoading(false);
    }
  };

  const toggleSurahTranslation = async () => {
    const next = !showTranslation;
    setShowTranslation(next);
    if (next && readingSurah && !surahTranslation) {
      try {
        const { data } = await axios.get(`https://api.alquran.cloud/v1/surah/${readingSurah.id}/fr.hamidullah`, { timeout: 6000 });
        const map = {};
        for (const a of data.data.ayahs || []) {
          map[a.numberInSurah] = a.text;
        }
        setSurahTranslation(map);
      } catch {
        notify('تتطلب الترجمة اتصالاً بالإنترنت', 'info');
      }
    }
  };

  const playAyahAudio = (surahId, ayahNumber, forcePlay = false, continuous = false) => {
    const key = `${surahId}:${ayahNumber}`;
    if (!forcePlay && playingAyahKey === key && !ayahAudioRef.current.paused) {
      ayahAudioQueueRef.current = [];
      ayahAudioMetaRef.current = null;
      ayahAudioRef.current.pause();
      setPlayingAyahKey('');
      notify('تم إيقاف تلاوة الآية مؤقتاً', 'info');
      return;
    }
    const activeR = riwayaIdRef.current || riwayaId;
    const hafsNums = getHafsAyahNumbersForRiwaya(activeR, surahId, ayahNumber);
    const s3 = String(surahId).padStart(3, '0');
    const segments = hafsNums.map((hNum) => {
      const a3 = String(hNum).padStart(3, '0');
      const fallbackUrl = `https://everyayah.com/data/Alafasy_128kbps/${s3}${a3}.mp3`;
      const primaryUrl = activeR === 'warsh'
        ? `https://everyayah.com/data/warsh/warsh_yassin_al_jazaery_64kbps/${s3}${a3}.mp3`
        : fallbackUrl;
      return { url: primaryUrl, fallbackUrl };
    });
    const [firstSeg, ...restSegs] = segments;
    audioRef.current.pause();
    if (hasNativeAudio()) window.QuranNativeAudio.pause();
    setIsPlaying(false);
    ayahAudioQueueRef.current = restSegs;
    ayahAudioMetaRef.current = {
      surahId: Number(surahId),
      ayahNumber: Number(ayahNumber),
      riwayaId: activeR,
      continuous: Boolean(continuous),
      fallbackUrl: firstSeg.fallbackUrl !== firstSeg.url ? firstSeg.fallbackUrl : null,
      switching: true,
    };
    setPlayingAyahKey(key);
    ayahAudioRef.current.src = firstSeg.url;
    ayahAudioRef.current.playbackRate = playbackRateRef.current || 1;
    ayahAudioRef.current.loop = !continuous && restSegs.length === 0 && repeatAyahRef.current;
    if (!continuous || !forcePlay) {
      notify(
        repeatAyahRef.current
          ? `تلاوة مع التكرار للحفظ • الآية ${ayahNumber} 🔁`
          : continuous
            ? `تلاوة متتابعة مع التظليل من الآية ${ayahNumber}...`
            : `جاري تشغيل تلاوة الآية ${ayahNumber}...`,
        'info'
      );
    }
    ayahAudioMetaRef.current.switching = false;
    ayahAudioRef.current.play().catch(() => {
      ayahAudioQueueRef.current = [];
      ayahAudioMetaRef.current = null;
      setPlayingAyahKey('');
      notify('يتطلب تشغيل الآية اتصالاً بالإنترنت', 'error');
    });
  };
  playAyahAudioRef.current = playAyahAudio;

  const toggleRepeatSurah = () => {
    const next = !repeatSurah;
    setRepeatSurah(next);
    repeatSurahRef.current = next;
    if (hasNativeAudio()) window.QuranNativeAudio.setLoop(next);
    else audioRef.current.loop = next;
    notify(next ? 'تم تفعيل تكرار السورة تلقائياً 🔁' : 'تم إيقاف تكرار السورة', 'info');
  };

  const copyTextSafely = async (text) => {
    if (!text) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch {
      return false;
    }
  };

  const shareVerseAsImage = (surahName, ayahNum, ayahText) => {
    notify('جاري تجهيز بطاقة الآية للمشاركة...', 'info');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
      grad.addColorStop(0, '#047857');
      grad.addColorStop(1, '#064e3b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1080);

      ctx.strokeStyle = 'rgba(200, 155, 60, 0.7)';
      ctx.lineWidth = 8;
      ctx.strokeRect(48, 48, 984, 984);

      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 38px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`سورة ${surahName} • آية ${ayahNum}`, 540, 140);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 50px "Amiri Quran", serif';
      const words = ayahText.split(' ');
      const lines = [];
      let currentLine = '';
      for (const word of words) {
        const test = currentLine ? `${currentLine} ${word}` : word;
        if (ctx.measureText(test).width > 860) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = test;
        }
      }
      if (currentLine) lines.push(currentLine);

      const startY = Math.max(280, 540 - (lines.length * 42));
      lines.forEach((line, i) => ctx.fillText(line, 540, startY + i * 86));

      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = 'bold 28px Cairo, sans-serif';
      ctx.fillText('تطبيق القرآن الكريم — Hamza Amirni', 540, 960);

      const dataUrl = canvas.toDataURL('image/png');
      shareCanvasDataUrl({
        dataUrl,
        fileName: `ayah_${surahName}_${ayahNum}.png`,
        title: `سورة ${surahName} • آية ${ayahNum}`,
        text: `${ayahText} (${surahName}: ${ayahNum})`,
      });
    } catch {
      shareTextContent({ title: `سورة ${surahName}`, text: ayahText });
    }
  };

  const getAudioUrl = (surah, reciter) => {
    if (!reciter || !reciter.moshaf) return null;
    const moshaf = reciter.moshaf.find((m) => m.surah_list.split(',').map(Number).includes(surah.id)) || reciter.moshaf[0];
    return `${moshaf.server}${surah.id.toString().padStart(3, '0')}.mp3`;
  };

  useEffect(() => {
    let active = true;
    if (!selectedReciter) return;
    if (isNativePlatform()) {
      listDownloadedSurahsForReciter(selectedReciter).then((ids) => {
        if (active) setDownloadedSurahIds(ids);
      });
    } else {
      setDownloadedSurahIds(JSON.parse(localStorage.getItem(`downloaded_ids_${selectedReciter.id}`) || '[]'));
    }
    return () => { active = false; };
  }, [selectedReciter]);

  useEffect(() => {
    if (!batchState.active || !isNativePlatform()) return undefined;
    const pollId = setInterval(() => {
      if (syncDownloadsRef.current) syncDownloadsRef.current();
    }, 1200);
    return () => clearInterval(pollId);
  }, [batchState.active]);

  const handleChangePreference = (pref) => {
    setPlaybackPreference(pref);
    localStorage.setItem('playbackPreference', pref);
  };

  const handleUpdateDownloadSettings = (patch) => {
    setDownloadSettings((prev) => {
      const next = { ...prev, ...patch };
      saveDownloadSettings(next);
      return next;
    });
  };

  const enqueueAndRunDownload = async ({ surah, reciter, url, silent = false }) => {
    if (!surah || !reciter || !url) return;
    const key = makeAudioEntryKey(reciter.id, surah.id);
    const alreadySaved = downloadedEntries.some(
      (e) => Number(e.reciterId) === Number(reciter.id) && Number(e.surahId) === Number(surah.id) && e.status === 'completed'
    );
    if (alreadySaved) return;

    setDownloadQueue((prev) => {
      const exists = prev.find((q) => q.key === key && (q.status === 'downloading' || q.status === 'queued'));
      if (exists) return prev;
      const filtered = prev.filter((q) => q.key !== key);
      return [{ key, surah, reciter, url, status: 'downloading', progress: 25 }, ...filtered];
    });

    try {
      const res = await executeManagedDownload({ url, reciter, surah });
      setDownloadedEntries(res.index);
      if (selectedReciter?.id === reciter.id) {
        setDownloadedSurahIds((prev) => (prev.includes(surah.id) ? prev : [...prev, surah.id]));
      }
      setDownloadQueue((prev) =>
        prev.map((q) => (q.key === key ? { ...q, status: 'completed', progress: 100 } : q))
      );
      if (!silent) {
        notify(`تم حفظ سورة ${surah.name} للاستماع بدون إنترنت`, 'success');
      }
    } catch {
      setDownloadQueue((prev) =>
        prev.map((q) => (q.key === key ? { ...q, status: 'failed', progress: 0 } : q))
      );
      if (!silent) {
        notify(`تعذر تحميل سورة ${surah.name} حالياً`, 'error');
      }
    }
  };

  const hasNativeAudio = () => Boolean(window.QuranNativeAudio && isNativePlatform());

  const playSurah = async (surah, reciter = selectedReciter) => {
    const onlineUrl = getAudioUrl(surah, reciter);
    if (!onlineUrl) return;
    if (currentSurah?.id === surah.id) {
      if (isPlaying) {
        if (hasNativeAudio()) window.QuranNativeAudio.pause();
        else audioRef.current.pause();
        setIsPlaying(false);
        return;
      }
      if (hasNativeAudio()) {
        window.QuranNativeAudio.resume();
        setIsPlaying(true);
        return;
      }
    }
    const source = await getPlayableAudioSource({ surah, reciter, onlineUrl });
    if (!source.isOffline && navigator.onLine === false) {
      notify('هذه السورة غير محملة بعد. اتصل بالإنترنت لتحميلها والاستماع إليها بدون إنترنت.', 'error');
      return;
    }

    setPlayingOffline(source.isOffline);
    setCurrentSurah(surah);
    setIsPlaying(true);

    if (hasNativeAudio()) {
      audioRef.current.pause();
      const targetUri = source.nativeUri || source.src;
      window.QuranNativeAudio.play(
        targetUri,
        surah.name || '',
        reciter?.name || 'القرآن الكريم',
        Boolean(source.isOffline),
        playbackRate,
        volume,
        repeatSurah
      );
    } else {
      if (currentSurah?.id !== surah.id || audioRef.current.src !== source.src) {
        audioRef.current.src = source.src;
      }
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.volume = volume;
      audioRef.current.loop = repeatSurah;
      audioRef.current.play().catch(() => {
        notify('اضغط مرة أخرى لتشغيل التلاوة', 'info');
      });
    }

    // Smart Auto-Download on First Listen
    if (!source.isOffline && reciter) {
      const allowed = await canAutoDownloadNow(downloadSettings);
      if (allowed) {
        enqueueAndRunDownload({ surah, reciter, url: onlineUrl, silent: true });
      }
    }
  };

  useEffect(() => {
    continuousPlayRef.current = continuousPlay;
    localStorage.setItem('continuousPlay', String(continuousPlay));
  }, [continuousPlay]);

  useEffect(() => {
    nextSurahCallbackRef.current = () => {
      if (!currentSurah || !surahs.length) return;
      const next = surahs.find((s) => s.id === currentSurah.id + 1);
      if (next) playSurah(next);
    };
    prevSurahCallbackRef.current = () => {
      if (!currentSurah || !surahs.length) return;
      const prev = surahs.find((s) => s.id === currentSurah.id - 1);
      if (prev) playSurah(prev);
    };
  });

  const hasNativeDownloader = () => Boolean(window.QuranNativeDownloader && isNativePlatform());

  const downloadSurah = async (surah) => {
    const url = getAudioUrl(surah, selectedReciter);
    if (!url || !selectedReciter) return;
    if (navigator.onLine === false) {
      notify('هذه السورة غير محملة بعد. اتصل بالإنترنت لتحميلها والاستماع إليها بدون إنترنت.', 'error');
      return;
    }
    if (hasNativeDownloader()) {
      const items = [
        {
          surahId: surah.id,
          surahName: surah.name,
          reciterId: selectedReciter.id,
          reciterName: selectedReciter.name,
          url,
          fileName: getSurahFileName(surah),
        },
      ];
      setBatchState({
        active: true,
        paused: false,
        currentSurahName: surah.name,
        completed: 0,
        total: 1,
        failedCount: 0,
        percent: 5,
        filePercent: 5,
      });
      window.QuranNativeDownloader.startBatch(JSON.stringify(items));
      notify(`جاري تحميل سورة ${surah.name} (تظهر النسبة في شريط الإشعارات)...`, 'info');
      return;
    }
    notify(`جاري تحميل سورة ${surah.name} للاستماع بدون إنترنت...`, 'info');
    await enqueueAndRunDownload({ surah, reciter: selectedReciter, url, silent: false });
  };

  const startBatchDownload = async () => {
    if (!selectedReciter || !surahs.length || batchState.active) return;
    if (navigator.onLine === false) {
      notify('يرجى الاتصال بالإنترنت لبدء تحميل السور', 'error');
      return;
    }
    const moshaf = selectedReciter.moshaf?.[0];
    const availableIds = moshaf?.surah_list ? moshaf.surah_list.split(',').map(Number) : surahs.map((s) => s.id);
    const targetSurahs = surahs.filter((s) => availableIds.includes(s.id));

    if (hasNativeDownloader()) {
      const items = targetSurahs
        .map((s) => ({
          surahId: s.id,
          surahName: s.name,
          reciterId: selectedReciter.id,
          reciterName: selectedReciter.name,
          url: getAudioUrl(s, selectedReciter),
          fileName: getSurahFileName(s),
        }))
        .filter((x) => Boolean(x.url));

      setBatchState({
        active: true,
        paused: false,
        currentSurahName: items[0]?.surahName || '',
        completed: 0,
        total: items.length,
        failedCount: 0,
        percent: 1,
        filePercent: 0,
      });
      window.QuranNativeDownloader.startBatch(JSON.stringify(items));
      return;
    }

    batchCancelRef.current = false;
    let completed = 0;
    let failedCount = 0;

    setBatchState({
      active: true,
      paused: false,
      currentSurahName: targetSurahs[0]?.name || '',
      completed: 0,
      total: targetSurahs.length,
      failedCount: 0,
      percent: 0,
      filePercent: 0,
    });

    for (const surah of targetSurahs) {
      if (batchCancelRef.current) break;
      setBatchState((prev) => ({ ...prev, currentSurahName: surah.name }));
      const url = getAudioUrl(surah, selectedReciter);
      if (!url) {
        failedCount += 1;
        completed += 1;
        setBatchState((prev) => ({ ...prev, completed, failedCount }));
        continue;
      }
      try {
        const res = await executeManagedDownload({ url, reciter: selectedReciter, surah });
        setDownloadedEntries(res.index);
        setDownloadedSurahIds((prev) => (prev.includes(surah.id) ? prev : [...prev, surah.id]));
      } catch {
        failedCount += 1;
      }
      completed += 1;
      setBatchState((prev) => ({
        ...prev,
        completed,
        failedCount,
        percent: targetSurahs.length > 0 ? Math.round((completed * 100) / targetSurahs.length) : 0,
      }));
    }

    const wasCancelled = batchCancelRef.current;
    setBatchState((prev) => ({ ...prev, active: false, paused: wasCancelled }));
    if (wasCancelled) notify('تم إيقاف التحميل مؤقتاً وحفظ السور المحملة', 'info');
    else if (failedCount === 0) {
      notify(`تم تحميل المصحف كاملاً بصوت ${selectedReciter.name} بنجاح!`, 'success');
      confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 }, colors: ['#047857', '#10b981', '#ffffff', '#c89b3c'] });
    } else {
      notify(`اكتمل التحميل مع تعذر ${failedCount} سورة`, 'info');
    }
  };

  const pauseBatchDownload = () => {
    if (hasNativeDownloader()) {
      window.QuranNativeDownloader.pause();
      notify('جاري إيقاف التحميل مؤقتاً وحفظ ما تم تحميله...', 'info');
    } else {
      batchCancelRef.current = true;
      notify('تم طلب الإيقاف المؤقت...', 'info');
    }
  };

  const cancelBatchDownload = () => {
    if (hasNativeDownloader()) {
      window.QuranNativeDownloader.cancel();
      setBatchState({
        active: false,
        paused: false,
        currentSurahName: '',
        completed: 0,
        total: 0,
        failedCount: 0,
        percent: 0,
        filePercent: 0,
      });
      notify('تم إلغاء التحميل فوراً', 'info');
    } else {
      batchCancelRef.current = true;
      setBatchState((prev) => ({ ...prev, active: false, paused: false }));
      notify('تم إلغاء التحميل', 'info');
    }
  };

  const handleDeleteReciterFolder = async (targetReciter = selectedReciter) => {
    if (!targetReciter) return;
    if (!window.confirm(`هل تريد حذف جميع السور المحملة للقارئ ${targetReciter.name}؟`)) return;
    const nextMeta = await removeReciterEntries(targetReciter);
    setDownloadedEntries(nextMeta);
    localStorage.removeItem(`downloaded_ids_${targetReciter.id}`);
    if (selectedReciter?.id === targetReciter.id) setDownloadedSurahIds([]);
    notify('تم حذف السور المحملة لهذا القارئ', 'success');
  };

  useEffect(() => {
    if (!currentSurah) return;
    updateMediaSession({
      surahName: currentSurah.name,
      reciterName: selectedReciter?.name,
      isPlaying,
      onPlay: () => audioRef.current.play().catch(() => {}),
      onPause: () => audioRef.current.pause(),
      onSeekBackward: () => { audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10); },
      onSeekForward: () => { audioRef.current.currentTime = Math.min(audioRef.current.duration || 0, audioRef.current.currentTime + 10); },
      onPreviousTrack: () => {
        const prev = surahs.find((s) => s.id === (currentSurah?.id || 2) - 1);
        if (prev) playSurah(prev);
      },
      onNextTrack: () => {
        const next = surahs.find((s) => s.id === (currentSurah?.id || 1) + 1);
        if (next) playSurah(next);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSurah, selectedReciter, isPlaying, surahs]);

  const calculateKhatmaPlan = (customInputs = khatmaInputs) => {
    const { khatmas, days, sessions, reminderTime } = customInputs;
    if (khatmas && days && sessions) {
      const totalPagesPerDay = Math.ceil((khatmas * 604) / days);
      const pagesPerSession = (totalPagesPerDay / sessions).toFixed(1);
      const plan = { khatmas, days, sessions, reminderTime, totalPagesPerDay, pagesPerSession };
      setKhatmaPlan(plan);
      localStorage.setItem('khatmaPlan', JSON.stringify(plan));
      notify('تم إعداد خطة الختمة بنجاح', 'success');
    }
  };

  const toggleKhatmaDay = (day) => {
    const next = completedKhatmaDays.includes(day) ? completedKhatmaDays.filter((d) => d !== day) : [...completedKhatmaDays, day];
    setCompletedKhatmaDays(next);
    localStorage.setItem('completedKhatmaDays', JSON.stringify(next));
  };

  const resetKhatmaPlan = () => {
    if (window.confirm('هل أنت متأكد من رغبتك في حذف خطة الختمة الحالية والبدء من جديد؟')) {
      setKhatmaPlan(null);
      setCompletedKhatmaDays([]);
      localStorage.removeItem('khatmaPlan');
      localStorage.removeItem('completedKhatmaDays');
    }
  };

  const handleZikrTap = (key, maxCount) => {
    setAdhkarCounts((prev) => {
      const current = prev[key] !== undefined ? prev[key] : maxCount;
      return { ...prev, [key]: current > 0 ? current - 1 : 0 };
    });
    const today = new Date().toISOString().slice(0, 10);
    setActivityStats((prev) => {
      const next = { ...prev, adhkarToday: (prev.lastDay === today ? prev.adhkarToday || 0 : 0) + 1, lastDay: today };
      localStorage.setItem('activity_stats', JSON.stringify(next));
      return next;
    });
  };

  const toggleIbadah = (dateKey, itemKey) => {
    setIbadahLog((prev) => {
      const dayObj = prev[dateKey] || {};
      const next = { ...prev, [dateKey]: { ...dayObj, [itemKey]: !dayObj[itemKey] } };
      localStorage.setItem('ibadah_log', JSON.stringify(next));
      return next;
    });
  };

  const filteredSurahs = useMemo(() => {
    let list = surahs.filter((s) => {
      const q = searchQuery.trim();
      if (!q) return true;
      return s.name.includes(q) || (s.englishName && s.englishName.toLowerCase().includes(q.toLowerCase())) || String(s.id) === q;
    });
    if (revelationFilter === 'meccan') list = list.filter((s) => s.makkia === 1 || s.revelationType === 'Meccan');
    else if (revelationFilter === 'medinan') list = list.filter((s) => s.makkia === 0 || s.revelationType === 'Medinan');
    if (activeSection === 'surahs' && playbackPreference === 'offline') list = list.filter((s) => downloadedSurahIds.includes(s.id));
    if (surahSort === 'ayahs-desc') list = [...list].sort((a, b) => (b.numberOfAyahs || 0) - (a.numberOfAyahs || 0));
    else if (surahSort === 'ayahs-asc') list = [...list].sort((a, b) => (a.numberOfAyahs || 0) - (b.numberOfAyahs || 0));
    return list;
  }, [surahs, searchQuery, revelationFilter, surahSort, activeSection, playbackPreference, downloadedSurahIds]);

  const hifzPlans = JSON.parse(localStorage.getItem('hifz_plans') || '[]');
  const memorizedTotal = hifzPlans.reduce((sum, p) => sum + (p.memorized?.length || 0), 0);
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayIbadah = ibadahLog[todayKey] || {};
  const prayersLoggedToday = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].filter((k) => todayIbadah[k]).length;

  useEffect(() => {
    hideSplashScreen();
  }, []);

  useEffect(() => {
    if (!isNativePlatform() || loading || showLaunchSplash || showOnboarding) return undefined;
    try {
      if (localStorage.getItem('location_prompted_v1')) return undefined;
    } catch {
      return undefined;
    }
    const tId = setTimeout(() => {
      setLocationPromptOpen(true);
    }, 350);
    return () => clearTimeout(tId);
  }, [loading, showLaunchSplash, showOnboarding]);

  useEffect(() => {
    if (loading) return;
    trackAppUserPresence({ user, city }).catch(() => {});
  }, [user, city, loading]);

  const isActiveAyahFav =
    activeAyah &&
    readingSurah &&
    favoriteAyahs.some((a) => a.surahId === readingSurah.id && a.ayahNumber === activeAyah.numberInSurah);

  const navigateActiveAyah = (delta) => {
    if (!surahText?.ayahs?.length) return;
    const currentIdx = activeAyah ? surahText.ayahs.findIndex((a) => a.numberInSurah === activeAyah.numberInSurah) : 0;
    const nextIdx = Math.max(0, Math.min(surahText.ayahs.length - 1, currentIdx + delta));
    const targetAyah = surahText.ayahs[nextIdx];
    if (targetAyah) {
      saveBookmark(targetAyah);
      scrollToAyah(targetAyah.numberInSurah);
      if (tafsirModalOpen && readingSurah) {
        fetchTafsir(readingSurah.id, targetAyah.numberInSurah, false);
      }
      if (repeatAyahRef.current && playingAyahKey && readingSurah) {
        playAyahAudio(readingSurah.id, targetAyah.numberInSurah, true);
      }
    }
  };

  const exportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      favorites,
      favoriteAyahs,
      bookmarks,
      notes,
      lastRead,
      khatmaPlan,
      completedKhatmaDays,
      hifzPlans,
      ibadahLog,
      activityStats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quran_karim_backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('تم تصدير النسخة الاحتياطية بنجاح', 'success');
  };

  return (
    <>
      <LaunchSplash
        visible={showLaunchSplash || loading}
        loading={loading}
        progress={initProgress}
        onFinish={() => setShowLaunchSplash(false)}
      />
      {!loading && isNativeApp && showOnboarding ? (
        <Onboarding
          onComplete={() => {
            localStorage.setItem('onboardingCompleted', 'true');
            setShowOnboarding(false);
          }}
        />
      ) : !loading ? (
        <div className="app-shell">
      <header className="app-header">
        <div className="app-header-right">
          <button type="button" className="header-icon-btn" onClick={() => setDrawerOpen(true)} aria-label="فتح القائمة">
            <Menu size={22} />
          </button>
          <div className="header-logo-wrap" onClick={() => setActiveSection('home')}>
            <div className="header-logo-badge"><BookOpen size={20} /></div>
            <div>
              <h1>{t(language, 'appName')}</h1>
              <span>{t(language, 'appSub')}</span>
            </div>
          </div>
        </div>

        <div className="app-header-actions">
          {!isNativeApp && (
            <a
              href="/QuranKarim.apk"
              download="QuranKarim.apk"
              className="header-apk-pill"
              title="تحميل وتثبيت تطبيق الأندرويد (APK)"
            >
              <DownloadCloud size={16} />
              <span>تحميل APK</span>
            </a>
          )}
          <button type="button" className="header-icon-btn" onClick={() => setActiveSection('search')} aria-label="البحث">
            <Search size={19} />
          </button>
          <button type="button" className="header-icon-btn" onClick={() => setActiveSection('notifications')} aria-label="التنبيهات">
            <Bell size={19} />
          </button>
          <button
            type="button"
            className="header-icon-btn"
            onClick={() => setThemeMode(effectiveTheme === 'dark' ? 'light' : 'dark')}
            aria-label="المظهر"
          >
            {effectiveTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </header>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeSection={activeSection}
        onNavigate={(sec) => setActiveSection(sec)}
        user={user}
        onLogin={login}
        onLogout={logout}
      />

      <main className={`main-shell ${currentSurah ? 'with-player' : ''}`}>
        <UpdateAndBroadcastOverlay
          updateInfo={updateInfo}
          onDismissUpdate={() => {
            if (updateInfo?.versionCode) {
              dismissUpdateForSession(updateInfo.versionCode);
            }
            setUpdateInfo(null);
          }}
          announcement={remoteAnnouncement}
          onDismissAnnouncement={() => {
            if (remoteAnnouncement?.id) markBroadcastSeen(remoteAnnouncement.id);
            setRemoteAnnouncement(null);
          }}
          onNavigate={(sec) => setActiveSection(sec)}
        />
        <div key={activeSection} className="section-window-stage">
        {activeSection === 'home' && (
          <HomeView
            language={language}
            city={city}
            hijriDateStr={hijriDateStr}
            hijriDay={hijriDay}
            prayerTimes={prayerTimes}
            nextPrayerInfo={nextPrayerInfo}
            currentPrayerKey={currentPrayerKey}
            lastRead={currentRiwayaLastRead}
            surahs={surahs}
            onDetectLocation={detectLocation}
            dailyStats={{
              pagesReadToday: activityStats.pagesToday || 0,
              ayahsMemorized: memorizedTotal,
              adhkarToday: activityStats.adhkarToday || 0,
              prayersLoggedToday,
              totalReadingDays: activityStats.readingDays?.length || 0,
            }}
            challengeCompleted={challengeCompleted}
            onCompleteChallenge={() => {
              setChallengeCompleted(true);
              confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#047857', '#c89b3c', '#ffffff'] });
              notify('تقبل الله طاعتك!', 'success');
            }}
            onNavigate={(sec) => setActiveSection(sec)}
            onOpenReading={(s) => openReadingMode(s, currentRiwayaLastRead?.surahId === s?.id ? currentRiwayaLastRead.ayahNumber : null)}
            onListenVerse={(v) => playAyahAudio(v.surahId, v.ayahNumber)}
            onShareText={shareTextContent}
            onFavoriteVerse={(v) => toggleFavoriteAyah({ id: v.surahId, name: v.surahName }, v)}
            onOpenSite={() => openExternalUrl(APP_SITE_URL)}
          />
        )}

        {(activeSection === 'mushaf' || activeSection === 'surahs') && (
          <div className="section-page">
            <div className="card section-hero-mini">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div className="section-title-row" style={{ marginBottom: 0 }}>
                  <BookOpen size={24} color="var(--primary)" />
                  <h2>{activeSection === 'surahs' ? 'الاستماع للقرآن والتحميل' : 'القرآن الكريم (114 سورة)'}</h2>
                </div>
                <button
                  type="button"
                  className="riwaya-active-pill-btn"
                  onClick={() => setActiveSection('settings')}
                  title="تغيير الرواية من الإعدادات"
                >
                  <span>{getRiwayaById(riwayaId).nameAr}</span>
                  <small>• تغيير</small>
                </button>
              </div>
              {currentRiwayaLastRead && (
                <button
                  type="button"
                  className="resume-inline-btn"
                  onClick={() => openReadingMode(surahs.find((s) => s.id === currentRiwayaLastRead.surahId) || surahs[0], currentRiwayaLastRead.ayahNumber)}
                >
                  <Bookmark size={16} />
                  <span>متابعة القراءة ({getRiwayaById(riwayaId).shortName}): سورة {currentRiwayaLastRead.surahName} (آية {currentRiwayaLastRead.ayahNumber})</span>
                </button>
              )}

              <div className="surahs-toolbar">
                <div className="search-input-wrap">
                  <Search size={17} className="search-input-icon" />
                  <ImeInput type="text" placeholder="ابحث باسم السورة أو رقمها..." value={searchQuery} onChange={(val) => setSearchQuery(val)} />
                </div>
                <div className="surahs-filter-row custom-pills-toolbar">
                  <div className="surah-pill-group">
                    {[
                      { id: 'all', label: 'الكل (114)' },
                      { id: 'meccan', label: 'المكية' },
                      { id: 'medinan', label: 'المدنية' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`surah-filter-pill ${revelationFilter === item.id ? 'active' : ''}`}
                        onClick={() => setRevelationFilter(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div className="surah-pill-group">
                    {[
                      { id: 'order', label: 'المصحف' },
                      { id: 'ayahs-desc', label: 'الأطول' },
                      { id: 'ayahs-asc', label: 'الأقصر' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`surah-filter-pill ${surahSort === item.id ? 'active' : ''}`}
                        onClick={() => setSurahSort(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="surah-filter-pill"
                      onClick={() => setActiveSection('downloads')}
                    >
                      <DownloadCloud size={14} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '4px' }} />
                      التنزيلات ({downloadedEntries.length})
                    </button>
                    <button
                      type="button"
                      className="view-toggle-btn"
                      onClick={() => setSurahViewMode(surahViewMode === 'grid' ? 'list' : 'grid')}
                      aria-label="تبديل العرض"
                    >
                      {surahViewMode === 'grid' ? <List size={18} /> : <LayoutGrid size={18} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {activeSection === 'surahs' && (
              <BatchDownloader
                reciters={compatibleReciters}
                selectedReciter={selectedReciter}
                onSelectReciter={setSelectedReciter}
                totalSurahs={surahs.length}
                downloadedIds={downloadedSurahIds}
                batchState={batchState}
                onStartBatch={startBatchDownload}
                onPauseBatch={pauseBatchDownload}
                onCancelBatch={cancelBatchDownload}
                onDeleteReciterFolder={handleDeleteReciterFolder}
                playbackPreference={playbackPreference}
                onChangePreference={handleChangePreference}
              />
            )}

            {activeSection === 'surahs' && playbackPreference === 'offline' && filteredSurahs.length === 0 ? (
              <div className="card empty-state-card">
                <WifiOff size={40} color="var(--primary)" />
                <h3>لا توجد سور محملة لهذا القارئ بعد</h3>
                <p>يمكنك تحميل جميع السور دفعة واحدة من الأعلى أو التبديل إلى الاستماع أونلاين</p>
                <button type="button" className="login-btn" onClick={() => handleChangePreference('online')}>
                  الانتقال إلى الاستماع أونلاين
                </button>
              </div>
            ) : (
              <div className={`surahs-grid ${surahViewMode === 'list' ? 'list-mode' : ''}`}>
                {filteredSurahs.map((surah) => {
                  const isDownloaded = downloadedSurahIds.includes(surah.id);
                  const isFav = favorites.includes(surah.id);
                  const isMeccan = surah.makkia === 1 || surah.revelationType === 'Meccan';
                  const savedMarkAyah = pinnedMarks[surah.id] || (currentRiwayaLastRead?.surahId === surah.id ? currentRiwayaLastRead.ayahNumber : null);
                  return (
                    <div key={surah.id} className="card surah-card">
                      <div className="surah-info" onClick={() => openReadingMode(surah, savedMarkAyah)} style={{ cursor: 'pointer' }}>
                        <div className="surah-number">{surah.id}</div>
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                          <div className="surah-name">{surah.name}</div>
                          <div className="surah-meta-sub">
                            <span>{surah.englishName}</span>
                            <span>•</span>
                            <span>{isMeccan ? 'مكية' : 'مدنية'}</span>
                            {surah.numberOfAyahs && <><span>•</span><span>{surah.numberOfAyahs} آية</span></>}
                          </div>
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
                            {isDownloaded && <span className="offline-badge-mini"><CheckCircle size={11} /> محملة • بدون إنترنت</span>}
                            {savedMarkAyah && (
                              <button
                                type="button"
                                className="bookmark-jump-pill"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openReadingMode(surah, savedMarkAyah);
                                }}
                                title="الانتقال مباشرة لموضع القراءة المحفوظ"
                              >
                                <Bookmark size={11} fill="currentColor" />
                                <span>موضعك: آية {savedMarkAyah}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="surah-actions">
                        <button type="button" className={`action-btn favorite ${isFav ? 'active' : ''}`} onClick={() => toggleFavorite(surah.id)}>
                          <Heart size={17} fill={isFav ? '#ef4444' : 'none'} />
                        </button>
                        <button type="button" className="action-btn" onClick={() => openReadingMode(surah)}>
                          <BookOpen size={17} />
                        </button>
                        <button type="button" className="action-btn" onClick={() => playSurah(surah)}>
                          {currentSurah?.id === surah.id && isPlaying ? <Pause size={17} /> : <Play size={17} />}
                        </button>
                        <button type="button" className={`action-btn ${isDownloaded ? 'downloaded' : ''}`} onClick={() => downloadSurah(surah)}>
                          {isDownloaded ? <CheckCircle size={17} /> : <Download size={17} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {(activeSection === 'favorites' || activeSection === 'bookmarks') && (
          <FavoritesView
            initialTab={activeSection === 'bookmarks' ? 'bookmarks' : 'surahs'}
            surahs={surahs}
            favoriteSurahIds={favorites}
            favoriteAyahs={favoriteAyahs}
            bookmarks={bookmarks}
            notes={notes}
            onSaveNote={({ title, body }) => {
              const next = [{ id: Date.now(), title, body, date: formatArabicDate(new Date()) }, ...notes];
              setNotes(next);
              localStorage.setItem('personal_notes', JSON.stringify(next));
              notify('تم حفظ الملاحظة بنجاح', 'success');
            }}
            onDeleteNote={(id) => {
              const next = notes.filter((n) => n.id !== id);
              setNotes(next);
              localStorage.setItem('personal_notes', JSON.stringify(next));
            }}
            onRemoveBookmark={(sId, aNum, bmRiwayaId) => {
              const next = bookmarks.filter(
                (b) => !(b.surahId === sId && b.ayahNumber === aNum && (!bmRiwayaId || b.riwayaId === bmRiwayaId))
              );
              setBookmarks(next);
              localStorage.setItem('reading_bookmarks', JSON.stringify(next));
            }}
            onToggleFavoriteSurah={toggleFavorite}
            onRemoveFavoriteAyah={removeFavoriteAyah}
            onOpenSurah={(s, ayahNum, bmRiwayaId) => {
              if (bmRiwayaId && bmRiwayaId !== riwayaId) {
                const def = getRiwayaById(bmRiwayaId);
                setRiwayaId(def.id);
                setStoredRiwayaId(def.id);
                openReadingMode(s, ayahNum, def.id);
                return;
              }
              openReadingMode(s, ayahNum);
            }}
            onPlaySurah={(s) => playSurah(s)}
          />
        )}

        {activeSection === 'tafsir' && (
          <div className="section-page">
            <div className="card section-hero-mini">
              <div className="section-title-row">
                <BookText size={24} color="var(--primary)" />
                <h2>تفسير القرآن الكريم</h2>
              </div>
              <p>التفسير الميسر للآيات الكريمة من مصدر موثوق</p>
            </div>
            <div className="card tafsir-controls">
              <div className="grid-2">
                <div>
                  <label className="label">اختر السورة</label>
                  <button
                    type="button"
                    className="themed-picker-trigger"
                    onClick={() => setTafsirSurahPickerOpen(true)}
                  >
                    <span>
                      {(() => {
                        const found = surahs.find((s) => s.id === Number(tafsirSurahId));
                        return found ? `${found.id}. ${found.name}` : 'اختر السورة';
                      })()}
                    </span>
                    <ChevronDown size={18} />
                  </button>
                  <SurahPickerModal
                    open={tafsirSurahPickerOpen}
                    onClose={() => setTafsirSurahPickerOpen(false)}
                    surahs={surahs}
                    selectedSurahId={tafsirSurahId}
                    onSelect={(s) => {
                      setTafsirSurahId(s.id);
                      setTafsirAyahId(1);
                    }}
                    title="اختر السورة للتفسير"
                  />
                </div>
                <div>
                  <label className="label">رقم الآية</label>
                  <input type="number" min="1" value={tafsirAyahId} onChange={(e) => setTafsirAyahId(Math.max(1, parseInt(e.target.value, 10) || 1))} />
                </div>
              </div>
              <div className="tafsir-nav-btns">
                <button type="button" className="login-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => fetchTafsir(tafsirSurahId, tafsirAyahId, true)}>عرض التفسير</button>
                <button type="button" className="setting-action-pill" onClick={() => { const p = Math.max(1, tafsirAyahId - 1); setTafsirAyahId(p); fetchTafsir(tafsirSurahId, p, true); }}>السابقة</button>
                <button type="button" className="setting-action-pill" onClick={() => { const n = tafsirAyahId + 1; setTafsirAyahId(n); fetchTafsir(tafsirSurahId, n, true); }}>التالية</button>
              </div>
            </div>
            {tafsirLoading ? (
              <div className="card empty-state-card"><Loader2 className="animate-spin" size={32} color="var(--primary)" /><p>جاري جلب التفسير...</p></div>
            ) : independentTafsir && (
              <div className="card tafsir-results">
                <h1>{independentTafsir.sura} - آية {independentTafsir.aya}</h1>
                <p className="original-ayah-large">{independentTafsir.arabic_text}</p>
                <div className="tafsir-main">
                  <h3>التفسير الميسر</h3>
                  <p>{independentTafsir.translation}</p>
                  <small className="tafsir-source-note">المصدر: التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف (QuranEnc)</small>
                  <button
                    type="button"
                    className="resume-inline-btn"
                    style={{ marginTop: '0.75rem', marginBottom: 0 }}
                    onClick={() => {
                      setAiInitialPrompt(`اشرح لي هذه الآية: «${independentTafsir.arabic_text}» (من سورة ${independentTafsir.sura} الآية ${independentTafsir.aya}) مع بيان الدروس المستفادة وشرح المفردات.`);
                      setActiveSection('ai-assistant');
                    }}
                  >
                    <Bot size={16} />
                    <span>شرح وتدبّر الآية عبر المساعد الإسلامي الذكي</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeSection === 'search' && (
          <QuranSearchView surahs={surahs} riwayaId={riwayaId} onOpenSurah={(s, ayahNum) => openReadingMode(s, ayahNum)} onPlaySurah={(s) => playSurah(s)} />
        )}

        {activeSection === 'khatma' && (
          <div className="section-page">
            <div className="card section-hero-mini">
              <div className="section-title-row">
                <BookCheck size={24} color="var(--primary)" />
                <h2>خطة ختم القرآن الكريم</h2>
              </div>
              <p>اختر مدة الختمة (7 أو 15 أو 30 يوماً أو مخصصة) وتابع إنجازك اليومي</p>
            </div>
            {!khatmaPlan ? (
              <div className="card">
                <div className="categories-scroll" style={{ marginBottom: '0.85rem' }}>
                  {[7, 15, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`cat-btn ${khatmaInputs.days === d ? 'active' : ''}`}
                      onClick={() => {
                        const updated = { ...khatmaInputs, days: d };
                        setKhatmaInputs(updated);
                        calculateKhatmaPlan(updated);
                      }}
                    >
                      ختم في {d} يوماً
                    </button>
                  ))}
                </div>
                <div className="hifz-grid-inputs">
                  <div>
                    <label className="label">عدد الختمات</label>
                    <input type="number" min="1" value={khatmaInputs.khatmas} onChange={(e) => setKhatmaInputs({ ...khatmaInputs, khatmas: parseInt(e.target.value, 10) || 1 })} />
                  </div>
                  <div className="hifz-row-3">
                    <div><label className="label">الأيام</label><input type="number" min="1" max="365" value={khatmaInputs.days} onChange={(e) => setKhatmaInputs({ ...khatmaInputs, days: parseInt(e.target.value, 10) || 30 })} /></div>
                    <div><label className="label">الجلسات</label><input type="number" min="1" max="20" value={khatmaInputs.sessions} onChange={(e) => setKhatmaInputs({ ...khatmaInputs, sessions: parseInt(e.target.value, 10) || 5 })} /></div>
                    <div><label className="label">التذكير</label><input type="time" value={khatmaInputs.reminderTime} onChange={(e) => setKhatmaInputs({ ...khatmaInputs, reminderTime: e.target.value })} /></div>
                  </div>
                  <button type="button" className="login-btn w-full" style={{ justifyContent: 'center' }} onClick={() => calculateKhatmaPlan(khatmaInputs)}>
                    ابدأ خطة الختمة
                  </button>
                </div>
              </div>
            ) : (() => {
              const pct = Math.min(100, Math.round((completedKhatmaDays.length / khatmaPlan.days) * 100));
              const remainingDays = Math.max(0, khatmaPlan.days - completedKhatmaDays.length);
              const remainingPages = remainingDays * khatmaPlan.totalPagesPerDay;
              return (
                <>
                  <div className="card">
                    <div className="hifz-active-head">
                      <div>
                        <h3>خطتك الحالية ({khatmaPlan.days} يوماً)</h3>
                        <p>الورد اليومي: <b>{khatmaPlan.totalPagesPerDay}</b> صفحة ({khatmaPlan.pagesPerSession} صفحة/جلسة)</p>
                      </div>
                      <button type="button" className="batch-delete-btn" onClick={resetKhatmaPlan}><X size={18} /></button>
                    </div>
                    <div className="stats-mini-row" style={{ marginTop: '1rem' }}>
                      <div className="stat-mini-box"><strong>{completedKhatmaDays.length}</strong><span>منجز</span></div>
                      <div className="stat-mini-box"><strong>{remainingDays}</strong><span>أيام متبقية</span></div>
                      <div className="stat-mini-box"><strong>{remainingPages}</strong><span>صفحة متبقية</span></div>
                    </div>
                    <div className="home-progress-track" style={{ marginTop: '1rem' }}>
                      <div className="home-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    {khatmaPlan.reminderTime && (
                      <div className="khatma-reminder-note"><Bell size={15} /><span>تذكير يومي: {khatmaPlan.reminderTime}</span></div>
                    )}
                  </div>
                  <div className="khatma-days-grid">
                    {Array.from({ length: khatmaPlan.days }).map((_, idx) => {
                      const day = idx + 1;
                      const isDone = completedKhatmaDays.includes(day);
                      return (
                        <button key={day} type="button" className={`khatma-day-cell ${isDone ? 'done' : ''}`} onClick={() => toggleKhatmaDay(day)}>
                          <span>يوم {day}</span>
                          {isDone ? <CheckCircle size={18} /> : <Clock size={18} style={{ opacity: 0.5 }} />}
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {activeSection === 'hifz' && (
          <HifzPlannerView surahs={surahs} riwayaId={riwayaId} onOpenSurah={(s, ayahNum) => openReadingMode(s, ayahNum)} onPlayAyah={playAyahAudio} notify={notify} />
        )}

        {(activeSection === 'journey' || activeSection === 'stats') && (
          <JourneyStatsView
            mode={activeSection}
            activityStats={activityStats}
            khatmaPlan={khatmaPlan}
            completedKhatmaDays={completedKhatmaDays}
            hifzPlansCount={hifzPlans.length}
            memorizedAyahsTotal={memorizedTotal}
            favoritesCount={favorites.length}
            favoriteAyahsCount={favoriteAyahs.length}
          />
        )}

        {activeSection === 'adhkar' && (
          <div className="section-page">
            <div className="card section-hero-mini">
              <div className="section-title-row">
                <Sparkles size={24} color="var(--primary)" />
                <h2>الأذكار والأدعية</h2>
              </div>
              <p>أذكار الصباح والمساء والنوم والاستيقاظ وبعد الصلاة والدخول والخروج والأدعية الموثقة</p>
            </div>
            <div className="categories-scroll">
              {Object.keys(adhkar).map((cat) => (
                <button key={cat} type="button" className={`cat-btn ${selectedAdhkarCategory === cat ? 'active' : ''}`} onClick={() => setSelectedAdhkarCategory(cat)}>
                  {cat}
                </button>
              ))}
            </div>
            <div className="adhkar-grid">
              {(adhkar[selectedAdhkarCategory] || []).map((zikr, idx) => {
                const maxCount = parseInt(zikr.count, 10) || 1;
                const key = `${selectedAdhkarCategory}_${idx}`;
                const remaining = adhkarCounts[key] !== undefined ? adhkarCounts[key] : maxCount;
                const isFinished = remaining === 0;
                const sourceText = zikr.ref || zikr.description || 'مصدر موثوق';
                return (
                  <div key={key} className={`card zikr-card ${isFinished ? 'zikr-done' : ''}`}>
                    <div className="zikr-content-box"><p>{zikr.content}</p></div>
                    <div className="zikr-meta-line">
                      <small className="zikr-src">{sourceText}</small>
                      <span>التكرار: {maxCount}</span>
                    </div>
                    <div className="zikr-controls-row">
                      <button type="button" className={`zikr-counter-btn ${isFinished ? 'done' : ''}`} onClick={() => handleZikrTap(key, maxCount)}>
                        {isFinished ? 'تم الذكر ✓' : `تسبيح (${remaining})`}
                      </button>
                      <button type="button" className="action-btn" onClick={() => setAdhkarCounts((p) => ({ ...p, [key]: maxCount }))}><RotateCcw size={16} /></button>
                      <button type="button" className="action-btn" onClick={() => shareTextContent({ title: selectedAdhkarCategory, text: `${zikr.content}\n(${sourceText})` })}><Share2 size={16} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeSection === 'tasbih' && (
          <TasbihView
            onAddTasbihCount={(delta) => {
              setActivityStats((prev) => {
                const next = { ...prev, totalTasbih: (prev.totalTasbih || 0) + delta };
                localStorage.setItem('activity_stats', JSON.stringify(next));
                return next;
              });
            }}
          />
        )}

        {activeSection === 'ibadah' && <IbadahTrackerView ibadahLog={ibadahLog} onToggleIbadah={toggleIbadah} />}

        {activeSection === 'prayers' && (
          <div className="section-page">
            <div className="card section-hero-mini">
              <div className="section-title-row"><Clock size={24} color="var(--primary)" /><h2>مواقيت الصلاة</h2></div>
              <p>{formatArabicDate(new Date(), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} • {hijriDateStr}</p>
            </div>
            <div className="card">
              <label className="label">المدينة وطريقة الحساب</label>
              <div className="city-input-group">
                <ImeInput list="moroccan-cities" type="text" value={city} onChange={(val) => setCity(val)} placeholder="ابحث عن مدينة" />
                <datalist id="moroccan-cities">{MOROCCAN_CITIES.map((c) => <option key={c} value={c} />)}</datalist>
                <button type="button" className="login-btn" onClick={() => fetchPrayerTimes(city, prayerMethod, true)}>تحديث</button>
                <button type="button" className="action-btn" onClick={detectLocation} style={{ background: 'var(--primary)', color: '#fff', padding: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', borderRadius: '12px' }} title="تحديد الموقع عبر GPS">
                  <MapPin size={18} />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>GPS</span>
                </button>
              </div>
              <div className="pill-choice-row" style={{ marginTop: '0.7rem' }}>
                {MOROCCAN_CITIES.slice(0, 14).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`surah-filter-pill ${city === c ? 'active' : ''}`}
                    onClick={() => fetchPrayerTimes(c, prayerMethod, true)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="pill-choice-row" style={{ marginTop: '0.85rem' }}>
                {[
                  { id: 3, name: 'رابطة العالم الإسلامي' },
                  { id: 4, name: 'أم القرى' },
                  { id: 5, name: 'الهيئة المصرية' },
                  { id: 2, name: 'ISNA' },
                  { id: 1, name: 'كراتشي' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`surah-filter-pill ${prayerMethod === m.id ? 'active' : ''}`}
                    onClick={() => {
                      setPrayerMethod(m.id);
                      fetchPrayerTimes(city, m.id, true);
                    }}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="resume-inline-btn"
                style={{ marginTop: '0.75rem', marginBottom: 0 }}
                onClick={() => setActiveSection('notifications')}
              >
                <Bell size={16} />
                <span>تخصيص تنبيهات الصلوات الخمس (عند الوقت أو قبله بـ 5/10/15 د)</span>
              </button>
            </div>
            {prayerTimes && (
              <div className="prayer-grid">
                {[
                  { name: 'الفجر', key: 'Fajr', icon: <Sunrise size={22} /> },
                  { name: 'الشروق', key: 'Sunrise', icon: <Sun size={22} color="#eab308" /> },
                  { name: 'الظهر', key: 'Dhuhr', icon: <Sun size={22} /> },
                  { name: 'العصر', key: 'Asr', icon: <Sunset size={22} /> },
                  { name: 'المغرب', key: 'Maghrib', icon: <Sunset size={22} color="#f97316" /> },
                  { name: 'العشاء', key: 'Isha', icon: <MoonStar size={22} color="#6366f1" /> },
                ].map((p) => (
                  <div key={p.key} className={`card prayer-card ${nextPrayerInfo.key === p.key ? 'next-prayer-highlight' : ''}`}>
                    <div className="p-icon">{p.icon}</div>
                    <div className="p-name">{p.name}</div>
                    <div className="p-time">{String(prayerTimes[p.key] || '').split(' ')[0]}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeSection === 'qibla' && <QiblaView city={city} notify={notify} />}
        {activeSection === 'tajwid' && <TajwidView />}
        {activeSection === 'learn-prayer' && <LearnPrayerView />}
        {activeSection === 'hadiths' && <HadithsView onShareText={shareTextContent} />}
        {activeSection === 'prophets' && <ProphetsStoriesView />}
        {activeSection === 'names99' && <Names99View />}
        {activeSection === 'quiz' && <IslamicQuizView />}
        {activeSection === 'calendar' && <HijriCalendarView hijriDateStr={hijriDateStr} notify={notify} />}
        {activeSection === 'ramadan' && <RamadanModeView prayerTimes={prayerTimes} onNavigate={(sec) => setActiveSection(sec)} />}
        {activeSection === 'challenges' && (
          <DailyChallengesView
            hijriDay={hijriDay}
            challengeCompleted={challengeCompleted}
            onCompleteDaily={() => {
              setChallengeCompleted(true);
              confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#047857', '#c89b3c', '#ffffff'] });
              notify('تقبل الله طاعتك!', 'success');
            }}
          />
        )}

        {activeSection === 'notifications' && (
          <NotificationCenterView
            prefs={notifPrefs}
            onUpdatePrefs={handleUpdateNotifPrefs}
            prayerTimes={prayerTimes}
            city={city}
            language={language}
            onNavigate={(sec) => setActiveSection(sec)}
          />
        )}

        {activeSection === 'ai-assistant' && (
          <IslamicAssistantView
            surahs={surahs}
            user={user}
            notify={notify}
            initialPrompt={aiInitialPrompt}
            onClearInitialPrompt={() => setAiInitialPrompt('')}
            onNavigate={(sec) => setActiveSection(sec)}
            appContext={{
              city,
              prayerMethod,
              prayerTimes,
              nextPrayerInfo,
              currentPrayerKey,
              hijriDateStr,
              hijriDay,
              lastRead,
              selectedReciter,
              khatmaPlan,
              completedKhatmaDays,
              adhkar,
            }}
          />
        )}

        {activeSection === 'downloads' && (
          <DownloadsManagerView
            downloadedEntries={downloadedEntries}
            downloadQueue={downloadQueue}
            downloadSettings={downloadSettings}
            onUpdateDownloadSettings={handleUpdateDownloadSettings}
            onPlayDownloadedEntry={(entry) => {
              const s = surahs.find((x) => x.id === Number(entry.surahId)) || {
                id: entry.surahId,
                name: entry.surahName,
              };
              const r = reciters.find((x) => Number(x.id) === Number(entry.reciterId)) || {
                id: entry.reciterId,
                name: entry.reciterName,
                moshaf: [{ server: '' }],
              };
              playSurah(s, r);
            }}
            onPauseQueueItem={(key) => {
              setDownloadQueue((prev) => prev.map((q) => (q.key === key ? { ...q, status: 'paused' } : q)));
            }}
            onResumeQueueItem={(key) => {
              const item = downloadQueue.find((q) => q.key === key);
              if (item) enqueueAndRunDownload({ surah: item.surah, reciter: item.reciter, url: item.url, silent: false });
            }}
            onCancelQueueItem={(key) => {
              setDownloadQueue((prev) => prev.filter((q) => q.key !== key));
            }}
            onRetryQueueItem={(key) => {
              const item = downloadQueue.find((q) => q.key === key);
              if (item) enqueueAndRunDownload({ surah: item.surah, reciter: item.reciter, url: item.url, silent: false });
            }}
            onDeleteEntry={async (entry) => {
              const nextMeta = await removeDownloadedEntry(entry);
              setDownloadedEntries(nextMeta);
              if (Number(selectedReciter?.id) === Number(entry.reciterId)) {
                setDownloadedSurahIds((prev) => prev.filter((id) => id !== Number(entry.surahId)));
              }
              notify(`تم حذف سورة ${entry.surahName}`, 'success');
            }}
            onDeleteReciterAll={async (rec) => {
              await handleDeleteReciterFolder(rec);
            }}
            onDeleteAllDownloads={async () => {
              await clearAllOfflineDownloads();
              setDownloadedEntries([]);
              setDownloadedSurahIds([]);
              notify('تم حذف جميع التنزيلات من الهاتف', 'success');
            }}
            onOpenBatterySettings={() => {
              if (window.QuranAndroidSystem?.openAppBatterySettings) {
                window.QuranAndroidSystem.openAppBatterySettings();
              } else {
                notify('متاح داخل تطبيق الأندرويد (APK)', 'info');
              }
            }}
          />
        )}

        {activeSection === 'settings' && (
          <SettingsView
            themeMode={themeMode}
            setThemeMode={setThemeMode}
            readingFontSize={readingFontSize}
            setReadingFontSize={setReadingFontSize}
            readingFontFamily={readingFontFamily}
            setReadingFontFamily={setReadingFontFamily}
            readingLineHeight={readingLineHeight}
            setReadingLineHeight={setReadingLineHeight}
            readingContrast={readingContrast}
            setReadingContrast={setReadingContrast}
            readingTheme={readingTheme}
            setReadingTheme={setReadingTheme}
            activeRiwayaId={riwayaId}
            onSelectRiwaya={handleSelectRiwaya}
            language={language}
            setLanguage={setLanguage}
            prayerMethod={prayerMethod}
            setPrayerMethod={(m) => { setPrayerMethod(m); fetchPrayerTimes(city, m, true); }}
            notificationsEnabled={notificationsEnabled}
            setNotificationsEnabled={setNotificationsEnabled}
            onOpenNotificationCenter={() => setActiveSection('notifications')}
            playbackPreference={playbackPreference}
            onChangePreference={handleChangePreference}
            onReplayOnboarding={() => setShowOnboarding(true)}
            onClearCache={() => {
              Object.keys(localStorage).forEach((k) => { if (k.startsWith('cached_surah_')) localStorage.removeItem(k); });
              notify('تم مسح الذاكرة المؤقتة بنجاح', 'success');
            }}
            onExportBackup={exportBackup}
            cloudSyncStatus={cloudSyncStatus}
            onSyncCloudNow={async () => {
              if (!user) return;
              if (navigator.onLine === false) {
                notify('أنت غير متصل بالإنترنت حالياً — تم حفظ بياناتك محلياً وستُرفع تلقائياً فور الاتصال.', 'info');
                return;
              }
              notify('جاري مزامنة بياناتك مع السحابة...', 'info');
              await fetchUserData(user);
              notify('تمت المزامنة السحابية بنجاح ✓', 'success');
            }}
            user={user}
            notify={notify}
          />
        )}

        {(activeSection === 'about' || activeSection === 'contact') && (
          <div className="section-page">
            <div className="card" style={{ textAlign: 'center', padding: '1.75rem 1.25rem' }}>
              <div className="home-dev-avatar" style={{ width: '84px', height: '84px', fontSize: '1.9rem', margin: '0 auto 0.9rem' }}>HA</div>
              <h1 style={{ color: 'var(--primary)', fontSize: '1.65rem', marginBottom: '0.25rem' }}>Hamza Amirni • حمزة اعمرني</h1>
              <h2 style={{ fontSize: '0.96rem', color: 'var(--text-muted)', marginBottom: '1.15rem' }}>مطور ومبرمج برمجيات إسلامية • الإصدار {CURRENT_APK_VERSION_NAME}</h2>
              <p style={{ lineHeight: '1.8', maxWidth: '680px', margin: '0 auto 1rem', fontSize: '0.96rem' }}>
                أنا شاب مسلم أحب التقنية وأسعى إلى توظيفها في خدمة ديني وأمتي، من خلال تطوير تطبيقات وحلول رقمية تساعد المستخدمين على قراءة القرآن الكريم والتعلم والاستفادة من المحتوى الإسلامي.
              </p>
              <p style={{ background: 'var(--primary-light)', padding: '0.9rem', borderRadius: '12px', fontSize: '0.92rem' }}>
                🤲 لا تنسوني ووالدي من دعوة صالحة بظهر الغيب، أن يرحمنا الله ويغفر لنا ويجعل هذا العمل صدقة جارية لنا.
              </p>
              <div className="app-site-banner">
                <div className="app-site-info">
                  <Globe size={22} color="var(--primary)" />
                  <strong>متاح كتطبيق أندرويد (APK) وعلى الويب</strong>
                  <p>
                    {isNativeApp
                      ? 'يمكنك استخدام التطبيق على هاتفك أو الدخول مباشرة عبر الموقع الرسمي:'
                      : 'قم بتحميل تطبيق القرآن الكريم للأندرويد (APK) للاستماع بدون إنترنت والمواقيت والتنبيهات:'}
                  </p>
                </div>
                {isNativeApp ? (
                  <button type="button" className="login-btn app-site-btn" onClick={() => openExternalUrl(APP_SITE_URL)}>
                    <Globe size={17} /><span>qurankarimapp.netlify.app</span>
                  </button>
                ) : (
                  <a
                    href="/QuranKarim.apk"
                    download="QuranKarim.apk"
                    className="login-btn app-site-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    <DownloadCloud size={17} />
                    <span>تحميل تطبيق الأندرويد (APK)</span>
                  </a>
                )}
              </div>
              <div className="social-grid" style={{ marginTop: '1.5rem' }}>
                {SOCIAL_LINKS.map((link, idx) => (
                  <a
                    key={idx}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="social-link"
                    onClick={(e) => { if (isNativePlatform()) { e.preventDefault(); openExternalUrl(link.url); } }}
                  >
                    {link.icon} {link.name}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* Immersive Reading Room */}
      <AnimatePresence>
        {readingSurah && (
          <MotionDiv className={`reading-room-overlay theme-${readingTheme}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="reading-room-header">
              <div className="rr-controls-left">
                <button type="button" className="icon-btn-rr" onClick={() => setReadingSurah(null)} title="خروج"><X size={22} /></button>
                <div className="rr-title-box">
                  <h2>{readingSurah.name}</h2>
                  <div className="rr-meta-info">
                    <span className="rr-badge">{getRiwayaById(riwayaId).nameAr}</span>
                    <span className="rr-badge">{readingSurah.revelationType === 'Meccan' || readingSurah.makkia === 1 ? 'مكية' : 'مدنية'}</span>
                    {readingSurah.numberOfAyahs && <span className="rr-badge">{readingSurah.numberOfAyahs} آية</span>}
                    {surahText?.ayahs?.[0]?.page && <span className="rr-badge">ص {surahText.ayahs[0].page}</span>}
                  </div>
                </div>
              </div>
              <div className="rr-controls-right">
                {(pinnedMarks[readingSurah.id] || (currentRiwayaLastRead?.surahId === readingSurah.id && currentRiwayaLastRead.ayahNumber)) && (
                  <button
                    type="button"
                    className="bookmark-jump-pill"
                    onClick={() => {
                      const markNum = Number(pinnedMarks[readingSurah.id] || currentRiwayaLastRead?.ayahNumber);
                      const target = surahText?.ayahs?.find((a) => a.numberInSurah === markNum);
                      if (target) setActiveAyah(target);
                      scrollToAyah(markNum);
                      notify(`تم الانتقال مباشرة إلى الآية ${markNum} 🔖`, 'info');
                    }}
                    title="الانتقال الفوري لعلامة موضع القراءة"
                  >
                    <Bookmark size={13} fill="currentColor" />
                    <span>موضعي: آية {pinnedMarks[readingSurah.id] || currentRiwayaLastRead?.ayahNumber}</span>
                  </button>
                )}
                <div className="rr-header-audio-player">
                  <div className="rr-audio-main-controls">
                    <button
                      type="button"
                      className="rr-skip-btn"
                      onClick={() => {
                        if (hasNativeAudio()) window.QuranNativeAudio.seekTo(Math.max(0, audioCurrentTime - 10));
                        else audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
                      }}
                      title="تقديم للخلف 10 ثوانٍ"
                    >
                      <SkipForward size={16} />
                    </button>
                    <button type="button" className={`rr-play-btn ${currentSurah?.id === readingSurah.id && isPlaying ? 'playing' : ''}`} onClick={() => playSurah(readingSurah)}>
                      {currentSurah?.id === readingSurah.id && isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
                    </button>
                    <button
                      type="button"
                      className="rr-skip-btn"
                      onClick={() => {
                        if (hasNativeAudio()) window.QuranNativeAudio.seekTo(Math.min(audioDuration || 99999, audioCurrentTime + 10));
                        else audioRef.current.currentTime += 10;
                      }}
                      title="تقديم للأمام 10 ثوانٍ"
                    >
                      <SkipBack size={16} />
                    </button>
                    <button
                      type="button"
                      className={`rr-skip-btn ${repeatSurah ? 'active-repeat' : ''}`}
                      onClick={toggleRepeatSurah}
                      title="تكرار السورة تلقائياً"
                    >
                      <Repeat size={15} />
                    </button>
                  </div>
                </div>
                <button type="button" className="icon-btn-rr labeled" onClick={() => setFontPickerOpen(true)} title="تغيير الخط والرواية والحجم فوراً">
                  <Type size={16} />
                  <span>الخط والرواية</span>
                </button>
                <button type="button" className="icon-btn-rr" onClick={toggleSurahTranslation} title="إظهار/إخفاء الترجمة الفرنسية"><Languages size={18} /></button>
                <div className="font-control">
                  <span className="label-sm">الخط</span>
                  <input type="range" min="20" max="52" value={readingFontSize} onChange={(e) => setReadingFontSize(parseInt(e.target.value, 10))} />
                </div>
                <div className="theme-pills">
                  {['light', 'dark', 'sepia'].map((th) => (
                    <button key={th} type="button" className={`theme-pill ${readingTheme === th ? 'active' : ''} ${th}`} onClick={() => setReadingTheme(th)} />
                  ))}
                </div>
              </div>
            </div>

            <div className="reading-room-body">
              {readingLoading ? (
                <div className="loader-full"><Loader2 className="animate-spin" size={42} /><span>جاري تجهيز المصحف...</span></div>
              ) : (
                <div className="reading-room-layout">
                  <div className="rr-quick-bar">
                    <div className="rr-quick-strip" aria-label="تبديل الخط مباشرة">
                      <button
                        type="button"
                        className={`rr-quick-chip ${playingAyahKey.startsWith(`${readingSurah.id}:`) ? 'active' : ''}`}
                        onClick={() => {
                          if (playingAyahKey.startsWith(`${readingSurah.id}:`)) {
                            const activeNum = Number(playingAyahKey.split(':')[1] || 1);
                            playAyahAudio(readingSurah.id, activeNum, false, false);
                            return;
                          }
                          const startNum = activeAyah?.numberInSurah || surahText?.ayahs?.[0]?.numberInSurah || 1;
                          const targetObj = surahText?.ayahs?.find((a) => a.numberInSurah === startNum);
                          if (targetObj) setActiveAyah(targetObj);
                          scrollToAyah(startNum);
                          playAyahAudio(readingSurah.id, startNum, true, true);
                        }}
                      >
                        {playingAyahKey.startsWith(`${readingSurah.id}:`) ? '⏸ إيقاف التلاوة' : '▶ تلاوة بالتظليل'}
                      </button>
                      <button
                        type="button"
                        className="rr-quick-chip"
                        onClick={() => {
                          const speeds = [0.75, 1, 1.25, 1.5];
                          const idx = speeds.indexOf(playbackRate);
                          const nextRate = speeds[(idx + 1) % speeds.length];
                          setPlaybackRate(nextRate);
                          if (hasNativeAudio()) window.QuranNativeAudio.setRate(nextRate);
                          else audioRef.current.playbackRate = nextRate;
                          ayahAudioRef.current.playbackRate = nextRate;
                          notify(`سرعة التلاوة: ${nextRate}x`, 'info');
                        }}
                        title="تغيير سرعة التلاوة"
                      >
                        {playbackRate}x
                      </button>
                      {QURAN_FONTS.map((f) => {
                        const active = readingFontFamily === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            className={`rr-quick-chip ${active ? 'active' : ''}`}
                            onClick={() => {
                              setReadingFontFamily(f.id);
                              notify(`تم تغيير الخط إلى ${f.name} ✓`, 'success');
                            }}
                          >
                            {f.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="quran-text-container-premium" style={{ fontFamily: readingFontFamily }}>
                    <div
                      className={`quran-text-flow ${readingContrast === 'high' ? 'high-contrast' : ''}`}
                      style={{
                        fontSize: `${readingFontSize}px`,
                        lineHeight: readingLineHeight,
                        fontFamily: readingFontFamily,
                        '--quran-reading-font': readingFontFamily,
                      }}
                    >
                      {readingSurah.id !== 9 &&
                        !(readingSurah.id === 1 && /^(?:بِسۡ|بِسْ|بِسمِ)/.test(String(surahText?.ayahs?.[0]?.text || '').trim())) && (
                          <div className="basmala-premium">بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ</div>
                        )}
                      {surahText?.ayahs.map((ayah) => {
                        const isPinned = Number(pinnedMarks[readingSurah.id]) === ayah.numberInSurah;
                        const isBookmarked = isPinned || (currentRiwayaLastRead?.ayahNumber === ayah.numberInSurah && currentRiwayaLastRead?.surahId === readingSurah.id);
                        const isPlayingAyah = playingAyahKey === `${readingSurah.id}:${ayah.numberInSurah}`;
                        const isSelected = isPlayingAyah || activeAyah?.numberInSurah === ayah.numberInSurah;
                        const isFlashing = flashAyahNum === ayah.numberInSurah;
                        return (
                          <React.Fragment key={ayah.number}>
                            <span
                              data-ayah-num={ayah.numberInSurah}
                              className={`ayah-unit ${isBookmarked || isSelected ? 'active-verse' : ''} ${isPinned ? 'pinned-verse' : ''} ${isFlashing ? 'jump-flash' : ''}`}
                              onClick={() => saveBookmark(ayah)}
                            >
                              {isPinned && (
                                <Bookmark
                                  size={14}
                                  fill="#c89b3c"
                                  color="#c89b3c"
                                  style={{ display: 'inline', verticalAlign: 'middle', marginLeft: '4px' }}
                                />
                              )}
                              <span className="ayah-text-exact">{ayah.text}</span>{' '}
                              <span className="ayah-number-badge">{ayah.numberInSurah}</span>
                            </span>
                            {showTranslation && surahTranslation?.[ayah.numberInSurah] && (
                              <div className="ayah-translation-inline">{surahTranslation[ayah.numberInSurah]}</div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rr-surah-nav">
                    <button
                      type="button"
                      className="setting-action-pill"
                      disabled={readingSurah.id <= 1}
                      onClick={() => {
                        const prev = surahs.find((s) => s.id === readingSurah.id - 1);
                        if (prev) openReadingMode(prev);
                      }}
                    >
                      السورة السابقة
                    </button>
                    <button
                      type="button"
                      className="setting-action-pill"
                      disabled={readingSurah.id >= 114}
                      onClick={() => {
                        const next = surahs.find((s) => s.id === readingSurah.id + 1);
                        if (next) openReadingMode(next);
                      }}
                    >
                      السورة التالية
                    </button>
                  </div>

                  <AnimatePresence>
                    {fontPickerOpen && (
                      <MotionDiv
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="tafsir-modal-overlay"
                        onClick={() => setFontPickerOpen(false)}
                      >
                        <MotionDiv
                          initial={{ y: 40, opacity: 0, scale: 0.98 }}
                          animate={{ y: 0, opacity: 1, scale: 1 }}
                          exit={{ y: 40, opacity: 0, scale: 0.98 }}
                          transition={{ duration: 0.22 }}
                          className="tafsir-modal-sheet"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="ts-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <Type size={19} />
                              <h3 style={{ margin: 0 }}>تخصيص الخط والرواية فوراً</h3>
                            </div>
                            <button type="button" aria-label="إغلاق" onClick={() => setFontPickerOpen(false)}>
                              <X size={21} />
                            </button>
                          </div>

                          <div className="rr-sheet-live-preview" dir="rtl" style={{ fontFamily: readingFontFamily, fontSize: `${Math.min(30, readingFontSize)}px`, lineHeight: readingLineHeight }}>
                            {surahText?.ayahs?.[0]?.text || getRiwayaById(riwayaId).previewSample}
                          </div>

                          <div className="notif-offsets-row" style={{ marginBottom: '0.6rem', flexWrap: 'wrap' }}>
                            {getAllRiwayat().map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                className={`notif-chip-btn ${riwayaId === r.id ? 'active' : ''}`}
                                onClick={() => handleSelectRiwaya(r.id)}
                              >
                                {r.nameAr}
                              </button>
                            ))}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.7rem' }}>
                            <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span>الحجم: {readingFontSize}px</span>
                              <input type="range" min="20" max="52" value={readingFontSize} onChange={(e) => setReadingFontSize(parseInt(e.target.value, 10))} />
                            </label>
                            <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span>التباعد: {readingLineHeight}</span>
                              <input type="range" min="1.7" max="2.8" step="0.1" value={readingLineHeight} onChange={(e) => setReadingLineHeight(parseFloat(e.target.value))} />
                            </label>
                          </div>

                          <div className="font-choice-stack">
                            {QURAN_FONTS.map((f) => {
                              const active = readingFontFamily === f.id;
                              const compat = isFontCompatibleWithRiwaya(f, riwayaId);
                              return (
                                <button
                                  key={f.id}
                                  type="button"
                                  className={`font-choice-card ${active ? 'active' : ''}`}
                                  onClick={() => {
                                    setReadingFontFamily(f.id);
                                    notify(`تم اعتماد ${f.name} ✓`, 'success');
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                    <span className="font-choice-name">
                                      {f.name}{' '}
                                      {compat && (
                                        <small style={{ color: 'var(--primary)', fontWeight: 700 }}>(متوافق ✓)</small>
                                      )}
                                    </span>
                                    {active && <Check size={16} color="var(--primary)" />}
                                  </div>
                                  <small style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>{f.desc}</small>
                                  <span
                                    className="font-choice-sample"
                                    style={{ fontFamily: f.id, fontSize: '1.25rem', lineHeight: 2.1, marginTop: '0.2rem' }}
                                  >
                                    {surahText?.ayahs?.[0]?.text || getRiwayaById(riwayaId).previewSample}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </MotionDiv>
                      </MotionDiv>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {tafsirModalOpen && (
                      <MotionDiv
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="tafsir-modal-overlay"
                        onClick={() => {
                          setTafsirModalOpen(false);
                          setSelectedTafsir(null);
                        }}
                      >
                        <MotionDiv
                          initial={{ y: 40, opacity: 0, scale: 0.98 }}
                          animate={{ y: 0, opacity: 1, scale: 1 }}
                          exit={{ y: 40, opacity: 0, scale: 0.98 }}
                          transition={{ duration: 0.22 }}
                          className="tafsir-modal-sheet"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="ts-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <BookText size={19} />
                              <h3 style={{ margin: 0 }}>
                                التفسير الميسر • آية {activeAyah?.numberInSurah || ''}
                              </h3>
                            </div>
                            <button
                              type="button"
                              aria-label="إغلاق التفسير"
                              onClick={() => {
                                setTafsirModalOpen(false);
                                setSelectedTafsir(null);
                              }}
                            >
                              <X size={21} />
                            </button>
                          </div>

                          {tafsirLoading ? (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', padding: '1.8rem 0' }}>
                              <Loader2 className="animate-spin" size={24} color="var(--primary)" />
                              <span>جاري تحميل التفسير...</span>
                            </div>
                          ) : selectedTafsir ? (
                            <>
                              <div className="ts-content">
                                <p className="ts-ayah-text">{selectedTafsir.arabic_text}</p>
                                <div className="ts-divider" />
                                <p className="ts-translation">
                                  <strong>التفسير:</strong> {selectedTafsir.translation}
                                </p>
                              </div>
                              <div className="tafsir-modal-actions">
                                <button
                                  type="button"
                                  className="setting-action-pill"
                                  onClick={async () => {
                                    const txt = `${selectedTafsir.arabic_text}\n\nالتفسير الميسر: ${selectedTafsir.translation}`;
                                    const ok = await copyTextSafely(txt);
                                    if (ok) notify('تم نسخ الآية والتفسير ✓', 'success');
                                  }}
                                >
                                  <Copy size={15} />
                                  <span>نسخ</span>
                                </button>
                                <button
                                  type="button"
                                  className="setting-action-pill"
                                  onClick={() =>
                                    shareTextContent({
                                      title: `تفسير ${readingSurah.name} • آية ${activeAyah?.numberInSurah || ''}`,
                                      text: `${selectedTafsir.arabic_text}\n\nالتفسير الميسر:\n${selectedTafsir.translation}`,
                                    })
                                  }
                                >
                                  <Share2 size={15} />
                                  <span>مشاركة</span>
                                </button>
                                <button
                                  type="button"
                                  className="login-btn"
                                  style={{ marginRight: 'auto' }}
                                  onClick={() => {
                                    setTafsirModalOpen(false);
                                    setSelectedTafsir(null);
                                  }}
                                >
                                  إغلاق
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="ts-content" style={{ textAlign: 'center', padding: '0.8rem 0' }}>
                              {activeAyah?.text && <p className="ts-ayah-text">{activeAyah.text}</p>}
                              <p className="ts-translation" style={{ color: 'var(--text-muted)' }}>
                                {tafsirModalError || 'تعذّر عرض التفسير حالياً.'}
                              </p>
                              <div className="tafsir-modal-actions" style={{ justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className="login-btn"
                                  onClick={() => readingSurah && activeAyah && fetchTafsir(readingSurah.id, activeAyah.numberInSurah, false)}
                                >
                                  إعادة المحاولة
                                </button>
                                <button
                                  type="button"
                                  className="setting-action-pill"
                                  onClick={() => {
                                    setTafsirModalOpen(false);
                                    setSelectedTafsir(null);
                                  }}
                                >
                                  إغلاق
                                </button>
                              </div>
                            </div>
                          )}
                        </MotionDiv>
                      </MotionDiv>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {activeAyah && (
              <div className="ayah-toolbar">
                <div className="ayah-toolbar-label">آية {activeAyah.numberInSurah}</div>
                <div className="ayah-toolbar-actions">
                  <button type="button" onClick={() => navigateActiveAyah(-1)} title="السابقة"><ChevronRight size={17} /></button>
                  <button type="button" onClick={() => navigateActiveAyah(1)} title="التالية"><ChevronLeft size={17} /></button>
                  <button
                    type="button"
                    className={playingAyahKey === `${readingSurah.id}:${activeAyah.numberInSurah}` ? 'active' : ''}
                    onClick={() => playAyahAudio(readingSurah.id, activeAyah.numberInSurah)}
                    title="استماع للآية"
                  >
                    <Volume2 size={17} />
                  </button>
                  <button
                    type="button"
                    className={Number(pinnedMarks[readingSurah.id]) === activeAyah.numberInSurah ? 'active' : ''}
                    onClick={() => togglePinReadingMark(readingSurah, activeAyah)}
                    title="حفظ علامة موضع القراءة"
                  >
                    <Bookmark
                      size={17}
                      fill={Number(pinnedMarks[readingSurah.id]) === activeAyah.numberInSurah ? 'currentColor' : 'none'}
                    />
                  </button>
                  <button
                    type="button"
                    className={repeatAyah ? 'active' : ''}
                    onClick={() => {
                      const next = !repeatAyah;
                      setRepeatAyah(next);
                      repeatAyahRef.current = next;
                      ayahAudioRef.current.loop = next;
                      if (next) {
                        const key = `${readingSurah.id}:${activeAyah.numberInSurah}`;
                        if (playingAyahKey !== key || ayahAudioRef.current.paused) {
                          playAyahAudio(readingSurah.id, activeAyah.numberInSurah, true);
                        } else {
                          notify('تكرار الآية للحفظ مفعّل 🔁', 'success');
                        }
                      } else {
                        notify('تم إيقاف تكرار الآية', 'info');
                      }
                    }}
                    title="تكرار الآية للحفظ"
                  >
                    <Repeat size={17} />
                  </button>
                  <button type="button" className={isActiveAyahFav ? 'active' : ''} onClick={() => toggleFavoriteAyah(readingSurah, activeAyah)} title="مفضلة">
                    <Heart size={17} fill={isActiveAyahFav ? '#ef4444' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextSafely(`${activeAyah.text} (${readingSurah.name}: ${activeAyah.numberInSurah})`);
                      notify(ok ? 'تم نسخ الآية بنجاح ✓' : 'تعذر نسخ الآية', ok ? 'success' : 'error');
                    }}
                    title="نسخ"
                  >
                    <Copy size={17} />
                  </button>
                  <button type="button" onClick={() => shareVerseAsImage(readingSurah.name, activeAyah.numberInSurah, activeAyah.text)} title="مشاركة كصورة"><ImageIcon size={17} /></button>
                  <button
                    type="button"
                    className={tafsirModalOpen ? 'active' : ''}
                    onClick={() => fetchTafsir(readingSurah.id, activeAyah.numberInSurah, false)}
                    title="التفسير الميسر"
                  >
                    <BookText size={17} />
                  </button>
                </div>
              </div>
            )}
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Mini Floating Audio Player */}
      <AnimatePresence>
        {currentSurah && (
          <MotionDiv className="player-bar" initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }}>
            <div className="player-info" onClick={() => setFullPlayerOpen(true)} style={{ cursor: 'pointer' }}>
              <strong>{currentSurah.name}</strong>
              {playingOffline && <span className="offline-badge-mini" style={{ display: 'inline-flex', marginRight: '0.4rem' }}>بدون إنترنت</span>}
              <br />
              <small>{selectedReciter?.name}</small>
            </div>
            <div className="player-controls" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <button
                type="button"
                className={`action-btn ${repeatSurah ? 'downloaded' : ''}`}
                onClick={toggleRepeatSurah}
                title="تكرار السورة"
              >
                <Repeat size={16} />
              </button>
              <button type="button" className="action-btn" onClick={() => setFullPlayerOpen(true)} title="المشغل الكامل"><Maximize2 size={16} /></button>
              <button
                type="button"
                className="play-pause-btn"
                onClick={() => {
                  if (hasNativeAudio()) {
                    if (isPlaying) window.QuranNativeAudio.pause();
                    else window.QuranNativeAudio.resume();
                    setIsPlaying(!isPlaying);
                  } else {
                    if (isPlaying) audioRef.current.pause();
                    else audioRef.current.play().catch(() => {});
                  }
                }}
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} />}
              </button>
            </div>
            <div className="progress-container">
              <div
                className="progress-bar"
                onClick={(e) => {
                  const totalDur = hasNativeAudio() ? audioDuration : audioRef.current.duration;
                  if (!totalDur) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const targetSec = ratio * totalDur;
                  if (hasNativeAudio()) window.QuranNativeAudio.seekTo(targetSec);
                  else audioRef.current.currentTime = targetSec;
                }}
              >
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>

      <AudioPlayerModal
        open={fullPlayerOpen}
        onClose={() => setFullPlayerOpen(false)}
        currentSurah={currentSurah}
        reciterName={selectedReciter?.name}
        isPlaying={isPlaying}
        playingOffline={playingOffline}
        progress={progress}
        currentTime={audioCurrentTime}
        duration={audioDuration}
        playbackRate={playbackRate}
        volume={volume}
        repeatSurah={repeatSurah}
        continuousPlay={continuousPlay}
        onTogglePlay={() => {
          if (hasNativeAudio()) {
            if (isPlaying) window.QuranNativeAudio.pause();
            else window.QuranNativeAudio.resume();
            setIsPlaying(!isPlaying);
          } else {
            if (isPlaying) audioRef.current.pause();
            else audioRef.current.play().catch(() => {});
          }
        }}
        onStop={() => {
          if (hasNativeAudio()) {
            window.QuranNativeAudio.stop();
          } else {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }
          setIsPlaying(false);
          setFullPlayerOpen(false);
          setCurrentSurah(null);
        }}
        onSeek={(sec) => {
          if (hasNativeAudio()) window.QuranNativeAudio.seekTo(sec);
          else audioRef.current.currentTime = sec;
        }}
        onPrevSurah={() => {
          const prev = surahs.find((s) => s.id === (currentSurah?.id || 2) - 1);
          if (prev) playSurah(prev);
        }}
        onNextSurah={() => {
          const next = surahs.find((s) => s.id === (currentSurah?.id || 1) + 1);
          if (next) playSurah(next);
        }}
        onChangeRate={(rate) => {
          setPlaybackRate(rate);
          if (hasNativeAudio()) window.QuranNativeAudio.setRate(rate);
          else audioRef.current.playbackRate = rate;
          if (ayahAudioRef.current) ayahAudioRef.current.playbackRate = rate;
        }}
        onChangeVolume={(vol) => {
          setVolume(vol);
          if (hasNativeAudio()) window.QuranNativeAudio.setVolume(vol);
          else audioRef.current.volume = vol;
        }}
        onToggleRepeat={toggleRepeatSurah}
        onToggleContinuous={() => setContinuousPlay((prev) => !prev)}
      />

      {/* Right-Side Floating Action Button for AI Islamic Assistant */}
      {activeSection !== 'ai-assistant' && !readingSurah && !showLaunchSplash && (
        <button
          type="button"
          className={`ai-floating-fab ${currentSurah ? 'with-player' : ''}`}
          onClick={() => setActiveSection('ai-assistant')}
          aria-label="المساعد الإسلامي الذكي"
          title="المساعد الإسلامي الذكي"
        >
          <Bot size={24} />
          <span className="ai-fab-badge">AI</span>
        </button>
      )}

      <BottomNav activeSection={activeSection} onSelect={(sec) => setActiveSection(sec)} onOpenMore={() => setDrawerOpen(true)} />

      <AnimatePresence>
        {locationPromptOpen && (
          <MotionDiv
            className="reciter-picker-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <MotionDiv
              className="reciter-picker-sheet update-modal-sheet"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="update-modal-badge">
                <MapPin size={24} />
              </div>
              <h3>تحديد موقعك لمواقيت الصلاة</h3>
              <p className="update-notes-text">
                يحتاج التطبيق إلى صلاحية الموقع الجغرافي لتحديد مدينتك وضبط مواقيت الصلاة واتجاه القبلة بدقة تلقائياً.
              </p>
              <div className="update-modal-actions">
                <button
                  type="button"
                  className="login-btn w-full"
                  style={{ justifyContent: 'center' }}
                  onClick={() => {
                    try { localStorage.setItem('location_prompted_v1', '1'); } catch { /* ignore */ }
                    setLocationPromptOpen(false);
                    detectLocation();
                  }}
                >
                  <MapPin size={18} />
                  <span>السماح وتحديد موقعي الآن</span>
                </button>
                <button
                  type="button"
                  className="setting-secondary-btn"
                  onClick={() => {
                    try { localStorage.setItem('location_prompted_v1', '1'); } catch { /* ignore */ }
                    setLocationPromptOpen(false);
                  }}
                >
                  لاحقاً (اختيار المدينة يدوياً)
                </button>
              </div>
            </MotionDiv>
          </MotionDiv>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notification && (
          <MotionDiv
            initial={{ opacity: 0, y: 30, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 30, x: '-50%' }}
            className={`notification-toast ${notification.type}`}
          >
            {notification.msg}
          </MotionDiv>
        )}
      </AnimatePresence>
        </div>
      ) : null}
    </>
  );
}

export default App;
