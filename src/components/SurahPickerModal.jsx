import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Search, Check, X } from 'lucide-react';
import ImeInput from './ImeInput';

const MotionDiv = motion.div;

export default function SurahPickerModal({
  open,
  onClose,
  surahs = [],
  selectedSurahId,
  onSelect,
  title = 'اختر السورة',
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        (s.name && s.name.includes(q)) ||
        (s.englishName && s.englishName.toLowerCase().includes(q.toLowerCase())) ||
        String(s.id) === q
    );
  }, [surahs, query]);

  return (
    <AnimatePresence>
      {open && (
        <MotionDiv
          className="reciter-picker-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <MotionDiv
            className="reciter-picker-sheet"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reciter-picker-header">
              <div>
                <h3>{title}</h3>
                <span>{surahs.length} سورة</span>
              </div>
              <button type="button" className="reciter-picker-close" onClick={onClose} aria-label="إغلاق">
                <X size={20} />
              </button>
            </div>

            <div className="search-input-wrap reciter-picker-search">
              <Search size={17} className="search-input-icon" />
              <ImeInput
                type="text"
                placeholder="ابحث باسم السورة أو رقمها..."
                value={query}
                onChange={(val) => setQuery(val)}
                autoFocus
              />
            </div>

            <div className="reciter-picker-list">
              {filtered.length === 0 ? (
                <div className="reciter-picker-empty">لا توجد سورة مطابقة للبحث</div>
              ) : (
                filtered.map((s) => {
                  const isSelected = Number(selectedSurahId) === Number(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`reciter-picker-item ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        onSelect(s);
                        setQuery('');
                        onClose();
                      }}
                    >
                      <div className="reciter-item-avatar">
                        <BookOpen size={17} />
                      </div>
                      <div className="reciter-item-text">
                        <strong>{s.id}. {s.name}</strong>
                        <small>{s.numberOfAyahs ? `${s.numberOfAyahs} آية` : ''}</small>
                      </div>
                      {isSelected && (
                        <span className="reciter-check-badge">
                          <Check size={16} />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </MotionDiv>
        </MotionDiv>
      )}
    </AnimatePresence>
  );
}
