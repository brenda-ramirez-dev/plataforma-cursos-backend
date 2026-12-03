# Integración local para GitHub

El proyecto incluido es una copia completa del backend base con los módulos
de pago y certificados incorporados. No contiene historial Git ni modifica
el repositorio remoto.

## Antes de hacer commit

1. Abre la carpeta raíz en VS Code.
2. Ejecuta `npm install`. Esto instala `stripe`, `pdfkit`, `qrcode` y `ethers`,
   y actualiza el `package-lock.json` en tu equipo.
3. Conserva tu `.env` local; nunca lo subas.
4. Para una base existente, respalda PostgreSQL y ejecuta una vez la migración 004.
5. Ejecuta las pruebas unitarias y después `npm test` con la base de datos
   y las variables de entorno configuradas.
6. Revisa `git status` para confirmar que `.env`, claves y PDFs no estén incluidos.
7. Haz commit en tu rama y abre un Pull Request hacia `develop` según el flujo del equipo.

No subas el ZIP como sustituto del código: GitHub no extrae automáticamente
su contenido dentro del repositorio.

Consulta `docs/INTEGRACION_PAGOS_CERTIFICADOS.md` para configuración de
webhooks, testnet, endpoints y pruebas manuales.
