import React, { useState } from 'react';

export default function AuthModal(props = {}) {
  const { isOpen = false, onClose = () => {}, onAuthSuccess = () => {} } = props || {};
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const url = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const payload = mode === 'login'
      ? { email, password }
      : { name, email, password };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Autentificarea a eșuat.');
      }

      // Success
      localStorage.setItem('cluj_auth_token', data.token);
      localStorage.setItem('cluj_auth_user', JSON.stringify(data.user));
      onAuthSuccess(data.user, data.token);
      onClose();
    } catch (err) {
      setError(err.message || 'Eroare la conectare.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alex@cluj.ro', password: 'password123' })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('cluj_auth_token', data.token);
        localStorage.setItem('cluj_auth_user', JSON.stringify(data.user));
        onAuthSuccess(data.user, data.token);
        onClose();
      } else {
        // Fallback demo local user
        const demoUser = {
          id: 'user-demo-1',
          name: 'Alexandru Popescu',
          email: 'alex@cluj.ro',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
          favorites: [1, 3, 4]
        };
        onAuthSuccess(demoUser, 'demo-token');
        onClose();
      }
    } catch (e) {
      const demoUser = {
        id: 'user-demo-1',
        name: 'Alexandru Popescu',
        email: 'alex@cluj.ro',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        favorites: [1, 3, 4]
      };
      onAuthSuccess(demoUser, 'demo-token');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-overlay" onClick={onClose}>
      <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
        <button className="auth-close-btn" onClick={onClose}>✕</button>

        <div className="auth-header">
          <div className="auth-icon-wrap">📍</div>
          <h2>Cluj Explorer Pass</h2>
          <p>Salvează restaurante favorite, scrie recenzii și rezervă mese</p>
        </div>

        <div className="auth-tabs">
          <button
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Conectare
          </button>
          <button
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setError(''); }}
          >
            Cont Nou
          </button>
        </div>

        {error && <div className="auth-error-badge">⚠️ {error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="auth-input-group">
              <label>Nume complet</label>
              <input
                type="text"
                placeholder="ex: Victor Stoica"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="auth-input-group">
            <label>Adresă email</label>
            <input
              type="email"
              placeholder="nume@exemplu.ro"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-input-group">
            <label>Parolă</label>
            <input
              type="password"
              placeholder="Minim 4 caractere"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? 'Se procesează...' : (mode === 'login' ? 'Autentificare' : 'Creează contul')}
          </button>
        </form>

        <div className="auth-divider">
          <span>sau</span>
        </div>

        <button type="button" className="demo-account-btn" onClick={handleDemoLogin} disabled={loading}>
          🚀 Conectare rapidă cu Cont Demo (Alexandru Popescu)
        </button>
      </div>
    </div>
  );
}
