import React, { useState } from 'react';
import { Heart, BookOpen, Play, Trash2, ArrowLeft, Bookmark, StickyNote, Plus } from 'lucide-react';
import ImeInput from './ImeInput';

export default function FavoritesView({
  initialTab = 'surahs',
  surahs,
  favoriteSurahIds,
  favoriteAyahs,
  bookmarks,
  notes,
  onSaveNote,
  onDeleteNote,
  onRemoveBookmark,
  onToggleFavoriteSurah,
  onRemoveFavoriteAyah,
  onOpenSurah,
  onPlaySurah,
}) {
  const [tab, setTab] = useState(initialTab);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const favSurahs = surahs.filter((s) => favoriteSurahIds.includes(s.id));

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          {tab === 'bookmarks' ? <Bookmark size={24} color="var(--primary)" /> : <Heart size={24} color="var(--primary)" />}
          <h2>{tab === 'bookmarks' ? 'علامات القراءة والملاحظات' : 'المفضلة وعلامات القراءة'}</h2>
        </div>
        <p>السور والآيات المفضلة، علامات القراءة، وملاحظاتك الشخصية</p>
        <div className="categories-scroll" style={{ marginTop: '0.75rem' }}>
          <button type="button" className={`cat-btn ${tab === 'surahs' ? 'active' : ''}`} onClick={() => setTab('surahs')}>
            السور ({favSurahs.length})
          </button>
          <button type="button" className={`cat-btn ${tab === 'ayahs' ? 'active' : ''}`} onClick={() => setTab('ayahs')}>
            الآيات ({favoriteAyahs.length})
          </button>
          <button type="button" className={`cat-btn ${tab === 'bookmarks' ? 'active' : ''}`} onClick={() => setTab('bookmarks')}>
            العلامات ({bookmarks.length})
          </button>
          <button type="button" className={`cat-btn ${tab === 'notes' ? 'active' : ''}`} onClick={() => setTab('notes')}>
            ملاحظاتي ({notes.length})
          </button>
        </div>
      </div>

      {tab === 'surahs' && (
        favSurahs.length === 0 ? (
          <div className="card empty-state-card">
            <Heart size={40} color="var(--primary)" />
            <h3>قائمة السور المفضلة فارغة</h3>
            <p>اضغط على أيقونة القلب بجانب أي سورة لحفظها هنا</p>
          </div>
        ) : (
          <div className="surahs-grid">
            {favSurahs.map((surah) => (
              <div key={surah.id} className="card surah-card">
                <div className="surah-info">
                  <div className="surah-number">{surah.id}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <div className="surah-name">{surah.name}</div>
                    <div className="surah-english">
                      {surah.makkia === 1 ? 'مكية' : 'مدنية'}
                      {surah.numberOfAyahs ? ` • ${surah.numberOfAyahs} آية` : ''}
                    </div>
                  </div>
                </div>
                <div className="surah-actions">
                  <button type="button" className="action-btn" onClick={() => onOpenSurah(surah)} title="قراءة">
                    <BookOpen size={17} />
                  </button>
                  <button type="button" className="action-btn" onClick={() => onPlaySurah(surah)} title="استماع">
                    <Play size={17} />
                  </button>
                  <button type="button" className="action-btn favorite active" onClick={() => onToggleFavoriteSurah(surah.id)}>
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'ayahs' && (
        favoriteAyahs.length === 0 ? (
          <div className="card empty-state-card">
            <Heart size={40} color="var(--primary)" />
            <h3>لا توجد آيات مفضلة بعد</h3>
            <p>أثناء قراءة المصحف يمكنك حفظ أي آية في المفضلة</p>
          </div>
        ) : (
          <div className="search-results-list">
            {favoriteAyahs.map((ayah) => (
              <div key={`${ayah.surahId}-${ayah.ayahNumber}`} className="card search-result-card">
                <div className="search-result-head">
                  <span className="search-result-badge">سورة {ayah.surahName} • آية {ayah.ayahNumber}</span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => {
                        const s = surahs.find((item) => item.id === ayah.surahId) || { id: ayah.surahId, name: ayah.surahName };
                        onOpenSurah(s, ayah.ayahNumber);
                      }}
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="action-btn favorite active"
                      onClick={() => onRemoveFavoriteAyah(ayah.surahId, ayah.ayahNumber)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <p className="search-result-ayah">{ayah.text}</p>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'bookmarks' && (
        bookmarks.length === 0 ? (
          <div className="card empty-state-card">
            <Bookmark size={40} color="var(--primary)" />
            <h3>لا توجد علامات قراءة محفوظة</h3>
            <p>عند الضغط على أي آية في المصحف يتم حفظ علامة قراءة تلقائياً</p>
          </div>
        ) : (
          <div className="search-results-list">
            {bookmarks.map((bm) => (
              <div key={`${bm.riwayaId || 'legacy'}-${bm.surahId}-${bm.ayahNumber}`} className="card tasbih-history-item">
                <div
                  style={{ flex: 1, cursor: 'pointer' }}
                  onClick={() => {
                    const s = surahs.find((item) => item.id === bm.surahId) || { id: bm.surahId, name: bm.surahName };
                    onOpenSurah(s, bm.ayahNumber, bm.riwayaId || null);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <strong>سورة {bm.surahName} — آية {bm.ayahNumber}</strong>
                    {bm.riwayaName && <span className="riwaya-badge">{bm.riwayaName}</span>}
                  </div>
                  <small style={{ display: 'block', color: 'var(--text-muted)' }}>{bm.date}</small>
                </div>
                <button type="button" className="action-btn" onClick={() => onRemoveBookmark(bm.surahId, bm.ayahNumber, bm.riwayaId)}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'notes' && (
        <div className="section-page">
          <div className="card hifz-grid-inputs">
            <h3>إضافة ملاحظة وتدبّر</h3>
            <ImeInput
              type="text"
              placeholder="عنوان الملاحظة (مثلاً: تدبر سورة الكهف)"
              value={noteTitle}
              onChange={(val) => setNoteTitle(val)}
            />
            <ImeInput
              type="text"
              placeholder="اكتب ملاحظتك أو فائدتك..."
              value={noteBody}
              onChange={(val) => setNoteBody(val)}
            />
            <button
              type="button"
              className="login-btn w-full"
              style={{ justifyContent: 'center' }}
              onClick={() => {
                if (!noteTitle.trim() && !noteBody.trim()) return;
                onSaveNote({ title: noteTitle.trim() || 'ملاحظة', body: noteBody.trim() });
                setNoteTitle('');
                setNoteBody('');
              }}
            >
              <Plus size={17} />
              <span>حفظ الملاحظة</span>
            </button>
          </div>
          {notes.length === 0 ? (
            <div className="card empty-state-card">
              <StickyNote size={36} color="var(--primary)" />
              <p>لا توجد ملاحظات شخصية بعد</p>
            </div>
          ) : (
            notes.map((n) => (
              <div key={n.id} className="card zikr-card">
                <div className="search-result-head">
                  <strong>{n.title}</strong>
                  <button type="button" className="action-btn" onClick={() => onDeleteNote(n.id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)' }}>{n.body}</p>
                <small style={{ fontSize: '0.74rem', color: 'var(--primary)' }}>{n.date}</small>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
