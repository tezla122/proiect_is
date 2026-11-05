/**
 * Luhn Algorithm (Mod 10 Checksum) implementation for client-side card validation
 */
export function validateLuhn(cardNumber) {
  if (!cardNumber) return false;
  const digitsOnly = cardNumber.replace(/\D/g, '');
  if (digitsOnly.length < 13 || digitsOnly.length > 19) return false;

  let sum = 0;
  let alternate = false;

  for (let i = digitsOnly.length - 1; i >= 0; i--) {
    let n = parseInt(digitsOnly.charAt(i), 10);
    if (alternate) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    sum += n;
    alternate = !alternate;
  }

  return sum % 10 === 0;
}

export function detectCardBrand(cardNumber) {
  if (!cardNumber) return { brand: 'Card', icon: '💳' };
  const clean = cardNumber.replace(/\D/g, '');

  if (clean.startsWith('4')) {
    return { brand: 'Visa', icon: '💳' };
  } else if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(clean)) {
    return { brand: 'Mastercard', icon: '💳' };
  } else if (/^(34|37)/.test(clean)) {
    return { brand: 'American Express', icon: '💳' };
  } else if (/^(6011|65|64[4-9])/.test(clean)) {
    return { brand: 'Discover', icon: '💳' };
  }
  return { brand: 'Card', icon: '💳' };
}

export function formatCardNumber(value) {
  const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  const matches = v.match(/\d{4,16}/g);
  const match = (matches && matches[0]) || '';
  const parts = [];

  for (let i = 0, len = match.length; i < len; i += 4) {
    parts.push(match.substring(i, i + 4));
  }

  if (parts.length) {
    return parts.join(' ');
  } else {
    return value;
  }
}

export function formatExpiry(value) {
  const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  if (v.length >= 2) {
    return v.substring(0, 2) + '/' + v.substring(2, 4);
  }
  return v;
}
