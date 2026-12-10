import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/amiri-quran/arabic-400.css';
import '@fontsource/scheherazade-new/arabic-400.css';
import '@fontsource/scheherazade-new/arabic-700.css';
import '@fontsource/noto-naskh-arabic/arabic-400.css';
import '@fontsource/noto-naskh-arabic/arabic-700.css';
import '@fontsource/amiri/arabic-400.css';
import '@fontsource/amiri/arabic-700.css';
import './index.css';
import App from './App.jsx';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'حدث خطأ غير متوقع' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', textAlign: 'center', fontFamily: 'Cairo, sans-serif', background: '#f7fbf9', color: '#0b2920' }}>
          <h2 style={{ color: '#047857', marginBottom: '0.5rem' }}>عذراً، حدث خطأ مؤقت في التطبيق</h2>
          <p style={{ opacity: 0.78, marginBottom: '1rem', maxWidth: '340px' }}>{this.state.errorMsg}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ background: '#047857', color: '#fff', border: 'none', borderRadius: '0.85rem', padding: '0.7rem 1.4rem', fontWeight: 800, cursor: 'pointer' }}
          >
            إعادة تشغيل التطبيق
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);
