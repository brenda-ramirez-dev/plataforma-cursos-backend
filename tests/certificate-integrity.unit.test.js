'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isCompletedEnrollment, sha256 } = require('../src/services/certificateIntegrity');

test('solo permite certificados con estado completed y progreso 100', () => {
  assert.equal(isCompletedEnrollment({ status: 'completed', progress: '100.00' }), true);
  assert.equal(isCompletedEnrollment({ status: 'active', progress: 100 }), false);
  assert.equal(isCompletedEnrollment({ status: 'completed', progress: 99 }), false);
  assert.equal(isCompletedEnrollment(null), false);
});

test('genera SHA-256 reproducible del contenido del PDF', () => {
  const first = sha256(Buffer.from('contenido de prueba'));
  const second = sha256(Buffer.from('contenido de prueba'));
  assert.equal(first, second);
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, sha256(Buffer.from('contenido distinto')));
});
