/* JoGr Move Calculator | MIT | Joshua Grullon
 * Money is in cents. Rates are in basis points (100 = 1%).
 * This file needs no browser, clock, storage or network access.
 */
(function (root) {
  'use strict';
  const SCALE = 10000;
  const defaults = Object.freeze({
    subtotal: '', origin: '', discount: '', packing: '',
    lineRate: '15', cardRate: '5', method: 'card', currency: 'USD'
  });
  const currencies = Object.freeze(['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'NZD', 'MXN', 'BRL', 'INR', 'ZAR', 'CHF', 'PHP']);

  // Accept 1,234.56, 1234.56 or 1234,56. Never silently truncate fractional cents.
  function parse(value) {
    let s = String(value ?? '').trim();
    if (!s) return null;
    if (s.length > 18) return NaN;
    if (/^\d{1,3}(,\d{3})+(\.\d{0,2})?$/.test(s)) s = s.replaceAll(',', '');
    else if (/^\d*,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    if (!/^(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s)) return NaN;
    const [whole, fraction = ''] = s.split('.');
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }

  function roundRatio(n, d) {
    return Math.floor((2 * n + d) / (2 * d));
  }
  function cardFee(net, rate) {
    // The processor charges its percentage on the whole deposit, including the fee.
    return roundRatio(net * rate, SCALE - rate);
  }
  function limits(subtotal, lineRate, cardRate) {
    const line = roundRatio(subtotal * lineRate, SCALE);
    const carrier = subtotal - line;
    const fits = binder => line + binder + cardFee(line + binder, cardRate) <= carrier;
    if (!fits(0)) return { line, carrier, maxBinder: null, maxFee: null };
    // Largest cent that passes the actual rounded deposit test.
    let low = 0, high = carrier;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (fits(mid)) low = mid;
      else high = mid - 1;
    }
    return { line, carrier, maxBinder: low, maxFee: cardFee(line + low, cardRate) };
  }

  function calculate(fields) {
    const input = { ...defaults, ...fields };
    const errors = {};
    const amounts = {};
    for (const key of ['subtotal', 'origin', 'discount', 'packing', 'lineRate', 'cardRate']) {
      const amount = parse(input[key]);
      const rate = key.endsWith('Rate');
      if (rate && (amount === null || !Number.isFinite(amount) || amount > (key === 'lineRate' ? 10000 : 9999))) {
        errors[key] = key === 'lineRate' ? 'Use 0 to 100% with up to two decimals.' : 'Use 0 to 99.99%.';
      } else if (Number.isNaN(amount)) {
        errors[key] = 'Use a nonnegative amount with up to 8 digits and 2 decimals.';
      } else if (key === 'subtotal' && amount === 0) {
        errors[key] = 'Enter a subtotal greater than zero.';
      }
      amounts[key] = amount;
    }
    if (!['card','check'].includes(input.method) || !currencies.includes(input.currency)) errors.options = 'Check payment and currency.';
    const { subtotal, origin, lineRate } = amounts;
    const discount = amounts.discount ?? 0;
    const packing = amounts.packing ?? 0;
    const rate = input.method === 'check' ? 0 : amounts.cardRate;
    if (origin !== null && discount > origin) errors.discount = 'Discount cannot exceed origin / destination.';
    const cap = !errors.subtotal && !errors.lineRate && !errors.cardRate && !errors.options && subtotal !== null
      ? limits(subtotal, lineRate, rate) : null;
    const base = { errors, cap, lineRate, rate, ready: false, allowed: false };
    if (Object.keys(errors).length || !cap || origin === null) return base;
    const binder = origin - discount;
    const fee = cardFee(cap.line + binder, rate);
    const deposit = cap.line + binder + fee;
    const balance = cap.carrier + packing;
    const pickup = Math.ceil(balance / 2);
    return {
      ...base, ready: true, subtotal, origin, discount, packing, binder, fee,
      deposit, balance, total: deposit + balance, pickup, delivery: balance - pickup,
      allowed: deposit <= cap.carrier,
      excess: cap.maxBinder === null ? null : Math.max(0, binder - cap.maxBinder)
    };
  }
  root.MoveMath = Object.freeze({ defaults, currencies, parse, calculate });
})(globalThis);
