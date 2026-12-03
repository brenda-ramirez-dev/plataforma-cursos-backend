'use strict';

const crypto = require('node:crypto');

function isCompletedEnrollment(enrollment) {
  return Boolean(
    enrollment
    && enrollment.status === 'completed'
    && Number(enrollment.progress) === 100
  );
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

module.exports = { isCompletedEnrollment, sha256 };
