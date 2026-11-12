import React, { useEffect, useState } from 'react';

export default function AdminPanel(props = {}) {
  const { isOpen = false, onClose = () => {}, currentUser = null } = props || {};
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadUsers = async () => {
    const token = localStorage.getItem('cluj_auth_token');
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Nu s-au putut încărca utilizatorii.');
      }
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Eroare la încărcare.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && currentUser?.role === 'ADMIN') {
      loadUsers();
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
      if (!res.ok) {
        throw new Error(data.error || `Acțiunea ${action} a eșuat.`);
      }
      setUsers((prev) => prev.map((u) => (u.id === data.id ? data : u)));
    } catch (err) {
      setError(err.message || 'Eroare.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="admin-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <button className="admin-close-btn" onClick={onClose}>✕</button>

        <div className="admin-header">
          <h2>Panou Administrator</h2>
          <p>Gestionează conturile: ban / restaurare</p>
        </div>

        {error && <div className="admin-error">⚠️ {error}</div>}

        {loading ? (
          <div className="admin-loading">Se încarcă utilizatorii...</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nume</th>
                  <th>Email</th>
                  <th>Rol</th>
                  <th>Status</th>
                  <th>Acțiuni</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.banned ? 'banned-row' : ''}>
                    <td>
                      <div className="admin-user-cell">
                        <img src={u.avatar} alt="" className="admin-avatar" />
                        <span>{u.name}</span>
                      </div>
                    </td>
                    <td>{u.email}</td>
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
        )}
      </div>
    </div>
  );
}
