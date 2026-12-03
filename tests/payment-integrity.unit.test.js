'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  minorUnits,
  matchesPayment,
  canTransition
} = require('../src/services/paymentIntegrity');

test('convierte importes de monedas de dos decimales a unidades menores', () => {
  assert.equal(minorUnits('125.50', 'USD'), 12550);
  assert.equal(minorUnits('9.99', 'MXN'), 999);
});

test('convierte importes de monedas sin decimales', () => {
  assert.equal(minorUnits('125', 'JPY'), 125);
});

test('rechaza importes y monedas inválidos', () => {
  assert.throws(() => minorUnits(0, 'USD'), TypeError);
  assert.throws(() => minorUnits(10, 'US'), TypeError);
});

test('comprueba importe, moneda e inscripción antes de activar un pago', () => {
  const payment = { amount: '49.90', currency: 'USD', enrollmentId: 23 };
  assert.equal(matchesPayment({
    payment, amountMinor: 4990, currency: 'usd', enrollmentId: '23'
  }), true);
  assert.equal(matchesPayment({
    payment, amountMinor: 4991, currency: 'USD', enrollmentId: 23
  }), false);
  assert.equal(matchesPayment({
    payment, amountMinor: 4990, currency: 'EUR', enrollmentId: 23
  }), false);
  assert.equal(matchesPayment({
    payment, amountMinor: 4990, currency: 'USD', enrollmentId: 24
  }), false);
});

test('solo permite transiciones de pago válidas e idempotentes', () => {
  assert.equal(canTransition('pending', 'paid'), true);
  assert.equal(canTransition('pending', 'failed'), true);
  assert.equal(canTransition('paid', 'refunded'), true);
  assert.equal(canTransition('paid', 'failed'), false);
  assert.equal(canTransition('refunded', 'paid'), false);
});
