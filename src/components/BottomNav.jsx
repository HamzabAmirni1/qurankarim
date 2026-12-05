import React from 'react';
import { Home, BookOpen, Heart, Sparkles, LayoutGrid } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'mushaf', label: 'القرآن', icon: BookOpen },
  { id: 'favorites', label: 'المفضلة', icon: Heart },
  { id: 'adhkar', label: 'الأذكار', icon: Sparkles },
  { id: 'more', label: 'المزيد', icon: LayoutGrid },
];

export default function BottomNav({ activeSection, onSelect, onOpenMore }) {
  return (
    <nav className="bottom-nav" aria-label="التنقل السفلي">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.id === activeSection ||
          (item.id === 'mushaf' && activeSection === 'surahs');
        return (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
            onClick={() => {
              if (item.id === 'more') {
                onOpenMore();
              } else {
                onSelect(item.id);
              }
            }}
          >
            <span className="bottom-nav-icon">
              <Icon size={20} />
            </span>
            <span className="bottom-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
