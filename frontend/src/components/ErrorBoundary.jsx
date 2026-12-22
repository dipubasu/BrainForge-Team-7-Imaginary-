import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, infoStack: '' };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    document.documentElement.classList.remove('ns-theme-flooding', 'ns-profile-morphing');
    this.setState({ error, infoStack: info?.componentStack || '' });
    console.error('[NagarSetu Crash]', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const msg = this.state.error?.message || String(this.state.error);
    const detail = `${this.state.error?.stack || ''}\n${this.state.infoStack || ''}`.trim();

    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#18130F',
          color: '#F2ECE2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '680px',
            width: '100%',
            background: '#231C16',
            border: '1px solid #4A3B31',
            borderRadius: '20px',
            padding: '24px',
          }}
        >
          <h2 style={{ margin: '0 0 8px', color: '#EC8674', fontSize: '20px' }}>
            Logout / Login Crash Caught
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: '14px', color: '#FAF6EE', fontWeight: 700 }}>
            {msg}
          </p>
          <pre
            style={{
              margin: '0 0 16px',
              padding: '12px',
              background: '#18130F',
              borderRadius: '12px',
              fontSize: '11.5px',
              color: '#D2C5B4',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              maxHeight: '280px',
            }}
          >
            {detail}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '9px 18px',
              borderRadius: '999px',
              border: 'none',
              background: '#6E5642',
              color: '#FAF6EE',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
}
