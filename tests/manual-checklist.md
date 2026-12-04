# Lista de comprobación manual — pagos y certificados

Realizar estas pruebas únicamente en entorno local, Stripe Test Mode, PayPal Sandbox
y una red EVM de prueba.

## Preparación
- [ ] Instalar dependencias con `npm install` y confirmar que package-lock.json cambió.
- [ ] Configurar `.env` con credenciales de prueba; nunca subirlo a Git.
- [ ] Revisar variables con `node scripts/check-config.js --payments`.
- [ ] Revisar variables blockchain con `node scripts/check-config.js --blockchain`.
- [ ] Respaldar PostgreSQL y ejecutar migración 004 una sola vez en base existente.
- [ ] Confirmar que `/health` responde correctamente.

## Pagos
- [ ] Iniciar sesión como estudiante y obtener JWT.
- [ ] Crear checkout de un curso con Stripe Test Mode.
- [ ] Comprobar que la inscripción sigue en `pending_payment` antes de confirmar.
- [ ] Completar el checkout de prueba y confirmar que el webhook firmado cambia el pago a `paid` y la inscripción a `active`.
- [ ] Enviar de nuevo el mismo evento y comprobar que no duplica ni altera el pago.
- [ ] Probar una sesión expirada o fallida y comprobar que no activa la inscripción.
- [ ] Crear orden PayPal Sandbox y completar aprobación/captura.
- [ ] Comprobar que importe, moneda, `reference_id` y `custom_id` coinciden antes de activar.
- [ ] Verificar el webhook PayPal con su ID configurado.
- [ ] Probar un reembolso de prueba y comprobar que el pago queda `refunded` y el acceso se cancela.
- [ ] Intentar crear un segundo pago pendiente para la misma inscripción y comprobar que se rechaza.

## Certificados
- [ ] Completar un curso al 100%.
- [ ] Intentar emitir con progreso menor al 100% y comprobar que se rechaza.
- [ ] Desplegar `CertificateRegistry.sol` en testnet y configurar la dirección.
- [ ] Emitir el certificado y comprobar que se crea el PDF y el QR.
- [ ] Comprobar que el SHA-256 del PDF coincide con el valor almacenado y el registro en cadena.
- [ ] Verificar el certificado sin iniciar sesión.
- [ ] Descargar el PDF con el usuario propietario.
- [ ] Comprobar que otro usuario no puede descargarlo.
- [ ] Reiniciar contenedores y comprobar que el PDF sigue disponible.
- [ ] Intentar emitir otra vez y comprobar que no se crea un certificado duplicado.

## Automatizadas
- [ ] Ejecutar `node --test tests/payment-integrity.unit.test.js tests/certificate-integrity.unit.test.js`.
- [ ] Ejecutar `npm test` con PostgreSQL y variables de prueba configuradas.
