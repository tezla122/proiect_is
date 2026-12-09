import React, { useEffect, useState } from 'react';

export default function AdminPanel(props = {}) {
  const { isOpen = false, onClose = () => {}, currentUser = null } = props || {};
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'reservations' | 'rag'
  const [users, setUsers] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [ragStats, setRagStats] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadAllData = async () => {
    const token = localStorage.getItem('cluj_auth_token');
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [usersRes, resvRes, ragRes] = await Promise.all([
        fetch('/api/admin/users', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/reservations', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/rag/status')
      ]);

      const usersData = await usersRes.json();
      if (!usersRes.ok) throw new Error(usersData.error || 'Nu s-au putut încărca utilizatorii.');
      setUsers(Array.isArray(usersData) ? usersData : []);

      if (resvRes.ok) {
        const resvData = await resvRes.json();
        setReservations(Array.isArray(resvData) ? resvData : []);
      }
      if (ragRes.ok) {
        setRagStats(await ragRes.json());
      }
    } catch (err) {
      setError(err.message || 'Eroare la încărcare.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && currentUser?.role === 'ADMIN') {
      loadAllData();
    }
  }, [isOpen, currentUser]);

  if (!isOpen || !currentUser || currentUser.role !== 'ADMIN') return null;

  const handleAction = async (userId, action) => {
    const token = localStorage.getItem('cluj_auth_token');
    setBusyId(userId);
    setError('');
    try {
      const res = await fetch(`/api/admin/users/${userId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Acțiunea ${action} a eșuat.`);
      setUsers((prev) => prev.map((u) => (u.id === data.id ? data : u)));
    } catch (err) {
      setError(err.message || 'Eroare.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReindexRag = async () => {
    setReindexing(true);
    try {
      const token = localStorage.getItem('cluj_auth_token');
      const res = await fetch('/api/rag/reindex', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setRagStats(await res.json());
      else setError('Nu s-a putut reindexa motorul RAG (acces interzis).');
    } catch {
      setError('Nu s-a putut reindexa motorul RAG.');
    } finally {
      setReindexing(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase().trim();
    if (!q) return true;
    return (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
  });

  const activeCount = users.filter((u) => !u.banned).length;
  const bannedCount = users.filter((u) => u.banned).length;
  const eventInquiriesCount = reservations.filter((r) => r.paymentType === 'CUSTOM_INQUIRY').length;

  return (
    <div className="admin-overlay" onClick={onClose}>
      <div className="admin-modal admin-command-center" onClick={(e) => e.stopPropagation()}>
        <button className="admin-close-btn" onClick={onClose}>✕</button>

        <div className="admin-header">
          <div className="admin-header-row">
            <div>
              <h2>🛡️ Centru de Comandă Administrator</h2>
              <p>Moderare utilizatori, monitorizare rezervări/evenimente &amp; motor Hybrid RAG</p>
            </div>
            <button type="button" className="admin-refresh-btn" onClick={loadAllData} disabled={loading}>
              ↻ Reîncarcă
            </button>
          </div>

          <div className="admin-kpi-strip">
            <div className="admin-kpi"><span>Utilizatori</span><strong>{users.length}</strong><small>{activeCount} activi • {bannedCount} suspendați</small></div>
            <div className="admin-kpi"><span>Rezervări</span><strong>{reservations.length}</strong><small>{eventInquiriesCount} cereri evenimente</small></div>
            <div className="admin-kpi"><span>Index RAG</span><strong>{ragStats?.indexedVenues || 398}</strong><small>{ragStats?.vocabularySize || '—'} termeni vectoriali</small></div>
          </div>

          <div className="admin-tabs-bar">
            <button type="button" className={`admin-tab-btn ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
              👥 Utilizatori ({users.length})
            </button>
            <button type="button" className={`admin-tab-btn ${activeTab === 'reservations' ? 'active' : ''}`} onClick={() => setActiveTab('reservations')}>
              📅 Rezervări &amp; Evenimente ({reservations.length})
            </button>
            <button type="button" className={`admin-tab-btn ${activeTab === 'rag' ? 'active' : ''}`} onClick={() => setActiveTab('rag')}>
              🧠 RAG Vector Store
            </button>
          </div>
        </div>

        {error && <div className="admin-error">⚠️ {error}</div>}

        {loading ? (
          <div className="admin-loading">Se încarcă datele de administrare...</div>
        ) : activeTab === 'users' ? (
          <div className="admin-tab-body">
            <div className="admin-search-bar">
              <input
                type="text"
                placeholder="🔍 Filtrează utilizatori după nume sau email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nume</th>
                    <th>Email</th>
                    <th>Puncte</th>
                    <th>Rol</th>
                    <th>Status</th>
                    <th>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className={u.banned ? 'banned-row' : ''}>
                      <td>
                        <div className="admin-user-cell">
                          <img src={u.avatar} alt="" className="admin-avatar" />
                          <span>{u.name}</span>
                        </div>
                      </td>
                      <td>{u.email}</td>
                      <td><strong>💎 {u.points || 0}</strong></td>
                      <td>
                        <span className={`role-pill ${u.role === 'ADMIN' ? 'admin' : 'user'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        {u.banned ? (
                          <span className="status-pill banned">Suspendat</span>
                        ) : (
                          <span className="status-pill active">Activ</span>
                        )}
                      </td>
                      <td>
                        {u.role === 'ADMIN' ? (
                          <span className="admin-muted">—</span>
                        ) : u.banned ? (
                          <button
                            className="admin-action-btn restore"
                            disabled={busyId === u.id}
                            onClick={() => handleAction(u.id, 'restore')}
                          >
                            {busyId === u.id ? '...' : 'Restaurează'}
                          </button>
                        ) : (
                          <button
                            className="admin-action-btn ban"
                            disabled={busyId === u.id || u.id === currentUser.id}
                            onClick={() => handleAction(u.id, 'ban')}
                          >
                            {busyId === u.id ? '...' : 'Ban'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'reservations' ? (
          <div className="admin-tab-body">
            {reservations.length === 0 ? (
              <div className="admin-loading">Nu există rezervări înregistrate încă.</div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Cod</th>
                      <th>Local</th>
                      <th>Oaspete</th>
                      <th>Data &amp; Ora</th>
                      <th>Pers.</th>
                      <th>Tip / Plată</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.map((r) => (
                      <tr key={r.id}>
                        <td><code>{r.id}</code></td>
                        <td><strong>{r.venueName}</strong></td>
                        <td>{r.guestName}<br /><small className="admin-muted">{r.guestPhone}</small></td>
                        <td>{r.date}<br /><small className="admin-muted">{r.time}</small></td>
                        <td>{r.partySize}</td>
                        <td>
                          {r.paymentType === 'CUSTOM_INQUIRY' ? (
                            <span className="role-pill admin">🥂 Eveniment ({r.eventType || 'Custom'})</span>
                          ) : r.paymentType === 'DEPOSIT_PAID' ? (
                            <span className="status-pill active">💳 Card 50 RON</span>
                          ) : r.paymentType === 'VIP_POINTS_REDEEMED' ? (
                            <span className="role-pill user">⭐ 100 Pct VIP</span>
                          ) : (
                            <span className="admin-muted">Gratuit</span>
                          )}
                        </td>
                        <td><span className="status-pill active">{r.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="admin-tab-body admin-rag-panel">
            <div className="admin-rag-card">
              <h3>🧠 Stare Motor Hybrid RAG (TF-IDF Cosine + Ontologie)</h3>
              <div className="admin-rag-grid">
                <div><span>Motor activ:</span><strong>{ragStats?.engineMode || 'Hybrid TF-IDF'}</strong></div>
                <div><span>Cheie Gemini LLM:</span><strong>{ragStats?.geminiConfigured ? '✅ Configurată' : '⚙️ Mod Local Grounded (fără cheie)'}</strong></div>
                <div><span>Localuri indexate:</span><strong>{ragStats?.indexedVenues || 0}</strong></div>
                <div><span>Recenzii indexate:</span><strong>{ragStats?.indexedReviews || 0} ({ragStats?.trustedReviews || 0} verificate)</strong></div>
                <div><span>Dimensiune vocabular:</span><strong>{ragStats?.vocabularySize || 0} termeni unici</strong></div>
                <div><span>Reindexare automată:</span><strong>✅ Activă la fiecare recenzie &amp; vot</strong></div>
              </div>
              <button
                type="button"
                className="admin-reindex-btn"
                onClick={handleReindexRag}
                disabled={reindexing}
              >
                {reindexing ? 'Se reindexează vectorii...' : '⚡ Reindexează Vector Store acum'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
