# Antes de ejecutar la integración

Este ZIP ya contiene el backend completo de la rama `develop` con los cambios
de pagos y certificados integrados. Abre esta carpeta como proyecto en VS Code.

1. Conserva tu `.env` local y agrega las variables nuevas desde `.env.example`.
2. Ejecuta `npm install` para instalar las dependencias nuevas y actualizar
   `package-lock.json` en tu equipo.
3. En una base existente, respalda PostgreSQL y ejecuta una sola vez la
   migración `database/migrations/004_payments_certificates.sql`.
4. Ejecuta las pruebas unitarias indicadas en
   `docs/INTEGRACION_PAGOS_CERTIFICADOS.md`.
5. Configura Stripe Test Mode, PayPal Sandbox y una EVM testnet antes de
   probar pagos o emitir certificados.

No se subieron cambios a GitHub. Revisa el proyecto y después sube los archivos
a tu rama de trabajo; no subas el archivo `.env`.

Consulta `README.md` y `docs/INTEGRACION_PAGOS_CERTIFICADOS.md` para todos
los pasos y las limitaciones de esta entrega.
