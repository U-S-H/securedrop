import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('SecureDrop render failure:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f7f6f0', color: '#20332e', fontFamily: 'Arial, sans-serif' }}>
          <section style={{ maxWidth: 520, padding: 28, background: '#fff', border: '1px solid #e5e1d5', borderRadius: 16 }}>
            <h1 style={{ marginTop: 0 }}>SecureDrop could not start</h1>
            <p>Something went wrong while opening the website. Please refresh once. If it continues, share the error details below with SecureDrop support.</p>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 12, background: '#f4f1e9', borderRadius: 8, fontSize: 12 }}>{String(this.state.error?.message || this.state.error)}</pre>
            <button onClick={() => window.location.reload()} style={{ padding: '11px 18px', border: 0, borderRadius: 8, background: '#173e33', color: '#fff' }}>Reload website</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/securedrop/sw.js', { scope: '/securedrop/', updateViaCache: 'none' });
      registration.update().catch(() => {});
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    } catch (error) {
      console.error('SecureDrop offline support could not be enabled:', error);
    }
  });
}
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <AppErrorBoundary><App /></AppErrorBoundary>
    </React.StrictMode>
  );
}
