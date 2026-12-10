import React, { useState, useEffect, useMemo } from 'react';

// Algoritmul Luhn oficial pentru validarea numerelor de card bancar
function validateLuhn(numStr) {
  const clean = (numStr || '').replace(/\D/g, '');
  if (clean.length < 13 || clean.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let digit = parseInt(clean.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function detectCardBrand(numStr) {
  const clean = (numStr || '').replace(/\D/g, '');
  if (/^4/.test(clean)) {
    return { brand: 'Visa', logo: 'VISA', bg: 'linear-gradient(135deg, #1e3a8a, #2563eb)' };
  }
  if (/^(5[1-5]|2[2-7])/.test(clean)) {
    return { brand: 'Mastercard', logo: 'MASTERCARD', bg: 'linear-gradient(135deg, #b91c1c, #ea580c)' };
  }
  if (/^3[47]/.test(clean)) {
    return { brand: 'Amex', logo: 'AMEX', bg: 'linear-gradient(135deg, #047857, #0d9488)' };
  }
  if (/^(50|5[6-9]|6)/.test(clean)) {
    return { brand: 'Maestro', logo: 'MAESTRO', bg: 'linear-gradient(135deg, #0284c7, #38bdf8)' };
  }
  return { brand: 'Card', logo: 'CARD', bg: 'linear-gradient(135deg, #1e293b, #334155)' };
}

// Today's date in the user's time zone (yyyy-MM-dd). toISOString() is UTC, which in Romania
// is still "yesterday" just after midnight, and the server refuses past dates.
const localToday = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export default function ReservationModal(props = {}) {
  const {
    isOpen = false,
    venue = null,
    currentUser = null,
    onClose = () => {},
    onReservationSuccess = () => {}
  } = props || {};

  // Mode: 'table' (standard dining) | 'custom_event' (group, wedding, corporate, custom inquiry)
  const [reservationMode, setReservationMode] = useState('table');

  // Form core state (Table Mode)
  const [date, setDate] = useState(() => localToday());
  const [time, setTime] = useState('19:30');
  const [partySize, setPartySize] = useState(2);
  const [seatingArea, setSeatingArea] = useState('Interior');
  const [specialRequests, setSpecialRequests] = useState('');
  const [guestName, setGuestName] = useState(currentUser?.name || '');
  const [guestEmail, setGuestEmail] = useState(currentUser?.email || '');
  const [guestPhone, setGuestPhone] = useState('0721 000 000');
  const [paymentType, setPaymentType] = useState('FREE_RESERVATION');

  // Real Stripe Checkout when the server has a Stripe key; otherwise the demo card form
  const [stripeEnabled, setStripeEnabled] = useState(false);
  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => setStripeEnabled(Boolean(cfg && cfg.stripeEnabled)))
      .catch(() => setStripeEnabled(false));
  }, []);

  // Custom Event / Large Group State
  const [eventType, setEventType] = useState('wedding');
  const [customPartySize, setCustomPartySize] = useState(50);
  const [customTimeFrame, setCustomTimeFrame] = useState('Seară (18:00 - 23:00)');
  const [selectedServices, setSelectedServices] = useState(['terrace', 'fixed_menu']);
  const [customBudget, setCustomBudget] = useState('150 - 250 RON/pers');
  const [customMessage, setCustomMessage] = useState('');

  // Checkout & Card simulation state
  const [step, setStep] = useState('form'); // 'form' | 'card_checkout' | '3ds_simulation'
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardHolder, setCardHolder] = useState(currentUser?.name ? currentUser.name.toUpperCase() : 'ALEXANDRU POPESCU');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('789');
  const [otpCode, setOtpCode] = useState('784921');
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [authProgressText, setAuthProgressText] = useState('');

  // Processing & Confirmation state
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Reset form whenever modal opens or venue changes
  useEffect(() => {
    if (isOpen) {
      setConfirmedReservation(null);
      setErrorMsg('');
      setIsProcessing(false);
      setStep('form');
      setReservationMode('table');
      setIsAuthorizing(false);
      setAuthProgressText('');
      if (currentUser?.name) {
        setGuestName(currentUser.name);
        setCardHolder(currentUser.name.toUpperCase());
      }
      if (currentUser?.email) {
        setGuestEmail(currentUser.email);
      }
    }
  }, [isOpen, venue, currentUser]);

  const cardBrandInfo = useMemo(() => detectCardBrand(cardNumber), [cardNumber]);
  const isLuhnValid = useMemo(() => validateLuhn(cardNumber), [cardNumber]);

  if (!isOpen || !venue) return null;

  const timeSlots = ['12:00', '13:00', '14:00', '18:00', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  const seatingAreas = [
    { id: 'Interior', label: 'Interior intim 🕯️' },
    { id: 'Terasă', label: 'Terasă / Grădină 🌿' },
    { id: 'Geam', label: 'Lângă geam 🪟' },
    { id: 'Liniștit', label: 'Zonă nefumători / Liniște 🚭' }
  ];

  const eventTypesConfig = [
    { id: 'wedding', label: '💍 Nuntă / Cununie', desc: 'Meniu festiv, ring de dans, aranjament mese' },
    { id: 'baptism', label: '👶 Botez / Familie', desc: 'Ambianță caldă, meniu adaptat adulți & copii' },
    { id: 'corporate', label: '💼 Corporate / Team Dinner', desc: 'Facturare firmă, proiector, pachet băuturi' },
    { id: 'birthday', label: '🎂 Aniversare / Petrecere', desc: 'Muzică, tort personalizat, atmosferă festivă' },
    { id: 'large_group', label: '👥 Grup Mare (20-50+ pers)', desc: 'Mese unite, servire rapidă, platouri' },
    { id: 'custom', label: '💬 Altă Solicitare Specială', desc: 'Ore nespecificate, cerere în căsătorie, catering' }
  ];

  const availableServices = [
    { id: 'terrace', label: '🌿 Terasă rezervată integral' },
    { id: 'fixed_menu', label: '🍷 Degustare & Meniu prestabilit' },
    { id: 'open_bar', label: '🍸 Open Bar / Pachet băuturi' },
    { id: 'music', label: '🎵 Sonorizare / Muzică proprie / DJ' },
    { id: 'projector', label: '📽️ Proiector / Ecran prezentare' },
    { id: 'cake', label: '🍰 Permis aducere tort propriu' }
  ];

  const budgetOptions = [
    '100 - 150 RON/pers',
    '150 - 250 RON/pers',
    '250 - 400+ RON/pers',
    'Discutabil / Flexibil'
  ];

  const handleToggleService = (srvId) => {
    setSelectedServices((prev) =>
      prev.includes(srvId) ? prev.filter((s) => s !== srvId) : [...prev, srvId]
    );
  };

  const handleCardNumberChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 19);
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(formatted);
  };

  const handleExpiryChange = (e) => {
    let raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 3) {
      raw = raw.slice(0, 2) + '/' + raw.slice(2);
    }
    setCardExpiry(raw);
  };

  const fillTestCard = (type) => {
    if (type === 'visa') {
      setCardNumber('4242 4242 4242 4242');
      setCardExpiry('08/29');
      setCardCvv('123');
    } else if (type === 'mastercard') {
      setCardNumber('5555 5555 5555 4444');
      setCardExpiry('11/28');
      setCardCvv('456');
    } else if (type === 'revolut') {
      setCardNumber('4532 0150 8921 7349');
      setCardExpiry('04/30');
      setCardCvv('888');
    }
  };

  // Step 1: Initial Standard Form Submit
  const handleInitialSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (partySize === 'event') {
      setReservationMode('custom_event');
      return;
    }

    if (paymentType === 'VIP_POINTS') {
      if (!currentUser) {
        setErrorMsg('Trebuie să fii conectat pentru a folosi Punctele Explorer.');
        return;
      }
      if ((currentUser.points || 0) < 100) {
        setErrorMsg(`Puncte insuficiente! Ai ${currentUser.points || 0} puncte, dar sunt necesare 100.`);
        return;
      }
      // The server deducts the 100 points and answers with paymentType VIP_POINTS_REDEEMED
      executeReservationCreate(null, null, 'VIP_POINTS', 'STANDARD');
      return;
    }

    if (paymentType === 'DEPOSIT_PAID') {
      if (stripeEnabled) {
        // No card data here: the server creates a Stripe Checkout session and we redirect to it
        executeReservationCreate(null, null, 'DEPOSIT_PAID', 'STANDARD');
      } else {
        setStep('card_checkout');
      }
      return;
    }

    // Free standard reservation
    executeReservationCreate(null, null, 'FREE_RESERVATION', 'STANDARD');
  };

  // Custom Event / Group Request Submit
  const handleCustomEventSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!guestName.trim()) {
      setErrorMsg('Te rugăm să introduci numele de contact.');
      return;
    }
    if (!guestPhone.trim()) {
      setErrorMsg('Numărul de telefon este obligatoriu pentru ca managerul să te contacteze.');
      return;
    }

    const servicesLabels = selectedServices
      .map((s) => availableServices.find((a) => a.id === s)?.label)
      .filter(Boolean)
      .join(', ');

    const detailedSpecialRequests = `[EVENIMENT SPECIAL: ${eventType.toUpperCase()}]
• Număr oaspeți: ${customPartySize} persoane
• Interval dorit: ${customTimeFrame}
• Buget estimativ: ${customBudget}
• Servicii bifate: ${servicesLabels || 'Standard'}
• Mesaj organizator: ${customMessage.trim() || 'Fără alte mențiuni'}`;

    executeReservationCreate(
      null,
      null,
      'CUSTOM_INQUIRY',
      eventType,
      Number(customPartySize),
      customTimeFrame,
      detailedSpecialRequests
    );
  };

  // Step 2: Validate Card and go to 3D Secure simulation
  const handleProceedTo3DS = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanNum = cardNumber.replace(/\D/g, '');
    if (!validateLuhn(cleanNum)) {
      setErrorMsg('Numărul cardului nu este valid conform algoritmului bancar Luhn. Folosește un număr real sau un card de test.');
      return;
    }

    if (!cardExpiry || cardExpiry.length < 5) {
      setErrorMsg('Data expirării este incompletă (format MM/AA).');
      return;
    }

    if (!cardCvv || cardCvv.length < 3) {
      setErrorMsg('Codul CVV/CVC este obligatoriu (3 cifre).');
      return;
    }

    setStep('3ds_simulation');
  };

  // Step 3: 3D Secure Bank Approval simulation
  const handleAuthorize3DS = () => {
    setIsAuthorizing(true);
    setAuthProgressText('Se contactează banca emitentă (3D Secure 2.0)...');

    setTimeout(() => {
      setAuthProgressText('Verificare fonduri & autorizare garanție 50.00 RON...');
    }, 800);

    setTimeout(() => {
      setAuthProgressText('Plată aprobată cu succes de bancă! Se emite biletul VIP...');
      const cleanNum = cardNumber.replace(/\D/g, '');
      const last4 = cleanNum.slice(-4) || '4242';
      executeReservationCreate(cardBrandInfo.brand, last4, 'DEPOSIT_PAID', 'STANDARD');
    }, 1800);
  };

  // Call Backend API
  const executeReservationCreate = async (
    brand,
    last4,
    overridePaymentType,
    overrideEventType,
    overridePartySize,
    overrideTime,
    overrideSpecialRequests
  ) => {
    setIsProcessing(true);

    const actualPaymentType = overridePaymentType || paymentType;
    const actualEventType = overrideEventType || 'STANDARD';
    const actualPartySize = overridePartySize !== undefined ? overridePartySize : Number(partySize);
    const actualTime = overrideTime || time;
    const actualSpecialRequests = overrideSpecialRequests !== undefined ? overrideSpecialRequests : specialRequests.trim();

    const payload = {
      venueId: venue.id,
      venueName: venue.name,
      guestName: guestName.trim() || 'Oaspete Cluj',
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim(),
      date,
      time: actualTime,
      partySize: actualPartySize,
      seatingArea: reservationMode === 'custom_event' ? 'Sală / Terasă Eveniment' : seatingArea,
      specialRequests: actualSpecialRequests,
      paymentType: actualPaymentType,
      eventType: actualEventType,
      cardBrand: brand,
      cardLast4: last4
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

      // Real card payment: continue on Stripe's page; PaymentReturnBanner handles the way back
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      const reservation = data.reservation || data;
      setConfirmedReservation(reservation);
      setStep('confirmed');
      if (onReservationSuccess) onReservationSuccess(reservation);
    } catch (err) {
      setErrorMsg(err.message || 'Eroare la finalizarea rezervării.');
      setIsAuthorizing(false);
      setStep('form');
    } finally {
      setIsProcessing(false);
      setIsAuthorizing(false);
    }
  };

  const handleResetForNewReservation = () => {
    setConfirmedReservation(null);
    setStep('form');
    setErrorMsg('');
  };

  const isCustomEvent = confirmedReservation?.paymentType === 'CUSTOM_INQUIRY'
    || (confirmedReservation?.eventType && confirmedReservation.eventType !== 'STANDARD');

  const isSimulatedPayment = confirmedReservation?.paymentStatus === 'SIMULATED';
  const isPaid = confirmedReservation?.paymentStatus === 'PAID' || isSimulatedPayment
    || (confirmedReservation?.paymentType === 'DEPOSIT_PAID' && confirmedReservation?.status === 'CONFIRMED');
  const isPoints = confirmedReservation?.paymentType === 'VIP_POINTS_REDEEMED'
    || confirmedReservation?.paymentStatus === 'POINTS';

  return (
    <div className="reservation-overlay" onClick={onClose}>
      <div className="reservation-modal" onClick={(e) => e.stopPropagation()}>
        <button className="reservation-close-btn" onClick={onClose}>✕</button>

        {/* Banner with Restaurant Image */}
        <div className="reservation-banner" style={{ backgroundImage: `url(${venue.imageUrl})` }}>
          <div className="reservation-banner-overlay">
            <span className="res-badge">
              {reservationMode === 'custom_event' ? '🥂 Eveniment & Contact Custom' : '🍽️ Rezervare Masă'}
            </span>
            <h2>{venue.name}</h2>
            <p>📍 {venue.street || 'Cluj-Napoca'} • <em>{venue.cuisine || 'local'}</em></p>
          </div>
        </div>

        {/* Mode Switcher Bar */}
        {!confirmedReservation && step === 'form' && (
          <div className="res-mode-switcher-bar">
            <button
              type="button"
              className={`res-mode-btn ${reservationMode === 'table' ? 'active' : ''}`}
              onClick={() => {
                setReservationMode('table');
                setErrorMsg('');
              }}
            >
              🍽️ Rezervare Masă (1-8 pers)
            </button>
            <button
              type="button"
              className={`res-mode-btn ${reservationMode === 'custom_event' ? 'active' : ''}`}
              onClick={() => {
                setReservationMode('custom_event');
                setErrorMsg('');
              }}
            >
              🥂 Eveniment Privat / Grup Mare (Nuntă, 10-100+ pers)
            </button>
          </div>
        )}

        {/* ─── STEP: CONFIRMED TICKET OR EVENT INQUIRY ───────────────────────── */}
        {confirmedReservation ? (
          <div className="confirmation-ticket-wrap">
            <div className="success-icon-badge">✓</div>
            
            {isCustomEvent ? (
              <>
                <span className="event-ticket-badge">🎉 SOLICITARE EVENIMENT TRANSMIZĂ</span>
                <h3>Cererea Ta Personalizată a Fost Înregistrată!</h3>
                <p className="res-success-sub">
                  Managerul de evenimente de la <strong>{venue.name}</strong> a fost notificat și te va contacta în maximum 2 ore cu disponibilitatea și oferta de meniu.
                </p>

                <div className="digital-ticket">
                  <div className="ticket-header-row">
                    <span className="brand-logo">CLUJ EVENT PASS 🥂</span>
                    <span className="ticket-id-badge">{confirmedReservation.id}</span>
                  </div>
                  <div className="ticket-main-grid">
                    <div><span className="lbl">Local</span><div className="val">{venue.name}</div></div>
                    <div><span className="lbl">Organizator</span><div className="val">{confirmedReservation.guestName}</div></div>
                    <div><span className="lbl">Data &amp; Interval</span><div className="val">{confirmedReservation.date} • {confirmedReservation.time}</div></div>
                    <div><span className="lbl">Oaspeți</span><div className="val">{confirmedReservation.partySize} persoane ({confirmedReservation.eventType || 'Eveniment'})</div></div>
                  </div>
                  <div className="ticket-footer-row">
                    <span className="pay-status paid">📞 Contact manager: {confirmedReservation.guestPhone}</span>
                    <span className="status-confirmed">STATUS: ÎN ANALIZĂ MANAGER</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h3>Rezervare Confirmată cu Succes!</h3>
                <p className="res-success-sub">Masa ta este rezervată și confirmată în sistem.</p>

                <div className="digital-ticket">
                  <div className="ticket-header-row">
                    <span className="brand-logo">CLUJ EXPLORER PASS 🎟️</span>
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
                        💳 Garanție 50 RON {isSimulatedPayment ? 'Simulată (demo, nu s-a debitat nimic)' : 'Plătită'} ({confirmedReservation.cardBrand || 'Card'} •••• {confirmedReservation.cardLast4 || '4242'})
                      </span>
                    ) : (
                      <span className="pay-status free">✓ Rezervare Gratuită Standard</span>
                    )}
                    <span className="status-confirmed">STATUS: CONFIRMED</span>
                  </div>
                </div>
              </>
            )}

            <div className="ticket-actions-row">
              <button className="book-another-btn" onClick={handleResetForNewReservation}>
                ➕ Fă încă o rezervare sau cerere
              </button>
              <button className="close-ticket-btn" onClick={onClose}>
                Gata, închide fereastra
              </button>
            </div>
          </div>
        ) : step === 'card_checkout' ? (
          /* ─── STEP: INTERACTIVE CARD PAYMENT CHECKOUT ───────────────────────── */
          <div className="card-checkout-wrapper">
            <div className="checkout-top-bar">
              <button type="button" className="checkout-back-btn" onClick={() => setStep('form')}>
                ← Înapoi la formular
              </button>
              <span className="checkout-title">Securitate Plată Card (Garanție 50 RON)</span>
            </div>

            {/* Realistic Visual Card */}
            <div className="interactive-card-preview" style={{ background: cardBrandInfo.bg }}>
              <div className="card-top-decor">
                <div className="card-chip"></div>
                <div className="card-contactless">🛜</div>
                <div className="card-brand-badge">{cardBrandInfo.logo}</div>
              </div>
              <div className="card-number-display">
                {cardNumber || '•••• •••• •••• ••••'}
              </div>
              <div className="card-bottom-decor">
                <div>
                  <div className="card-lbl">TITULAR CARD</div>
                  <div className="card-val">{cardHolder || 'NUME PRENUME'}</div>
                </div>
                <div>
                  <div className="card-lbl">EXPIRĂ</div>
                  <div className="card-val">{cardExpiry || 'MM/AA'}</div>
                </div>
              </div>
            </div>

            {/* Test Cards Quick Bar */}
            <div className="test-cards-bar">
              <span className="test-cards-lbl">Carduri test rapide (Luhn valid):</span>
              <button type="button" className="test-card-pill" onClick={() => fillTestCard('visa')}>Visa (4242)</button>
              <button type="button" className="test-card-pill" onClick={() => fillTestCard('mastercard')}>Mastercard (5555)</button>
              <button type="button" className="test-card-pill" onClick={() => fillTestCard('revolut')}>Revolut (4532)</button>
            </div>

            {errorMsg && <div className="reservation-error-badge">⚠️ {errorMsg}</div>}

            <form className="card-input-form" onSubmit={handleProceedTo3DS}>
              <div className="card-input-row">
                <label>Număr Card:</label>
                <div className="card-input-with-validation">
                  <input
                    type="text"
                    value={cardNumber}
                    placeholder="4000 1234 5678 9010"
                    onChange={handleCardNumberChange}
                    required
                  />
                  <span className={`luhn-status ${isLuhnValid ? 'valid' : 'invalid'}`}>
                    {isLuhnValid ? '✓ Luhn Valid' : '⚠️ Număr incomplet/invalid'}
                  </span>
                </div>
              </div>

              <div className="card-input-row">
                <label>Nume pe card:</label>
                <input
                  type="text"
                  value={cardHolder}
                  placeholder="EX: ALEXANDRU POPESCU"
                  onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                  required
                />
              </div>

              <div className="res-row">
                <div className="res-col">
                  <label>Data expirării (MM/AA):</label>
                  <input
                    type="text"
                    value={cardExpiry}
                    placeholder="12/28"
                    maxLength={5}
                    onChange={handleExpiryChange}
                    required
                  />
                </div>
                <div className="res-col">
                  <label>CVV / CVC:</label>
                  <input
                    type="password"
                    value={cardCvv}
                    placeholder="123"
                    maxLength={4}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                </div>
              </div>

              <div className="payment-security-notice">
                🔒 Garanția de 50 RON este blocată temporar și se scade integral din nota de plată la local.
              </div>

              <button type="submit" className="confirm-booking-btn" disabled={!isLuhnValid}>
                🔒 Autorizează prin 3D Secure (50.00 RON)
              </button>
            </form>
          </div>
        ) : step === '3ds_simulation' ? (
          /* ─── STEP: 3D SECURE BANK AUTHENTICATION SIMULATOR ────────────────── */
          <div className="bank-3ds-simulator">
            <div className="bank-3ds-card">
              <div className="bank-header">
                <div className="bank-logo-text">🏛️ BANCA TRANSILVANIA / 3D SECURE 2.0</div>
                <div className="bank-verified-tag">✓ VERIFIED AUTHENTICATION</div>
              </div>

              <div className="bank-body">
                <h4>Autorizare Plată Securizată</h4>
                <p className="bank-instruction">
                  Pentru securitatea cardului tău <strong>{cardBrandInfo.brand}</strong> (•••• {cardNumber.replace(/\D/g, '').slice(-4) || '4242'}), confirmă tranzacția online:
                </p>

                <div className="bank-details-table">
                  <div className="detail-row">
                    <span>Comerciant:</span>
                    <strong>Cluj Explorer VIP — {venue.name}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Sumă:</span>
                    <strong className="amount-highlight">50.00 RON</strong>
                  </div>
                  <div className="detail-row">
                    <span>Data tranzacției:</span>
                    <span>{new Date().toLocaleDateString('ro-RO')}</span>
                  </div>
                </div>

                {isAuthorizing ? (
                  <div className="bank-authorizing-spinner">
                    <div className="security-spinner"></div>
                    <p className="auth-step-text">{authProgressText}</p>
                  </div>
                ) : (
                  <div className="otp-simulation-box">
                    <label>Cod de unică folosință primit prin SMS (simulat):</label>
                    <div className="otp-input-group">
                      <input
                        type="text"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="otp-field"
                      />
                      <button type="button" className="otp-confirm-btn" onClick={handleAuthorize3DS}>
                        ✓ Confirmă și debitează 50 RON
                      </button>
                    </div>
                    <p className="otp-hint">💡 Codul este generat automat pentru simulare. Apasă pe buton pentru a finaliza plata.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : reservationMode === 'custom_event' ? (
          /* ─── STEP: CUSTOM EVENT & LARGE GROUP REQUEST FORM ─────────────────── */
          <form className="reservation-form custom-event-form" onSubmit={handleCustomEventSubmit}>
            {errorMsg && <div className="reservation-error-badge">⚠️ {errorMsg}</div>}

            <div className="custom-event-hero">
              <h4>🥂 Cerere Personalizată pentru Eveniment sau Grup Mare</h4>
              <p>
                Organizezi o nuntă, botez, masă festivă, team dinner sau ai o solicitare specială la <strong>{venue.name}</strong>?
                Trimite detaliile, iar managerul localului te va contacta direct pentru oferta de meniu și spațiu dedicat.
              </p>
            </div>

            {/* Event Type Selector */}
            <div className="res-col full-width">
              <label>1. Tipul Solicitării / Evenimentului:</label>
              <div className="event-type-grid">
                {eventTypesConfig.map((et) => (
                  <button
                    type="button"
                    key={et.id}
                    className={`event-type-chip ${eventType === et.id ? 'selected' : ''}`}
                    onClick={() => setEventType(et.id)}
                    title={et.desc}
                  >
                    {et.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Date & Guests */}
            <div className="res-step-title" style={{ marginTop: '16px' }}>2. Data &amp; Număr de Oaspeți</div>
            <div className="res-row">
              <div className="res-col">
                <label>Data Evenimentului:</label>
                <input
                  type="date"
                  value={date}
                  min={localToday()}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="res-col">
                <label>Număr estimat persoane (ex: 50):</label>
                <div className="event-quick-party-row">
                  {[15, 25, 50, 75, 100].map((n) => (
                    <button
                      type="button"
                      key={n}
                      className={`event-party-pill ${customPartySize === n ? 'selected' : ''}`}
                      onClick={() => setCustomPartySize(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="5"
                  max="500"
                  value={customPartySize}
                  onChange={(e) => setCustomPartySize(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  placeholder="Sau tastează numărul exact..."
                  required
                />
              </div>
            </div>

            {/* Time Interval */}
            <div className="res-col full-width">
              <label>Interval orar dorit:</label>
              <div className="event-budget-grid">
                {[
                  'Prânz (12:00 - 16:00)',
                  'Seară (18:00 - 23:00)',
                  'Noapte (20:00 - 02:00)',
                  'Toată ziua / Flexibil'
                ].map((tf) => (
                  <button
                    type="button"
                    key={tf}
                    className={`event-budget-pill ${customTimeFrame === tf ? 'selected' : ''}`}
                    onClick={() => setCustomTimeFrame(tf)}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Desired Services */}
            <div className="res-col full-width" style={{ marginTop: '12px' }}>
              <label>Servicii &amp; Aranjamente dorite (opțional):</label>
              <div className="event-services-grid">
                {availableServices.map((srv) => {
                  const isChecked = selectedServices.includes(srv.id);
                  return (
                    <button
                      type="button"
                      key={srv.id}
                      className={`event-service-chip ${isChecked ? 'selected' : ''}`}
                      onClick={() => handleToggleService(srv.id)}
                    >
                      <span>{isChecked ? '✓' : '+'}</span>
                      <span>{srv.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Budget */}
            <div className="res-col full-width" style={{ marginTop: '12px' }}>
              <label>Buget estimativ per persoană (opțional):</label>
              <div className="event-budget-grid">
                {budgetOptions.map((b) => (
                  <button
                    type="button"
                    key={b}
                    className={`event-budget-pill ${customBudget === b ? 'selected' : ''}`}
                    onClick={() => setCustomBudget(b)}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Message Field */}
            <div className="res-col full-width" style={{ marginTop: '14px' }}>
              <label>Mesajul tău detaliat pentru managerul localului:</label>
              <textarea
                rows="4"
                placeholder="Exemplu: Dorim să organizăm o nuntă / cununie civilă pentru 50 de persoane. Ne interesează pachetul de băuturi open bar, opțiuni de meniu vegetarian și dacă putem aduce DJ..."
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: '#0f172a',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#f8fafc',
                  fontSize: '13px',
                  outline: 'none',
                  resize: 'vertical'
                }}
              />
            </div>

            {/* Contact Details */}
            <div className="res-step-title" style={{ marginTop: '16px' }}>3. Date de Contact Organizator</div>
            <div className="res-row">
              <div className="res-col">
                <label>Nume complet organizator:</label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ex: Maria Ionescu"
                  required
                />
              </div>
              <div className="res-col">
                <label>Număr telefon (pentru oferta managerului):</label>
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="07xx xxx xxx"
                  required
                />
              </div>
            </div>
            <div className="res-col full-width">
              <label>Adresă email (pentru trimiterea ofertei de preț):</label>
              <input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="nume@exemplu.ro"
              />
            </div>

            <button type="submit" className="event-submit-btn" disabled={isProcessing}>
              {isProcessing ? 'Se transmite cererea către manager...' : `📨 Trimite Cererea de Eveniment (${customPartySize} pers)`}
            </button>
          </form>
        ) : (
          /* ─── STEP: MAIN STANDARD RESERVATION FORM ──────────────────────────── */
          <form className="reservation-form" onSubmit={handleInitialSubmit}>
            {errorMsg && <div className="reservation-error-badge">⚠️ {errorMsg}</div>}

            <div className="res-step-title">1. Detalii rezervare masă</div>
            <div className="res-row">
              <div className="res-col">
                <label>Data:</label>
                <input
                  type="date"
                  value={date}
                  min={localToday()}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="res-col">
                <label>Număr persoane:</label>
                <select
                  value={partySize}
                  onChange={(e) => {
                    if (e.target.value === 'event') {
                      setReservationMode('custom_event');
                    } else {
                      setPartySize(Number(e.target.value));
                    }
                  }}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'persoană' : 'persoane'}</option>
                  ))}
                  <option value="event">👥 10+ persoane / Nuntă / Eveniment Special →</option>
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
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  required
                />
              </div>
              <div className="res-col">
                <label>Telefon:</label>
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="res-col full-width">
              <label>Mențiuni speciale sau cerințe pentru restaurant (opțional):</label>
              <input
                type="text"
                placeholder="Ex: Masă aniversară, preferințe dietetice, decor..."
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
              />
            </div>

            <div className="res-step-title" style={{ marginTop: '18px' }}>3. Tip Rezervare &amp; Plată</div>
            <div className="payment-options-grid">
              {/* Option 1: Free */}
              <div
                className={`payment-option-card ${paymentType === 'FREE_RESERVATION' ? 'selected' : ''}`}
                onClick={() => setPaymentType('FREE_RESERVATION')}
              >
                <div className="opt-radio">{paymentType === 'FREE_RESERVATION' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>Rezervare Standard (Gratuită)</h4>
                  <p>Plată direct la local în momentul consumației.</p>
                  <span className="price-tag free">0 RON</span>
                </div>
              </div>

              {/* Option 2: Card Deposit (Simulated 3DS / Luhn) */}
              <div
                className={`payment-option-card ${paymentType === 'DEPOSIT_PAID' ? 'selected' : ''}`}
                onClick={() => setPaymentType('DEPOSIT_PAID')}
              >
                <div className="opt-radio">{paymentType === 'DEPOSIT_PAID' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>💳 Garanție Masă VIP (Card Bancar)</h4>
                  <p>Verificare Luhn &amp; 3D Secure. Garanția de 50 RON rezervă cea mai bună masă.</p>
                  <span className="price-tag vip">50 RON depozit</span>
                </div>
              </div>

              {/* Option 3: VIP Points */}
              <div
                className={`payment-option-card ${paymentType === 'VIP_POINTS' ? 'selected' : ''}`}
                onClick={() => setPaymentType('VIP_POINTS')}
              >
                <div className="opt-radio">{paymentType === 'VIP_POINTS' ? '●' : '○'}</div>
                <div className="opt-info">
                  <h4>⭐ Rezervare VIP cu Puncte Explorer</h4>
                  <p>Fără card — consumă 100 puncte câștigate din recenzii.</p>
                  <span className="price-tag points">100 Puncte</span>
                  <div className="points-balance-hint">
                    Soldul tău: <strong>{currentUser?.points || 0} pct</strong>{' '}
                    {(!currentUser || (currentUser?.points || 0) < 100) ? '⚠️' : '✓'}
                  </div>
                </div>
              </div>
            </div>

            <button type="submit" className="confirm-booking-btn" disabled={isProcessing}>
              {isProcessing
                ? 'Se procesează...'
                : paymentType === 'DEPOSIT_PAID'
                  ? '💳 Continuă spre Plata cu Cardul (50 RON)'
                  : paymentType === 'VIP_POINTS'
                    ? '⭐ Confirmă Rezervarea VIP cu 100 Puncte'
                    : '✓ Confirmă Rezervarea Gratuită'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
