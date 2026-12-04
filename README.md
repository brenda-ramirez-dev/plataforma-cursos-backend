# Plataforma Global de Cursos — Backend & Evaluación en 1 Paso

API REST modular desarrollada con **Node.js 22+**, **Express 5**, **PostgreSQL 16**, **Sequelize** y **Docker Compose**.

---

## 1. Arranque rápido para evaluación (1 solo paso)

Diseñado para ejecutarse en cualquier equipo **sin depender de una base de datos previa ni compartir contraseñas en el repositorio**:

- **Linux / macOS:**
~~~bash
./iniciar.sh
~~~
- **Windows:** ejecuta con doble clic o desde CMD/PowerShell:
~~~bat
iniciar.bat
~~~

### Qué resuelve automáticamente este arranque
1. **Aislamiento total de BD:** levanta su propio contenedor `postgres:16-alpine`, sin interferir con ninguna instalación ni contraseña local de PostgreSQL.
2. **Credenciales seguras al vuelo:** si no existe `.env`, genera contraseñas y un `JWT_SECRET` aleatorios localmente y guarda el resumen en `CREDENCIALES_DEMO.txt` (archivo ignorado por Git).
3. **Base poblada lista para interactuar:** ejecuta `schema.sql`, `seed.sql`, la migración `004_payments_certificates.sql` y el sembrador idempotente `scripts/seed-demo.js`, cargando:
   - **4 cuentas verificadas** con contraseñas en Argon2 (1 Administrador, 1 Instructor y 2 Estudiantes).
   - **Catálogo completo** con cursos de pago y 1 curso gratuito.
   - **Traducciones reales** en inglés (`en`) y francés (`fr`) además del español base.
   - **Inscripciones en distintos estados** (en progreso, pendiente de pago y completadas al 100%) e **historial de pagos** para probar analíticas, pagos y certificados.

### Direcciones locales una vez iniciado
- **Documentación interactiva (Swagger UI):** `http://localhost:3000/api-docs`
- **API Base:** `http://localhost:3000/api/v1`
- **Estado del servidor:** `http://localhost:3000/health`

### Comandos útiles de Docker
- Ver contenedores activos: `docker compose ps`
- Detener sin borrar datos: `docker compose down`
- Reiniciar base de datos desde cero: `docker compose down -v && ./iniciar.sh`

---

## 2. Módulos y endpoints principales

Autenticación mediante `Authorization: Bearer <TOKEN>` (obtenido en `POST /api/v1/auth/login` con cualquiera de las cuentas de `CREDENCIALES_DEMO.txt`).

- **Autenticación y Usuarios:** registro, verificación de correo, login JWT y perfil (`/api/v1/auth/*`, `/api/v1/users/*`).
- **Categorías y Cursos:** catálogo, búsqueda y administración (`/api/v1/categories`, `/api/v1/courses`).
- **Traducciones multilingües:** consulta pública `GET /api/v1/courses/:id/translation?lang=es|en|fr` con respaldo automático al español.
- **Inscripciones y Progreso:** alta en cursos gratuitos/de pago, avance porcentual y finalización (`/api/v1/enrollments`).
- **Analíticas administrativas:** indicadores generales y tendencias (`/api/v1/analytics`).
- **Pagos (Stripe Test Mode y PayPal Sandbox):** checkout, captura de orden, historial y webhooks firmados (`/api/v1/payments/*`).
- **Certificados verificables:** generación de PDF con código QR, huella SHA-256 y verificación criptográfica/blockchain (`/api/v1/certificates/*`).

> Para configurar credenciales reales de Stripe Test Mode, PayPal Sandbox y red de pruebas EVM (testnet), consulta `docs/INTEGRACION_PAGOS_CERTIFICADOS.md` y valida tu `.env` con `node scripts/check-config.js --payments --blockchain`.

---

## 3. Ejecución local sin Docker (desarrollo)

Requisitos: **Node.js 22+**, **PostgreSQL 16+** y una base de datos vacía.

1. Instalar dependencias:
~~~bash
npm ci
~~~
2. Copiar `.env.example` a `.env` y configurar `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 12 caracteres).
3. Aplicar esquema, datos base y migración de pagos/certificados:
~~~bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/004_payments_certificates.sql
~~~
4. Cargar cuentas y datos demo:
~~~bash
node scripts/seed-demo.js
~~~
5. Iniciar servidor y correr pruebas automatizadas:
~~~bash
npm run dev
npm test
~~~

---

## 4. Seguridad

- `.env`, `CREDENCIALES_DEMO.txt` y `storage/certificates/` están excluidos en `.gitignore`.
- No se almacenan contraseñas reales, llaves privadas ni tokens en el repositorio.
- Todas las contraseñas de usuarios se almacenan hasheadas con **Argon2** y la API utiliza `helmet`, `cors` y `express-rate-limit`.
