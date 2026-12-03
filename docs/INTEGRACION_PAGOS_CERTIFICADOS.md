# Integración de pagos y certificados

Esta integración amplía el backend existente. Conserva autenticación, usuarios,
categorías, cursos, traducciones, inscripciones y analíticas.

## Dependencias

Se agregaron `stripe`, `pdfkit`, `qrcode` y `ethers` a `package.json`.

En la carpeta raíz del backend, ejecuta `npm install` para resolver las nuevas
dependencias y actualizar `package-lock.json`. Después de esa instalación,
`npm ci` podrá utilizar el lockfile actualizado. No ejecutes `npm ci` antes
de actualizar el lockfile.

## Migración 004

La migración crea `payments` y `certificates`, además de claves foráneas que
comprueban que la inscripción, el usuario y el curso relacionados coincidan.
También impide tener más de un pago pendiente o confirmado por inscripción.

- Base nueva con Docker: el archivo 004 se ejecuta después de `schema.sql` y
  `seed.sql` al inicializar un volumen PostgreSQL vacío.
- Base existente: realiza primero un respaldo y ejecuta manualmente
  `database/migrations/004_payments_certificates.sql` una sola vez.

No ejecutes `schema.sql` sobre una base existente. La migración 004 no borra
ni reemplaza tablas anteriores.

## Stripe en modo de prueba

Configura en `.env`:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_SUCCESS_URL`
- `STRIPE_CANCEL_URL`
- `PAYMENT_CURRENCY`

Configura en el panel de Stripe un webhook para estos eventos:
`checkout.session.completed`, `checkout.session.expired`,
`checkout.session.async_payment_failed`, `payment_intent.payment_failed` y
`charge.refunded`.

URL local del webhook:
`POST /api/v1/payments/webhook/stripe`

El webhook valida la firma con el cuerpo original. La página de éxito del
checkout no activa por sí sola una inscripción.

## PayPal Sandbox

Configura `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`,
`PAYPAL_BASE_URL=https://api-m.sandbox.paypal.com` y `PAYPAL_WEBHOOK_ID`.
Registra en PayPal la URL `POST /api/v1/payments/webhook/paypal` y los eventos
`PAYMENT.CAPTURE.REFUNDED` y `PAYMENT.CAPTURE.DENIED`.

La captura se consulta contra PayPal y se valida el importe, la moneda,
el ID de pago y la inscripción antes de activar el acceso.

## Certificados y testnet

Despliega `contracts/CertificateRegistry.sol` en una red EVM de prueba
(por ejemplo, Sepolia) y configura:

- `BLOCKCHAIN_RPC_URL`
- `BLOCKCHAIN_PRIVATE_KEY` de una wallet creada exclusivamente para pruebas
- `CERTIFICATE_CONTRACT_ADDRESS`
- `BLOCKCHAIN_NETWORK`
- `CERTIFICATES_DIR`

El certificado se emite únicamente si la inscripción está `completed` y
el progreso es 100. Se genera un PDF con QR, se calcula SHA-256 y se registra
el hash en el contrato. La verificación pública compara el PDF guardado con
el hash registrado en la red.

En Docker, los PDF se guardan en el volumen persistente `certificates_data`.
No borres ese volumen al detener el servicio.

## Endpoints nuevos

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/v1/payments/checkout` | Crear pago Stripe o PayPal (JWT estudiante/admin) |
| POST | `/api/v1/payments/paypal/capture` | Capturar orden PayPal (JWT comprador) |
| GET | `/api/v1/payments/me` | Consultar pagos propios (JWT) |
| POST | `/api/v1/payments/webhook/stripe` | Webhook Stripe firmado |
| POST | `/api/v1/payments/webhook/paypal` | Webhook PayPal verificado |
| POST | `/api/v1/certificates/enrollment/:enrollmentId/issue` | Emitir certificado (JWT) |
| GET | `/api/v1/certificates/:code/pdf` | Descargar PDF propio o como admin (JWT) |
| GET | `/api/v1/certificates/verify/:code` | Verificación pública |

## Pruebas

Pruebas unitarias independientes de servicios externos:

```bash
node --test tests/payment-integrity.unit.test.js tests/certificate-integrity.unit.test.js
```

Suite completa del proyecto:

```bash
npm test
```

Las pruebas con Stripe, PayPal, PostgreSQL y blockchain requieren credenciales
y servicios de prueba configurados. No se afirma que se hayan realizado
cobros reales ni que el contrato esté desplegado.

## Seguridad y alcance

- Nunca subas `.env`, tokens, credenciales ni claves privadas.
- Usa únicamente claves de prueba y una wallet separada para testnet.
- No guardes PDFs generados dentro del repositorio.
- Esta integración no incluye el módulo 2FA ni el historial de prompts de IA.
