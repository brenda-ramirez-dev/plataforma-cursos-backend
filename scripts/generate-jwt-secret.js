#!/usr/bin/env node
'use strict';

/** Genera un secreto aleatorio para desarrollo local; no escribe ni modifica .env. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const envText = fs.readFileSync(envPath, 'utf8');
  const hasJwtSecret = /^\s*(?:export\s+)?JWT_SECRET\s*=/m.test(envText);
  if (hasJwtSecret) {
    console.error('Tu .env ya contiene una línea JWT_SECRET.');
    console.error('Por seguridad, este script no modifica ni reemplaza tu secreto existente.');
    console.error('Si necesitas uno nuevo, haz primero una copia de seguridad y cámbialo manualmente.');
    process.exit(1);
  }
}

const secret = crypto.randomBytes(48).toString('hex');
console.log('Se generó un secreto aleatorio. Agrégalo manualmente a tu .env:');
console.log(`JWT_SECRET=${secret}`);
console.log('\nNo compartas este valor ni lo subas a GitHub.');
