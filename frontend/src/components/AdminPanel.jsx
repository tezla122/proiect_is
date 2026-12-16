import React, { useEffect, useState } from 'react';
import { VIBES_CONFIG } from '../vibesConfig.js';

const VIBE_OPTIONS = Object.entries(VIBES_CONFIG).map(([key, cfg]) => ({
  key,
  label: cfg.label,
  emoji: cfg.emoji
}));

const EMPTY_VENUE_FORM = {
  name: '',
  type: 'restaurant',
  vibe: 'cozy',
  cuisine: '',
  street: '',
  lat: '46.7712',
  lng: '23.6236',
  rating: '4.5',
  imageUrl: '',
  review: ''
};

export default function AdminPanel(props = {}) {
  const {
    isOpen = false,
    onClose = () => {},
    currentUser = null,
    onVenueCreated = () => {},
    onReceiptModerated = () => {}
  } = props || {};
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'receipts' | 'reservations' | 'venues' | 'rag'
  const [users, setUsers] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [receiptFilter, setReceiptFilter] = useState('PENDING'); // 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'
  const [zoomReceipt, setZoomReceipt] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [ragStats, setRagStats] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [venueForm, setVenueForm] = useState(EMPTY_VENUE_FORM);
  const [venueSubmitting, setVenueSubmitting] = useState(false);
  const [venueMsg, setVenueMsg] = useState(null); // { type: 'ok' | 'err', text }

  const loadAllData = async () => {
    const token = localStorage.getItem('cluj_auth_token');
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [usersRes, resvRes, ragRes, receiptsRes] = await Promise.all([
        fetch('/api/admin/users', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/reservations', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/rag/status'),
        fetch('/api/admin/receipts', { headers: { Authorization: `Bearer ${token}` } })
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
      if (receiptsRes.ok) {
        const receiptsData = await receiptsRes.json();
        setReceipts(Array.isArray(receiptsData) ? receiptsData : []);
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

  const handleModerateReceipt = async (receipt, decision) => {
    const token = localStorage.getItem('cluj_auth_token');
    const key = `${receipt.venueId}:${receipt.reviewId}`;
    setBusyId(key);
    setError('');
    try {
      const res = await fetch(`/api/admin/receipts/${receipt.venueId}/${receipt.reviewId}/${decision}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Validarea bonului a eșuat.');
      setReceipts((prev) =>
        prev.map((r) => (r.reviewId === data.reviewId && r.venueId === data.venueId ? data : r))
      );
      onReceiptModerated(data);
      // Refresh user points if rejected (clawback)
      if (decision === 'reject') {
        const usersRes = await fetch('/api/admin/users', { headers: { Authorization: `Bearer ${token}` } });
        if (usersRes.ok) {
          const usersData = await usersRes.json();
          if (Array.isArray(usersData)) setUsers(usersData);
        }
      }
    } catch (err) {
      setError(err.message || 'Eroare la validarea bonului.');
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

  const updateVenueField = (field, value) => {
    setVenueForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreateVenue = async (e) => {
    e.preventDefault();
    setVenueMsg(null);

    const lat = parseFloat(venueForm.lat);
    const lng = parseFloat(venueForm.lng);
    const rating = parseFloat(venueForm.rating);

    if (!venueForm.name.trim()) {
      setVenueMsg({ type: 'err', text: 'Numele localului este obligatoriu.' });
      return;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      setVenueMsg({ type: 'err', text: 'Coordonatele (lat, lng) trebuie să fie numere.' });
      return;
    }

    const payload = {
      name: venueForm.name.trim(),
      type: venueForm.type,
      vibe: venueForm.vibe,
      vibes: [venueForm.vibe],
      cuisine: venueForm.cuisine.trim(),
      street: venueForm.street.trim(),
      lat,
      lng,
      rating: Number.isNaN(rating) ? 0 : rating,
      imageUrl: venueForm.imageUrl.trim(),
      review: venueForm.review.trim()
    };

    setVenueSubmitting(true);
    try {
      const token = localStorage.getItem('cluj_auth_token');
      const res = await fetch('/api/admin/venues', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nu s-a putut adăuga localul.');

      onVenueCreated(data);
      setVenueMsg({ type: 'ok', text: `„${data.name}” a fost adăugat pe hartă (ID ${data.id}).` });
      setVenueForm((prev) => ({ ...EMPTY_VENUE_FORM, type: prev.type, vibe: prev.vibe }));

      // Refresh the RAG index counter shown in the header/KPIs
      try {
        const statusRes = await fetch('/api/rag/status');
        if (statusRes.ok) setRagStats(await statusRes.json());
      } catch { /* non-blocking */ }
    } catch (err) {
      setVenueMsg({ type: 'err', text: err.message || 'Eroare la adăugarea localului.' });
    } finally {
      setVenueSubmitting(false);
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
  const pendingReceiptsCount = receipts.filter((r) => r.receiptStatus === 'PENDING').length;
  const approvedReceiptsCount = receipts.filter((r) => r.receiptStatus === 'APPROVED').length;
  const rejectedReceiptsCount = receipts.filter((r) => r.receiptStatus === 'REJECTED').length;
  const filteredReceipts = receipts.filter((r) =>
    receiptFilter === 'ALL' ? true : r.receiptStatus === receiptFilter
  );

  return (
    <div className="admin-overlay" onClick={onClose}>
      <div className="admin-modal admin-command-center" onClick={(e) => e.stopPropagation()}>
        <button className="admin-close-btn" onClick={onClose}>✕</button>

        <div className="admin-header">
          <div className="admin-header-row">
            <div>
              <h2>Administrare</h2>
            </div>
            <button type="button" className="admin-refresh-btn" onClick={loadAllData} disabled={loading}>
              ↻ Reîncarcă
            </button>
          </div>

          <div className="admin-kpi-strip">
            <div className="admin-kpi"><span>Utilizatori</span><strong>{users.length}</strong><small>{activeCount} activi, {bannedCount} suspendați</small></div>
            <div className="admin-kpi"><span>Bonuri de validat</span><strong>{pendingReceiptsCount}</strong><small>{approvedReceiptsCount} aprobate, {rejectedReceiptsCount} respinse</small></div>
            <div className="admin-kpi"><span>Rezervări</span><strong>{reservations.length}</strong><small>{eventInquiriesCount} cereri de evenimente</small></div>
            <div className="admin-kpi"><span>Index RAG</span><strong>{ragStats?.indexedVenues || 398}</strong><small>{ragStats?.vocabularySize || '—'} termeni</small></div>
          </div>

          <div className="admin-tabs-bar">
            <button type="button" className={`admin-tab-btn ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
              Utilizatori ({users.length})
            </button>
            <button type="button" className={`admin-tab-btn ${activeTab === 'receipts' ? 'active' : ''}`} onClick={() => setActiveTab('receipts')}>
              🧾 Bonuri de validat {pendingReceiptsCount > 0 ? <span className="admin-pending-pill">{pendingReceiptsCount}</span> : `(${receipts.length})`}
            </button>
            <button type="button" className={`admin-tab-btn ${activeTab === 'reservations' ? 'active' : ''}`} onClick={() => setActiveTab('reservations')}>
              Rezervări și evenimente ({reservations.length})
            </button>
            <button type="button" className={`admin-tab-btn ${activeTab === 'venues' ? 'active' : ''}`} onClick={() => setActiveTab('venues')}>
              Adaugă local
            </button>
            <button type="button" className={`admin-tab-btn ${activeTab === 'rag' ? 'active' : ''}`} onClick={() => setActiveTab('rag')}>
              Index RAG
            </button>
          </div>
        </div>

        {error && <div className="admin-error">{error}</div>}

        {loading ? (
          <div className="admin-loading">Se încarcă datele de administrare...</div>
        ) : activeTab === 'users' ? (
          <div className="admin-tab-body">
            <div className="admin-search-bar">
              <input
                type="text"
                placeholder="Filtrează utilizatori după nume sau email"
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
                      <td><strong>{u.points || 0}</strong></td>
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
        ) : activeTab === 'receipts' ? (
          <div className="admin-tab-body">
            <div className="admin-receipt-filters">
              <button
                type="button"
                className={`admin-filter-pill ${receiptFilter === 'PENDING' ? 'active' : ''}`}
                onClick={() => setReceiptFilter('PENDING')}
              >
                ⏳ În așteptare ({pendingReceiptsCount})
              </button>
              <button
                type="button"
                className={`admin-filter-pill ${receiptFilter === 'APPROVED' ? 'active' : ''}`}
                onClick={() => setReceiptFilter('APPROVED')}
              >
                ✓ Aprobate ({approvedReceiptsCount})
              </button>
              <button
                type="button"
                className={`admin-filter-pill ${receiptFilter === 'REJECTED' ? 'active' : ''}`}
                onClick={() => setReceiptFilter('REJECTED')}
              >
                ✕ Respinse ({rejectedReceiptsCount})
              </button>
              <button
                type="button"
                className={`admin-filter-pill ${receiptFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setReceiptFilter('ALL')}
              >
                Toate ({receipts.length})
              </button>
            </div>

            {filteredReceipts.length === 0 ? (
              <div className="admin-loading">
                {receiptFilter === 'PENDING'
                  ? 'Nu există bonuri în așteptare de validare. Când un utilizator încarcă un bon fiscal la o recenzie, acesta apare automat aici.'
                  : 'Nu există bonuri în această categorie.'}
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Bon</th>
                      <th>Local</th>
                      <th>Autor</th>
                      <th>Recenzie</th>
                      <th>Status</th>
                      <th>Acțiuni</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReceipts.map((r) => {
                      const key = `${r.venueId}:${r.reviewId}`;
                      const isPending = r.receiptStatus === 'PENDING';
                      return (
                        <tr key={key}>
                          <td>
                            {r.receiptImageUrl ? (
                              <button
                                type="button"
                                className="admin-receipt-thumb-btn"
                                title="Click pentru zoom pe bon"
                                onClick={() => setZoomReceipt(r)}
                              >
                                <img src={r.receiptImageUrl} alt="Bon fiscal" className="admin-receipt-thumb" />
                              </button>
                            ) : (
                              <span className="admin-muted">—</span>
                            )}
                          </td>
                          <td>
                            <strong>{r.venueName}</strong>
                            <br />
                            <small className="admin-muted">{r.rating}★ · {r.date}</small>
                          </td>
                          <td>
                            {r.author}
                            <br />
                            <small className="admin-muted">+{r.pointsEarned} pct</small>
                          </td>
                          <td className="admin-receipt-comment">{r.comment}</td>
                          <td>
                            {r.receiptStatus === 'PENDING' ? (
                              <span className="status-pill pending">⏳ În așteptare</span>
                            ) : r.receiptStatus === 'APPROVED' ? (
                              <span className="status-pill active">✓ Validat</span>
                            ) : (
                              <span className="status-pill banned">✕ Respins</span>
                            )}
                          </td>
                          <td>
                            {isPending ? (
                              <div className="admin-receipt-actions">
                                <button
                                  type="button"
                                  className="admin-action-btn restore"
                                  disabled={busyId === key}
                                  onClick={() => handleModerateReceipt(r, 'approve')}
                                >
                                  {busyId === key ? '...' : '✓ Aprobă'}
                                </button>
                                <button
                                  type="button"
                                  className="admin-action-btn ban"
                                  disabled={busyId === key}
                                  title="Respinge bonul, elimină ștampila și retrage punctele bonus"
                                  onClick={() => handleModerateReceipt(r, 'reject')}
                                >
                                  {busyId === key ? '...' : '✕ Respinge'}
                                </button>
                              </div>
                            ) : (
                              <span className="admin-muted">Verificat</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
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
                      <th>Data și ora</th>
                      <th>Pers.</th>
                      <th>Tip / plată</th>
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
                            <span className="role-pill admin">Eveniment ({r.eventType || 'Custom'})</span>
                          ) : r.paymentType === 'DEPOSIT_PAID' ? (
                            <span className="status-pill active">Card 50 RON</span>
                          ) : r.paymentType === 'VIP_POINTS_REDEEMED' ? (
                            <span className="role-pill user">100 pct VIP</span>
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
        ) : activeTab === 'venues' ? (
          <div className="admin-tab-body admin-venue-panel">
            <form className="admin-venue-form" onSubmit={handleCreateVenue}>
              <p className="admin-venue-hint">
                Adaugă un local nou pe hartă. Apare imediat în listă și în motorul RAG.
              </p>

              {venueMsg && (
                <div className={`admin-venue-msg ${venueMsg.type === 'ok' ? 'ok' : 'err'}`}>
                  {venueMsg.text}
                </div>
              )}

              <div className="admin-venue-grid">
                <label className="admin-venue-field span-2">
                  <span>Nume *</span>
                  <input
                    type="text"
                    value={venueForm.name}
                    onChange={(e) => updateVenueField('name', e.target.value)}
                    placeholder="ex. Trattoria del Centro"
                    required
                  />
                </label>

                <label className="admin-venue-field">
                  <span>Tip *</span>
                  <select value={venueForm.type} onChange={(e) => updateVenueField('type', e.target.value)}>
                    <option value="restaurant">Restaurant</option>
                    <option value="cafe">Cafenea</option>
                  </select>
                </label>

                <label className="admin-venue-field">
                  <span>Vibe principal *</span>
                  <select value={venueForm.vibe} onChange={(e) => updateVenueField('vibe', e.target.value)}>
                    {VIBE_OPTIONS.map((v) => (
                      <option key={v.key} value={v.key}>
                        {v.emoji} {v.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="admin-venue-field">
                  <span>Bucătărie</span>
                  <input
                    type="text"
                    value={venueForm.cuisine}
                    onChange={(e) => updateVenueField('cuisine', e.target.value)}
                    placeholder="ex. italian, pizza"
                  />
                </label>

                <label className="admin-venue-field">
                  <span>Adresă / stradă</span>
                  <input
                    type="text"
                    value={venueForm.street}
                    onChange={(e) => updateVenueField('street', e.target.value)}
                    placeholder="ex. Strada Napoca 8A"
                  />
                </label>

                <label className="admin-venue-field">
                  <span>Latitudine *</span>
                  <input
                    type="number"
                    step="0.00001"
                    value={venueForm.lat}
                    onChange={(e) => updateVenueField('lat', e.target.value)}
                    placeholder="46.7712"
                    required
                  />
                </label>

                <label className="admin-venue-field">
                  <span>Longitudine *</span>
                  <input
                    type="number"
                    step="0.00001"
                    value={venueForm.lng}
                    onChange={(e) => updateVenueField('lng', e.target.value)}
                    placeholder="23.6236"
                    required
                  />
                </label>

                <label className="admin-venue-field">
                  <span>Rating inițial (0–5)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={venueForm.rating}
                    onChange={(e) => updateVenueField('rating', e.target.value)}
                  />
                </label>

                <label className="admin-venue-field span-2">
                  <span>URL imagine (opțional)</span>
                  <input
                    type="url"
                    value={venueForm.imageUrl}
                    onChange={(e) => updateVenueField('imageUrl', e.target.value)}
                    placeholder="Lasă gol pentru o imagine automată"
                  />
                </label>

                <label className="admin-venue-field span-2">
                  <span>Descriere scurtă / recenzie (opțional)</span>
                  <textarea
                    rows={2}
                    value={venueForm.review}
                    onChange={(e) => updateVenueField('review', e.target.value)}
                    placeholder="O frază despre atmosferă și mâncare"
                  />
                </label>
              </div>

              <button type="submit" className="admin-venue-submit" disabled={venueSubmitting}>
                {venueSubmitting ? 'Se adaugă...' : 'Adaugă localul'}
              </button>
            </form>
          </div>
        ) : (
          <div className="admin-tab-body admin-rag-panel">
            <div className="admin-rag-card">
              <h3>Motor RAG</h3>
              <div className="admin-rag-grid">
                <div><span>Motor activ:</span><strong>{ragStats?.engineMode || 'Hybrid TF-IDF'}</strong></div>
                <div><span>Cheie Gemini:</span><strong>{ragStats?.geminiConfigured ? 'Configurată' : 'Mod local (fără cheie)'}</strong></div>
                <div><span>Localuri indexate:</span><strong>{ragStats?.indexedVenues || 0}</strong></div>
                <div><span>Recenzii indexate:</span><strong>{ragStats?.indexedReviews || 0} ({ragStats?.trustedReviews || 0} verificate)</strong></div>
                <div><span>Vocabular:</span><strong>{ragStats?.vocabularySize || 0} termeni unici</strong></div>
                <div><span>Reindexare automată:</span><strong>Activă la fiecare recenzie și vot</strong></div>
              </div>
              <button
                type="button"
                className="admin-reindex-btn"
                onClick={handleReindexRag}
                disabled={reindexing}
              >
                {reindexing ? 'Se reindexează vectorii...' : 'Reindexează Vector Store acum'}
              </button>
            </div>
          </div>
        )}
      </div>

      {zoomReceipt && (
        <div className="admin-receipt-lightbox" onClick={() => setZoomReceipt(null)}>
          <div className="admin-receipt-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-receipt-lightbox-head">
              <div>
                <strong>🧾 Bon fiscal — {zoomReceipt.venueName}</strong>
                <small> · {zoomReceipt.author} ({zoomReceipt.rating}★)</small>
              </div>
              <button type="button" className="admin-close-btn" onClick={() => setZoomReceipt(null)}>✕</button>
            </div>
            <img src={zoomReceipt.receiptImageUrl} alt="Bon fiscal mărit" className="admin-receipt-lightbox-img" />
            {zoomReceipt.receiptStatus === 'PENDING' && (
              <div className="admin-receipt-lightbox-actions">
                <button
                  type="button"
                  className="admin-action-btn restore"
                  onClick={async () => {
                    await handleModerateReceipt(zoomReceipt, 'approve');
                    setZoomReceipt(null);
                  }}
                >
                  ✓ Aprobă bonul
                </button>
                <button
                  type="button"
                  className="admin-action-btn ban"
                  onClick={async () => {
                    await handleModerateReceipt(zoomReceipt, 'reject');
                    setZoomReceipt(null);
                  }}
                >
                  ✕ Respinge și retrage punctele bonus
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
