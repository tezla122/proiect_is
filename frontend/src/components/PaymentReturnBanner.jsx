import React, { useEffect, useState } from 'react';

export default function PaymentReturnBanner() {
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    const reservationId = params.get('reservationId');
    if (!payment) return;

    if (payment === 'success') {
      setMessage({
        type: 'success',
        text: reservationId
          ? `Plata Stripe a reușit pentru ${reservationId}. Rezervarea va apărea ca CONFIRMAT după webhook.`
          : 'Plata Stripe a reușit.'
      });
    } else if (payment === 'cancelled') {
      if (reservationId) {
        const token = localStorage.getItem('cluj_auth_token');
        fetch(`/api/reservations/${reservationId}/cancel-pending`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        }).catch(() => {});
      }
      setMessage({
        type: 'cancelled',
        text: reservationId
          ? `Plata a fost anulată pentru ${reservationId}.`
          : 'Plata a fost anulată.'
      });
    }

    const url = new URL(window.location.href);
    url.searchParams.delete('payment');
    url.searchParams.delete('reservationId');
    window.history.replaceState({}, '', url.pathname + url.search);
  }, []);

  if (!message) return null;

  return (
    <div className={`payment-return-banner ${message.type}`}>
      <span>{message.text}</span>
      <button type="button" onClick={() => setMessage(null)}>✕</button>
    </div>
  );
}
