'use strict';

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG',
  'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
]);

function minorUnits(amount, currency) {
  const numericAmount = Number(amount);
  const code = String(currency || '').toUpperCase();
  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !/^[A-Z]{3}$/.test(code)) {
    throw new TypeError('El importe o la moneda no son válidos.');
  }
  const factor = ZERO_DECIMAL_CURRENCIES.has(code) ? 1 : 100;
  return Math.round((numericAmount + Number.EPSILON) * factor);
}

function matchesPayment({ payment, amountMinor, currency, enrollmentId }) {
  if (!payment) return false;
  return Number(amountMinor) === minorUnits(payment.amount, payment.currency)
    && String(currency || '').toUpperCase() === String(payment.currency).toUpperCase()
    && String(enrollmentId) === String(payment.enrollmentId);
}

function canTransition(currentStatus, nextStatus) {
  const transitions = {
    pending: new Set(['paid', 'failed']),
    paid: new Set(['refunded']),
    failed: new Set(),
    refunded: new Set()
  };
  return Boolean(transitions[currentStatus]?.has(nextStatus));
}

module.exports = { minorUnits, matchesPayment, canTransition };
