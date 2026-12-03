#!/usr/bin/env node
'use strict';

/**
 * Comprueba que el .env del backend tenga las variables necesarias.
 * No imprime valores ni modifica archivos.
 * Uso desde la raíz del backend: node scripts/check-config.js [--payments] [--blockchain]
 */
const fs = require('node:fs');
const path = require('node:path');

const envPath = path.resolve(process.cwd(), '.env');
const args = new Set(process.argv.slice(2));

if (!fs.existsSync(envPath)) {
  console.error('No se encontró .env en la carpeta actual.');
  console.error('Abre la terminal en la raíz del backend y copia .env.example a .env.');
  process.exit(1);
}

function readEnv(file) {
  const result = {};
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    result[match[1]] = value;
  }
  return result;
}

const env = readEnv(envPath);
const groups = [
  { name: 'Backend base', keys: ['DATABASE_URL', 'JWT_SECRET'] },
];
if (args.has('--payments')) {
  groups.push({ name: 'Pagos (Stripe y PayPal)', keys: [
    'PAYMENT_CURRENCY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET',
    'STRIPE_SUCCESS_URL', 'STRIPE_CANCEL_URL', 'PAYPAL_CLIENT_ID',
    'PAYPAL_CLIENT_SECRET', 'PAYPAL_BASE_URL', 'PAYPAL_WEBHOOK_ID', 'PAYPAL_RETURN_URL', 'PAYPAL_CANCEL_URL',
  ] });
}
if (args.has('--blockchain')) {
  groups.push({ name: 'Certificados y blockchain', keys: [
    'BLOCKCHAIN_RPC_URL', 'BLOCKCHAIN_PRIVATE_KEY', 'CERTIFICATE_CONTRACT_ADDRESS',
    'BLOCKCHAIN_NETWORK', 'CERTIFICATES_DIR',
  ] });
}

const placeholderPattern = /REEMPLAZAR|YOUR_|CHANGE_ME|DIRECCION_DEL_CONTRATO|SEPOLIA_RPC_PROVIDER_URL/i;
let missing = 0;
let placeholders = 0;
console.log('Revisión de configuración (.env)');
console.log('No se mostrarán los valores de las variables.\n');

for (const group of groups) {
  console.log(`${group.name}:`);
  for (const key of group.keys) {
    const value = env[key];
    if (!value) {
      console.log(`  [FALTA] ${key}`);
      missing++;
    } else if (placeholderPattern.test(value)) {
      console.log(`  [CAMBIAR] ${key} contiene un valor de ejemplo`);
      placeholders++;
    } else {
      console.log(`  [OK] ${key}`);
    }
  }
  console.log('');
}

if (missing || placeholders) {
  console.log(`Resultado: revisa ${missing} variable(s) faltante(s) y ${placeholders} valor(es) de ejemplo.`);
  process.exitCode = 1;
} else {
  console.log('Resultado: las variables solicitadas están presentes.');
  console.log('Esto no comprueba que las credenciales sean válidas ni que los servicios estén disponibles.');
}
