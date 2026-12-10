// Extensible registry of authentic Quran Riwayat (KFGQPC sources & compatible MP3Quran reciters)
export const RIWAYA_STORAGE_KEY = 'quran_selected_riwaya_v1';

export const QURAN_RIWAYAT = [
  {
    id: 'warsh',
    nameAr: 'رواية ورش عن نافع',
    nameEn: 'Warsh An Nafi',
    badgeAr: 'الأساسية للمغرب • مدمجة',
    isMoroccoPrimary: true,
    subtitleAr: 'من طريق الأزرق — الرسم والضبط المغربي المعتمد من مجمع الملك فهد (يعمل أوفلاين)',
    sourceAr: 'مجمع الملك فهد لطباعة المصحف الشريف • القارئ العيون الكوشي',
    rewayaIds: [2, 18, 10],
    preferredReciterNames: ['العيون الكوشي', 'القارئ ياسين', 'إبراهيم الدوسري', 'محمود خليل الحصري', 'محمد سايد'],
    recommendedFontId: "'KFGQPC Warsh', 'Amiri Quran', serif",
    compatibleFontIds: ["'KFGQPC Warsh', 'Amiri Quran', serif", "'Amiri Quran', serif", "'Scheherazade New', serif", "'Amiri', serif"],
    localUrl: './data/riwayat/warshData_v10.json',
    dataUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/warsh/data/warshData_v10.json',
    expectedBytes: 2772330,
    expectedSha256: 'f05d0dc652fd46b38563cacb13242f76f80db4cc64d25873da0bce157253872f',
    expectedVerses: 6214,
    bundledOffline: true,
    previewSample: 'مَلِكِ يَوْمِ اِ۬لدِّينِۖ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُۖ',
  },
  {
    id: 'hafs',
    nameAr: 'رواية حفص عن عاصم',
    nameEn: 'Hafs An Asim',
    badgeAr: 'متوفرة مدمجة',
    isMoroccoPrimary: false,
    subtitleAr: 'الرسم العثماني برواية حفص المنتشرة في المشرق والعالم الإسلامي (يعمل أوفلاين)',
    sourceAr: 'مجمع الملك فهد لطباعة المصحف الشريف • القارئ مشاري العفاسي',
    rewayaIds: [1],
    preferredReciterNames: ['مشاري العفاسي', 'ماهر المعيقلي', 'محمد صديق المنشاوي', 'عبدالباسط عبدالصمد'],
    recommendedFontId: "'KFGQPC Hafs', 'Amiri Quran', serif",
    compatibleFontIds: ["'KFGQPC Hafs', 'Amiri Quran', serif", "'Amiri Quran', serif", "'Scheherazade New', serif", "'Noto Naskh Arabic', serif", "'Amiri', serif"],
    localUrl: './data/riwayat/hafsData_v18.json',
    dataUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/hafs/data/hafsData_v18.json',
    expectedBytes: 3582144,
    expectedSha256: '5d8bb91726e482839d0057633cb1973031e4d706fa9604eea5e08892f20ba140',
    expectedVerses: 6236,
    bundledOffline: true,
    previewSample: 'مَٰلِكِ يَوۡمِ ٱلدِّينِ ۝ إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ',
  },
  {
    id: 'qalun',
    nameAr: 'رواية قالون عن نافع',
    nameEn: 'Qalun An Nafi',
    badgeAr: 'تونس وليبيا • مدمجة',
    isMoroccoPrimary: false,
    subtitleAr: 'قراءة الإمام نافع برواية قالون المعتمدة في تونس وليبيا (يعمل أوفلاين)',
    sourceAr: 'مجمع الملك فهد لطباعة المصحف الشريف • القارئ محمود خليل الحصري',
    rewayaIds: [5],
    preferredReciterNames: ['محمود خليل الحصري', 'أحمد الطرابلسي', 'الدوكالي محمد العالم'],
    recommendedFontId: "'KFGQPC Qaloon', 'Amiri Quran', serif",
    compatibleFontIds: ["'KFGQPC Qaloon', 'Amiri Quran', serif", "'Amiri Quran', serif", "'Scheherazade New', serif", "'Amiri', serif"],
    localUrl: './data/riwayat/QaloonData_v10.json',
    dataUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/qaloon/data/QaloonData_v10.json',
    expectedBytes: 2759672,
    expectedSha256: '18465c40ebeec40a92eb98745c9b89796ac6e31f6e93988883dfb6602faaea95',
    expectedVerses: 6214,
    bundledOffline: true,
    previewSample: 'وَقَالُواْ اتَّخَذَ اللَّهُ وَلَداً سُبْحَٰنَهُۥ بَل لَّهُۥ مَا فِے السَّمَٰوَٰتِ',
  },
  {
    id: 'douri',
    nameAr: 'رواية الدوري عن أبي عمرو',
    nameEn: 'Ad-Douri An Abi Amr',
    badgeAr: 'مدمجة أوفلاين',
    isMoroccoPrimary: false,
    subtitleAr: 'رواية الإمام الدوري عن أبي عمرو البصري — نص مجمع الملك فهد (يعمل أوفلاين)',
    sourceAr: 'مجمع الملك فهد لطباعة المصحف الشريف • القارئ محمود خليل الحصري',
    rewayaIds: [13],
    preferredReciterNames: ['محمود خليل الحصري', 'نورين محمد صديق', 'مفتاح السلطني'],
    recommendedFontId: "'Amiri Quran', serif",
    compatibleFontIds: ["'Amiri Quran', serif", "'Scheherazade New', serif", "'Amiri', serif"],
    localUrl: './data/riwayat/DooriData_v09.json',
    dataUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/doori/data/DooriData_v09.json',
    expectedBytes: 2762955,
    expectedSha256: '169b949d6cedd93ddb21728c16057d5ac7faf673ac10e0f213bb5dec1dc90d7d',
    expectedVerses: 6217,
    bundledOffline: true,
    previewSample: 'مَٰلِكِ يَوۡمِ اِ۬لدِّينِۖ ۝ إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُۖ',
  },
];

const EXTRA_RIWAYAT = [];

export function registerQuranRiwaya(def) {
  if (!def?.id) return;
  if (!QURAN_RIWAYAT.some((r) => r.id === def.id) && !EXTRA_RIWAYAT.some((r) => r.id === def.id)) {
    EXTRA_RIWAYAT.push(def);
  }
}

export function getAllRiwayat() {
  return [...QURAN_RIWAYAT, ...EXTRA_RIWAYAT];
}

export function getRiwayaById(id) {
  return getAllRiwayat().find((r) => r.id === id) || QURAN_RIWAYAT[0];
}

export function getStoredRiwayaId() {
  try {
    const saved = localStorage.getItem(RIWAYA_STORAGE_KEY);
    if (saved && getAllRiwayat().some((r) => r.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'warsh';
}

export function setStoredRiwayaId(id) {
  try {
    localStorage.setItem(RIWAYA_STORAGE_KEY, id);
  } catch {
    // ignore
  }
}
