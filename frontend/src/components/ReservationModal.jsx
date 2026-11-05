import React, { useState } from 'react';
import { validateLuhn, detectCardBrand, formatCardNumber, formatExpiry } from '../utils/luhn.js';

export default function ReservationModal(props = {}) {
  const {
    isOpen = false,
    venue = null,
    currentUser = null,
    onClose = () => {},
    onReservationSuccess = () => {}
  } = props || {};
  const [date, setDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [time, setTime] = useState('19:30');
  const [partySize, setPartySize] = useState(2);
  const [seatingArea, setSeatingArea] = useState('Interior');
  const [specialRequests, setSpecialRequests] = useState('');
  const [guestName, setGuestName] = useState(currentUser?.name || '');
  const [guestEmail, setGuestEmail] = useState(currentUser?.email || '');
  const [guestPhone, setGuestPhone] = useState('0721 000 000');

  // Payment Options
  const [paymentType, setPaymentType] = useState('FREE_RESERVATION'); // 'FREE_RESERVATION' | 'DEPOSIT_PAID'
  
  // Card Details
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState(currentUser?.name || '');
  const [cardExp, setCardExp] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [isFlipped, setIsFlipped] = useState(false);

  // States
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !venue) return null;

  const cardClean = cardNumber.replace(/\D/g, '');
  const isLuhnValid = cardClean.length >= 13 ? validateLuhn(cardNumber) : null;
  const cardBrandInfo = detectCardBrand(cardNumber);

  const timeSlots = ['12:00', '13:00', '14:00', '18:00', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  const seatingAreas = [
    { id: 'Interior', label: 'Interior intim 🕯️' },
    { id: 'Terasă', label: 'Terasă / Grădină 🌿' },
    { id: 'Geam', label: 'Lângă geam 🪟' },
    { id: 'Liniștit', label: 'Zonă nefumători / Liniște 🚭' }
  ];

  const handleApplyTestCard = (type) => {
    if (type === 'visa') {
      setCardNumber(formatCardNumber('4532015000000000'));
      setCardHolder('ALEXANDRU POPESCU');
      setCardExp('12/28');
      setCardCvv('789');
    } else {
      setCardNumber(formatCardNumber('5555555555554444'));
      setCardHolder('ALEXANDRU POPESCU');
      setCardExp('09/27');
      setCardCvv('456');
    }
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (paymentType === 'DEPOSIT_PAID') {
      if (!isLuhnValid) {
        setErrorMsg('Numărul de card introdus nu este valid conform algoritmului Luhn (Mod 10 Checksum). Te rugăm să corectezi cifrele.');
        return;
      }
      if (!cardExp.match(/^(0[1-9]|1[0-2])\/([0-9]{2})$/)) {
        setErrorMsg('Data de expirare a cardului este invalidă (format cerut: MM/YY).');
        return;
      }
      if (cardCvv.length < 3) {
        setErrorMsg('Codul de securitate CVV este obligatoriu (3 cifre).');
        return;
      }
    }

    if (paymentType === 'VIP_POINTS') {
      if (!currentUser) {
        setErrorMsg('Trebuie să fii conectat pentru a folosi Punctele Explorer.');
        return;
      }
      if ((currentUser.points || 0) < 100) {
        setErrorMsg(`Puncte insuficiente! Ai ${currentUser.points || 0} puncte, dar sunt necesare 100 de puncte pentru Rezervarea VIP.`);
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
      paymentType,
      depositAmount: paymentType === 'DEPOSIT_PAID' ? 50.0 : 0.0,
      cardNumber: paymentType === 'DEPOSIT_PAID' ? cardNumber : null,
      cardHolder: paymentType === 'DEPOSIT_PAID' ? cardHolder : null,
      cardExp: paymentType === 'DEPOSIT_PAID' ? cardExp : null,
      cardCvv: paymentType === 'DEPOSIT_PAID' ? cardCvv : null
    };

    const token = localStorage.getItem('cluj_auth_token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      // Simulate realistic payment gateway processing delay
      if (paymentType === 'DEPOSIT_PAID') {
        await new Promise((r) => setTimeout(r, 1200));
      }

      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Eroare la procesarea rezervării.');
      }

      const reservation = await res.json();
      setConfirmedReservation(reservation);
      if (onReservationSuccess) onReservationSuccess(reservation);
    } catch (err) {
      setErrorMsg(err.message || 'Eroare la rezervare.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="reservation-overlay" onClick={onClose}>
      <div className="reservation-modal" onClick={(e) => e.stopPropagation()}>
        <button className="reservation-close-btn" onClick={onClose}>✕</button>

        {/* Header Cover Banner */}
        <div
          className="reservation-banner"
          style={{ backgroundImage: `url(${venue.imageUrl})` }}
        >
          <div className="reservation-banner-overlay">
            <span className="res-badge">Rezervare Masă</span>
            <h2>{venue.name}</h2>
            <p>📍 {venue.street} • <em>{venue.cuisine}</em></p>
          </div>
        </div>

        {confirmedReservation ? (
          /* Confirmation Success Ticket */
          <div className="confirmation-ticket-wrap">
            <div className="success-icon-badge">✓</div>
            <h3>Rezervare Confirmată cu Succes!</h3>
            <p className="confirmation-sub">
              Detaliile au fost trimise pe email și salvate în contul tău.
            </p>

            <div className="digital-ticket">
              <div className="ticket-header-row">
                <span className="brand-logo">CLUJ EXPLORER PASS</span>
                <span className="ticket-id-badge">{confirmedReservation.id}</span>
              </div>

              <div className="ticket-main-grid">
                <div>
                  <span className="lbl">Local</span>
                  <div className="val">{venue.name}</div>
                </div>
                <div>
                  <span className="lbl">Oaspete</span>
                  <div className="val">{confirmedReservation.guestName}</div>
                </div>
                <div>
                  <span className="lbl">Data &amp; Ora</span>
                  <div className="val">{confirmedReservation.date} la {confirmedReservation.time}</div>
                </div>
                <div>
                  <span className="lbl">Locuri</span>
                  <div className="val">{confirmedReservation.partySize} persoane ({confirmedReservation.seatingArea})</div>
                </div>
              </div>

              <div className="ticket-footer-row">
                {confirmedReservation.paymentType === 'DEPOSIT_PAID' ? (
                  <span className="pay-status paid">
                    💳 Garanție masă achitată: <strong>50 RON</strong> (Card {confirmedReservation.cardBrand} •••• {confirmedReservation.cardLast4})
                  </span>
                ) : confirmedReservation.paymentType === 'VIP_POINTS_REDEEMED' || confirmedReservation.paymentType === 'VIP_POINTS' ? (
                  <span className="pay-status points">
                    ⭐ Rezervare VIP Achitată: <strong>100 Puncte Explorer</strong> (Fără card bancar)
                  </span>
                ) : (
                  <span className="pay-status free">
                    ✓ Rezervare Standard (Plată la local)
                  </span>
                )}
                <span className="status-confirmed">STATUS: CONFIRMAT</span>
              </div>
            </div>

            <button className="close-ticket-btn" onClick={onClose}>
              Gata, închide fereastra
            </button>
          </div>
        ) : (
          /* Booking Form */
          <form className="reservation-form" onSubmit={handleSubmit}>
            {errorMsg && <div className="reservation-error-badge">⚠️ {errorMsg}</div>}

            <div className="res-step-title">1. Detalii rezervare</div>
            <div className="res-row">
              <div className="res-col">
                <label>Data:</label>
                <input
                  type="date"
                  value={date}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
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
                  <button
                    type="button"
                    key={ts}
                    className={`time-slot-btn ${time === ts ? 'active' : ''}`}
                    onClick={() => setTime(ts)}
                  >
                    {ts}
                  </button>
                ))}
              </div>
            </div>

            <div className="res-col full-width">
              <label>Zonă preferată:</label>
              <div className="seating-grid">
                {seatingAreas.map((sa) => (
                  <button
                    type="button"
                    key={sa.id}
                    className={`seating-btn ${seatingArea === sa.id ? 'active' : ''}`}
                    onClick={() => setSeatingArea(sa.id)}
                  >
                    {sa.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="res-step-title" style={{ marginTop: '16px' }}>2. Date de contact</div>
            <div className="res-row">
              <div className="res-col">
                <label>Nume complet:</label>
                <input
                  type="text"
                  placeholder="ex: Victor Stoica"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  required
                />
              </div>
              <div className="res-col">
                <label>Telefon:</label>
                <input
                  type="tel"
                  placeholder="07xx xxx xxx"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="res-col full-width">
              <label>Mențiuni speciale (opțional):</label>
              <input
                type="text"
                placeholder="ex: Aniversare, masă retrasă, scaun copil..."
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
              />
            </div>

            {/* Payment Options Section */}
            <div className="res-step-title" style={{ marginTop: '18px' }}>3. Tip Rezervare &amp; Plată</div>
            <div className="payment-options-grid">
              <div
                className={`payment-option-card ${paymentType === 'FREE_RESERVATION' ? 'selected' : ''}`}
                onClick={() => setPaymentType('FREE_RESERVATION')}
              >
                <div className="opt-radio">{paymentType === 'FREE_RESERVATION' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>Rezervare Standard (Gratuită)</h4>
                  <p>Plată direct la local. Nu se solicită date de card bancar.</p>
                  <span className="price-tag free">0 RON</span>
                </div>
              </div>

              <div
                className={`payment-option-card ${paymentType === 'DEPOSIT_PAID' ? 'selected' : ''}`}
                onClick={() => setPaymentType('DEPOSIT_PAID')}
              >
                <div className="opt-radio">{paymentType === 'DEPOSIT_PAID' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>Garanție Masă VIP (Plată Card)</h4>
                  <p>Masă garantată în orele de vârf. Suma este dedusă integral din nota de plată.</p>
                  <span className="price-tag vip">50 RON depozit</span>
                </div>
              </div>

              <div
                className={`payment-option-card ${paymentType === 'VIP_POINTS' ? 'selected' : ''}`}
                onClick={() => setPaymentType('VIP_POINTS')}
              >
                <div className="opt-radio">{paymentType === 'VIP_POINTS' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>⭐ Rezervare VIP cu Puncte Explorer</h4>
                  <p>Deblochează statutul VIP și cea mai bună masă fără date de card bancar!</p>
                  <span className="price-tag points">100 Puncte</span>
                  <div className="points-balance-hint">
                    Soldul tău: <strong>{currentUser?.points || 0} pct</strong> {(!currentUser || currentUser.points < 100) ? '⚠️ (Ai nevoie de 100 pct)' : '✓ Eligibil!'}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive 3D Card Form with Real Luhn Validation */}
            {paymentType === 'DEPOSIT_PAID' && (
              <div className="card-checkout-section">
                <div className="card-checkout-header">
                  <span>💳 Modul Securizat de Plată (Algoritm Luhn ISO/IEC 7812)</span>
                  <div className="test-cards-pills">
                    <span className="test-hint">Carduri de test:</span>
                    <button type="button" onClick={() => handleApplyTestCard('visa')}>Visa Test</button>
                    <button type="button" onClick={() => handleApplyTestCard('mastercard')}>Mastercard Test</button>
                  </div>
                </div>

                {/* 3D Visual Credit Card */}
                <div className={`credit-card-3d ${isFlipped ? 'flipped' : ''}`}>
                  {/* Front of card */}
                  <div className="card-side card-front">
                    <div className="card-top-row">
                      <div className="chip-gold" />
                      <div className="card-brand-text">{cardBrandInfo.brand}</div>
                    </div>
                    <div className="card-number-display">
                      {cardNumber || '•••• •••• •••• ••••'}
                    </div>
                    <div className="card-bottom-row">
                      <div>
                        <div className="card-label">TITULAR CARD</div>
                        <div className="card-val">{cardHolder.toUpperCase() || 'NUME PRENUME'}</div>
                      </div>
                      <div>
                        <div className="card-label">EXPIRĂ</div>
                        <div className="card-val">{cardExp || 'MM/YY'}</div>
                      </div>
                    </div>
                  </div>

                  {/* Back of card */}
                  <div className="card-side card-back">
                    <div className="magnetic-bar" />
                    <div className="signature-area">
                      <div className="cvv-display">{cardCvv || '•••'}</div>
                    </div>
                    <div className="back-disclaimer">
                      Securizat prin Algoritmul Luhn • Mod de simulare universitar
                    </div>
                  </div>
                </div>

                {/* Card Inputs */}
                <div className="card-inputs-grid">
                  <div className="res-col full-width">
                    <label>
                      Număr Card:
                      {cardClean.length >= 13 && (
                        <span className={`luhn-status-pill ${isLuhnValid ? 'valid' : 'invalid'}`}>
                          {isLuhnValid ? '✓ Valid (Algoritmul Luhn)' : '✕ Invalid (Checksum eșuat)'}
                        </span>
                      )}
                    </label>
                    <input
                      type="text"
                      maxLength={19}
                      placeholder="4532 0150 0000 0000"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      onFocus={() => setIsFlipped(false)}
                      required={paymentType === 'DEPOSIT_PAID'}
                    />
                  </div>

                  <div className="res-col full-width">
                    <label>Nume Titular Card:</label>
                    <input
                      type="text"
                      placeholder="NUME PRENUME"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      onFocus={() => setIsFlipped(false)}
                      required={paymentType === 'DEPOSIT_PAID'}
                    />
                  </div>

                  <div className="res-row">
                    <div className="res-col">
                      <label>Data Expirării (MM/YY):</label>
                      <input
                        type="text"
                        maxLength={5}
                        placeholder="MM/YY"
                        value={cardExp}
                        onChange={(e) => setCardExp(formatExpiry(e.target.value))}
                        onFocus={() => setIsFlipped(false)}
                        required={paymentType === 'DEPOSIT_PAID'}
                      />
                    </div>
                    <div className="res-col">
                      <label>Cod CVV/CVC:</label>
                      <input
                        type="password"
                        maxLength={4}
                        placeholder="123"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                        onFocus={() => setIsFlipped(true)}
                        onBlur={() => setIsFlipped(false)}
                        required={paymentType === 'DEPOSIT_PAID'}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <button type="submit" className="confirm-booking-btn" disabled={isProcessing}>
              {isProcessing ? 'Se autorizează rezervarea...' : (
                paymentType === 'DEPOSIT_PAID'
                  ? '🔒 Confirmă & Blochează Garanția (50 RON)'
                  : paymentType === 'VIP_POINTS'
                  ? '⭐ Confirmă Rezervarea VIP cu 100 Puncte'
                  : '✓ Confirmă Rezervarea Gratuită'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
