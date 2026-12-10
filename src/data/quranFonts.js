// Verified Quranic & Mushaf fonts: offline-bundled + optional KFGQPC downloadable Mushaf fonts
export const LINE_HEIGHT_STORAGE_KEY = 'quran_line_height_v1';
export const CONTRAST_STORAGE_KEY = 'quran_text_contrast_v1';

export const QURAN_FONTS = [
  {
    id: "'KFGQPC Warsh', 'Amiri Quran', serif",
    fontFamilyKey: 'KFGQPC Warsh',
    name: 'خط مصحف ورش الرسمي (المغرب)',
    nameEn: 'KFGQPC Warsh Mushaf Font',
    desc: 'الخط المغربي الرسمي لمصحف ورش من مجمع الملك فهد — يعرض النقطة والتقليل وعلامات الضبط المغربي بدقة',
    bundledOffline: true,
    downloadUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/warsh/font/warsh.10.woff2',
    expectedBytes: 90700,
    expectedSha256: 'd6e21b46de4bc42dae9218749830cb4cb54ff815e67c66002001219a175b71d7',
    compatibleRiwayat: ['warsh'],
    badge: 'مدمج أوفلاين • موصى به لورش ⭐',
  },
  {
    id: "'KFGQPC Hafs', 'Amiri Quran', serif",
    fontFamilyKey: 'KFGQPC Hafs',
    name: 'خط مجمع الملك فهد (حفص العثماني)',
    nameEn: 'KFGQPC Hafs Uthmani v18',
    desc: 'خط مصحف المدينة المنورة الرسمي برواية حفص مع كامل علامات الوقف والمدود والضبط العثماني',
    bundledOffline: true,
    downloadUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/hafs/font/hafs.18.woff2',
    expectedBytes: 87760,
    expectedSha256: '8c00e7a7d5f773bcfb1642fdcfba505dbd81975fef39f14718827a32d075020c',
    compatibleRiwayat: ['hafs'],
    badge: 'مدمج أوفلاين • مصحف المدينة',
  },
  {
    id: "'KFGQPC Qaloon', 'Amiri Quran', serif",
    fontFamilyKey: 'KFGQPC Qaloon',
    name: 'خط مصحف قالون الرسمي (مجمع الملك فهد)',
    nameEn: 'KFGQPC Qaloon Mushaf Font',
    desc: 'الخط الرسمي المعتمد لمصحف قالون عن نافع بعلامات الضبط والوقف الخاصة بالرواية',
    bundledOffline: true,
    downloadUrl: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/qaloon/font/qaloon.10.woff2',
    expectedBytes: 91112,
    expectedSha256: '7be998fcf0632c454a70be0d6efbc02c38fa9b12fec629b8b1509364004505bb',
    compatibleRiwayat: ['qalun'],
    badge: 'مدمج أوفلاين • مخصص لقالون',
  },
  {
    id: "'Amiri Quran', serif",
    fontFamilyKey: 'Amiri Quran',
    name: 'الخط الأميري القرآني',
    nameEn: 'Amiri Quran',
    desc: 'خط المصحف الكلاسيكي المتقن المدمج في التطبيق — يدعم جميع الروايات والتشكيل والوقف الكامل',
    bundledOffline: true,
    compatibleRiwayat: ['warsh', 'hafs', 'qalun', 'douri'],
    badge: 'مدمج أوفلاين ✓',
  },
  {
    id: "'Scheherazade New', serif",
    fontFamilyKey: 'Scheherazade New',
    name: 'خط شهرزاد القرآني',
    nameEn: 'Scheherazade New',
    desc: 'واضح ومريح للقراءة الطويلة بعلامات الضبط القرآنية الكاملة لورش وحفص وقالون والدوري',
    bundledOffline: true,
    compatibleRiwayat: ['warsh', 'hafs', 'qalun', 'douri'],
    badge: 'مدمج أوفلاين ✓',
  },
  {
    id: "'Noto Naskh Arabic', serif",
    fontFamilyKey: 'Noto Naskh Arabic',
    name: 'خط النسخ القرآني الحديث',
    nameEn: 'Noto Naskh Arabic',
    desc: 'نسخ رقمي متوازن وعالي الوضوح على مختلف الشاشات',
    bundledOffline: true,
    compatibleRiwayat: ['hafs'],
    badge: 'مدمج أوفلاين ✓',
  },
  {
    id: "'Amiri', serif",
    fontFamilyKey: 'Amiri',
    name: 'خط الأميري التقليدي',
    nameEn: 'Amiri Naskh',
    desc: 'خط الطباعة الإسلامية الأصيلة بحروف بارزة ومقروئية عالية',
    bundledOffline: true,
    compatibleRiwayat: ['hafs', 'warsh', 'douri'],
    badge: 'مدمج أوفلاين ✓',
  },
];

export function getFontById(fontId) {
  return QURAN_FONTS.find((f) => f.id === fontId) || QURAN_FONTS[0];
}

export function getRecommendedFontForRiwaya(riwayaId) {
  const compatible = QURAN_FONTS.find((f) => Array.isArray(f.compatibleRiwayat) && f.compatibleRiwayat.includes(riwayaId));
  return compatible || QURAN_FONTS[3];
}

export function isFontCompatibleWithRiwaya(fontObj, riwayaId) {
  if (!fontObj || !Array.isArray(fontObj.compatibleRiwayat)) return true;
  return fontObj.compatibleRiwayat.includes(riwayaId);
}
