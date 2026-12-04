# Scripts auxiliares

Ejecuta estos comandos desde la **raíz del backend**, es decir, la carpeta donde están `package.json` y `.env`.
Requieren Node.js 22 o superior y no necesitan instalar dependencias adicionales.

## 1. Revisar variables del backend

```bash
node scripts/check-config.js
```

Comprueba que existan `DATABASE_URL` y `JWT_SECRET`. No muestra los valores ni modifica archivos.

Para revisar también las variables de pago:

```bash
node scripts/check-config.js --payments
```

Para revisar las variables de blockchain y certificados:

```bash
node scripts/check-config.js --blockchain
```

Puedes combinar ambas opciones:

```bash
node scripts/check-config.js --payments --blockchain
```

Que aparezca `[OK]` solo significa que la variable está escrita y no parece un texto de ejemplo; no valida la credencial ni la conexión con el proveedor.

## 2. Generar un secreto JWT

```bash
node scripts/generate-jwt-secret.js
```

Genera un valor aleatorio y lo muestra para que lo copies manualmente a tu `.env`. **No escribe ni reemplaza el archivo**. Si ya existe una línea `JWT_SECRET`, se detiene para evitar cambiar accidentalmente el secreto y cerrar sesiones existentes.

## Importante

- No ejecutes estos scripts dentro de GitHub; son herramientas locales.
- No compartas tu `.env` ni pegues sus secretos en capturas o conversaciones.
- Los scripts no ejecutan migraciones, no modifican PostgreSQL y no hacen llamadas a Stripe, PayPal o blockchain.
