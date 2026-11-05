import React, { useState } from 'react';

export default function ReservationModal(props = {}) {
  const {
    isOpen = false,
    venue = null,
    currentUser = null,
    onClose = () => {},
    onReservationSuccess = () => {}
  } = props || {};

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('19:30');
  const [partySize, setPartySize] = useState(2);
  const [seatingArea, setSeatingArea] = useState('Interior');
  const [specialRequests, setSpecialRequests] = useState('');
  const [guestName, setGuestName] = useState(currentUser?.name || '');
  const [guestEmail, setGuestEmail] = useState(currentUser?.email || '');
  const [guestPhone, setGuestPhone] = useState('0721 000 000');
  const [paymentType, setPaymentType] = useState('FREE_RESERVATION');
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !venue) return null;

  const timeSlots = ['12:00', '13:00', '14:00', '18:00', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  const seatingAreas = [
    { id: 'Interior', label: 'Interior intim 🕯️' },
    { id: 'Terasă', label: 'Terasă / Grădină 🌿' },
    { id: 'Geam', label: 'Lângă geam 🪟' },
    { id: 'Liniștit', label: 'Zonă nefumători / Liniște 🚭' }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (paymentType === 'VIP_POINTS') {
      if (!currentUser) {
        setErrorMsg('Trebuie să fii conectat pentru a folosi Punctele Explorer.');
        return;
      }
      if ((currentUser.points || 0) < 100) {
        setErrorMsg(`Puncte insuficiente! Ai ${currentUser.points || 0} puncte, dar sunt necesare 100.`);
        return;
      }
    }

    setIsProcessing(true);

    const payload = {
      venueId: venue.id,
      venueName: venue.name,
      guestName: guestName.trim() || 'Oaspete Cluj',
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim(),
      date,
      time,
      partySize: Number(partySize),
      seatingArea,
      specialRequests: specialRequests.trim(),
      paymentType
    };

    const token = localStorage.getItem('cluj_auth_token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la procesarea rezervării.');

      const reservation = data.reservation || data;
      const checkoutUrl = data.checkoutUrl;

      if (paymentType === 'DEPOSIT_PAID' && checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }

      setConfirmedReservation(reservation);
      if (onReservationSuccess) onReservationSuccess(reservation);
    } catch (err) {
      setErrorMsg(err.message || 'Eroare la rezervare.');
    } finally {
      setIsProcessing(false);
    }
  };

  const isPending = confirmedReservation?.status === 'PENDING_PAYMENT';
  const isPaid = confirmedReservation?.paymentStatus === 'PAID'
    || (confirmedReservation?.paymentType === 'DEPOSIT_PAID' && confirmedReservation?.status === 'CONFIRMED');
  const isPoints = confirmedReservation?.paymentType === 'VIP_POINTS_REDEEMED'
    || confirmedReservation?.paymentStatus === 'POINTS';

  const submitLabel = isProcessing
    ? 'Se procesează...'
    : paymentType === 'DEPOSIT_PAID'
      ? '🔒 Plătește garanția 50 RON (Stripe test)'
      : paymentType === 'VIP_POINTS'
        ? '⭐ Confirmă Rezervarea VIP cu 100 Puncte'
        : '✓ Confirmă Rezervarea Gratuită';

  return (
    <div className="reservation-overlay" onClick={onClose}>
      <div className="reservation-modal" onClick={(e) => e.stopPropagation()}>
        <button className="reservation-close-btn" onClick={onClose}>✕</button>

        <div className="reservation-banner" style={{ backgroundImage: `url(${venue.imageUrl})` }}>
          <div className="reservation-banner-overlay">
            <span className="res-badge">Rezervare Masă</span>
            <h2>{venue.name}</h2>
            <p>📍 {venue.street} • <em>{venue.cuisine}</em></p>
          </div>
        </div>

        {confirmedReservation ? (
          <div className="confirmation-ticket-wrap">
            <div className="success-icon-badge">✓</div>
            <h3>{isPending ? 'Rezervare creată — așteaptă plata' : 'Rezervare Confirmată cu Succes!'}</h3>
            <div className="digital-ticket">
              <div className="ticket-header-row">
                <span className="brand-logo">CLUJ EXPLORER PASS</span>
                <span className="ticket-id-badge">{confirmedReservation.id}</span>
              </div>
              <div className="ticket-main-grid">
                <div><span className="lbl">Local</span><div className="val">{venue.name}</div></div>
                <div><span className="lbl">Oaspete</span><div className="val">{confirmedReservation.guestName}</div></div>
                <div><span className="lbl">Data &amp; Ora</span><div className="val">{confirmedReservation.date} la {confirmedReservation.time}</div></div>
                <div><span className="lbl">Locuri</span><div className="val">{confirmedReservation.partySize} persoane ({confirmedReservation.seatingArea})</div></div>
              </div>
              <div className="ticket-footer-row">
                {isPoints ? (
                  <span className="pay-status paid">⭐ VIP cu 100 Puncte Explorer</span>
                ) : confirmedReservation.paymentType === 'DEPOSIT_PAID' ? (
                  <span className={`pay-status ${isPaid ? 'paid' : 'pending'}`}>
                    {isPaid ? <>💳 Garanție 50 RON (Stripe)</> : <>⏳ Plată Stripe în așteptare</>}
                  </span>
                ) : (
                  <span className="pay-status free">✓ Rezervare Standard</span>
                )}
                <span className="status-confirmed">STATUS: {confirmedReservation.status || 'CONFIRMED'}</span>
              </div>
            </div>
            <button className="close-ticket-btn" onClick={onClose}>Gata, închide fereastra</button>
          </div>
        ) : (
          <form className="reservation-form" onSubmit={handleSubmit}>
            {errorMsg && <div className="reservation-error-badge">⚠️ {errorMsg}</div>}

            <div className="res-step-title">1. Detalii rezervare</div>
            <div className="res-row">
              <div className="res-col">
                <label>Data:</label>
                <input type="date" value={date} min={new Date().toISOString().split('T')[0]} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div className="res-col">
                <label>Număr persoane:</label>
                <select value={partySize} onChange={(e) => setPartySize(e.target.value)}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'persoană' : 'persoane'}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="res-col full-width">
              <label>Alege ora:</label>
              <div className="time-slots-grid">
                {timeSlots.map((ts) => (
                  <button type="button" key={ts} className={`time-slot-btn ${time === ts ? 'active' : ''}`} onClick={() => setTime(ts)}>{ts}</button>
                ))}
              </div>
            </div>

            <div className="res-col full-width">
              <label>Zonă preferată:</label>
              <div className="seating-grid">
                {seatingAreas.map((sa) => (
                  <button type="button" key={sa.id} className={`seating-btn ${seatingArea === sa.id ? 'active' : ''}`} onClick={() => setSeatingArea(sa.id)}>{sa.label}</button>
                ))}
              </div>
            </div>

            <div className="res-step-title" style={{ marginTop: '16px' }}>2. Date de contact</div>
            <div className="res-row">
              <div className="res-col">
                <label>Nume complet:</label>
                <input type="text" value={guestName} onChange={(e) => setGuestName(e.target.value)} required />
              </div>
              <div className="res-col">
                <label>Telefon:</label>
                <input type="tel" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} required />
              </div>
            </div>
            <div className="res-col full-width">
              <label>Mențiuni speciale (opțional):</label>
              <input type="text" value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} />
            </div>

            <div className="res-step-title" style={{ marginTop: '18px' }}>3. Tip Rezervare &amp; Plată</div>
            <div className="payment-options-grid">
              <div className={`payment-option-card ${paymentType === 'FREE_RESERVATION' ? 'selected' : ''}`} onClick={() => setPaymentType('FREE_RESERVATION')}>
                <div className="opt-radio">{paymentType === 'FREE_RESERVATION' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>Rezervare Standard (Gratuită)</h4>
                  <p>Plată direct la local.</p>
                  <span className="price-tag free">0 RON</span>
                </div>
              </div>

              <div className={`payment-option-card ${paymentType === 'DEPOSIT_PAID' ? 'selected' : ''}`} onClick={() => setPaymentType('DEPOSIT_PAID')}>
                <div className="opt-radio">{paymentType === 'DEPOSIT_PAID' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>Garanție Masă VIP (Stripe)</h4>
                  <p>Redirect către Stripe Checkout (test mode). 50 RON.</p>
                  <span className="price-tag vip">50 RON depozit</span>
                </div>
              </div>

              <div className={`payment-option-card ${paymentType === 'VIP_POINTS' ? 'selected' : ''}`} onClick={() => setPaymentType('VIP_POINTS')}>
                <div className="opt-radio">{paymentType === 'VIP_POINTS' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>⭐ Rezervare VIP cu Puncte Explorer</h4>
                  <p>Fără card — consumă 100 puncte din cont.</p>
                  <span className="price-tag points">100 Puncte</span>
                  <div className="points-balance-hint">
                    Soldul tău: <strong>{currentUser?.points || 0} pct</strong>{' '}
                    {(!currentUser || currentUser.points < 100) ? '⚠️' : '✓'}
                  </div>
                </div>
              </div>
            </div>

            {paymentType === 'DEPOSIT_PAID' && (
              <div className="stripe-info-box">
                <strong>Stripe Test Mode</strong>
                <p>Card test: <code>4242 4242 4242 4242</code>, orice dată viitoare, orice CVC.</p>
              </div>
            )}

            <button type="submit" className="confirm-booking-btn" disabled={isProcessing}>{submitLabel}</button>
          </form>
        )}
      </div>
    </div>
  );
}
