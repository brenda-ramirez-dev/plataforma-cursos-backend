#!/usr/bin/env bash
set -euo pipefail

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker no está instalado o no está en el PATH."
  exit 1
fi

gen_hex() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$1"
  else
    head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'
  fi
}

if [ ! -f .env ]; then
  echo "Generando configuración local (.env) con credenciales aleatorias..."
  RAND_DB="$(gen_hex 12)"
  RAND_JWT="$(gen_hex 32)"
  RAND_ADM="$(gen_hex 10)"
  RAND_USR="$(gen_hex 10)"

  cat > .env << ENVEOF
PORT=3000
NODE_ENV=development
POSTGRES_DB=cursos_db
POSTGRES_USER=cursos_app
POSTGRES_PASSWORD=${RAND_DB}
JWT_SECRET=${RAND_JWT}
JWT_EXPIRES_IN=24h
APP_BASE_URL=http://localhost:3000
AUTO_SEED_DEMO=true
ADMIN_NAME=Admin Plataforma
ADMIN_EMAIL=admin@cursoscloud.com
ADMIN_PASSWORD=${RAND_ADM}
DEMO_USER_PASSWORD=${RAND_USR}
PAYMENT_CURRENCY=USD
PAYPAL_BASE_URL=https://api-m.sandbox.paypal.com
BLOCKCHAIN_NETWORK=sepolia
CERTIFICATES_DIR=/app/storage/certificates
ENVEOF

  cat > CREDENCIALES_DEMO.txt << CREDEOF
=== CREDENCIALES LOCALES DE EVALUACIÓN (GENERADAS AUTOMÁTICAMENTE) ===
API Base:        http://localhost:3000/api/v1
Swagger UI:      http://localhost:3000/api-docs
Health Check:    http://localhost:3000/health

[Administrador]
  Correo:        admin@cursoscloud.com
  Contraseña:    ${RAND_ADM}

[Instructor]
  Correo:        instructor@cursoscloud.com
  Contraseña:    ${RAND_USR}

[Estudiantes con cursos, progreso y pagos precargados]
  Correo 1:      estudiante@cursoscloud.com
  Correo 2:      sofia@cursoscloud.com
  Contraseña:    ${RAND_USR}
CREDEOF
fi

echo "Levantando PostgreSQL + API con datos precargados..."
docker compose up --build -d

echo "Esperando a que la API responda en http://localhost:3000/health ..."
for i in $(seq 1 30); do
  if command -v curl >/dev/null 2>&1 && curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

echo ""
echo "============================================================"
echo " PLATAFORMA DE CURSOS LISTA PARA PROBAR"
echo "============================================================"
if [ -f CREDENCIALES_DEMO.txt ]; then
  cat CREDENCIALES_DEMO.txt
else
  echo "Swagger UI:  http://localhost:3000/api-docs"
  echo "Health:      http://localhost:3000/health"
  echo "(Usando credenciales definidas en tu archivo .env existente)"
fi
echo "============================================================"
echo "Para detener todo: docker compose down"
