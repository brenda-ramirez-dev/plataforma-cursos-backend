# Plataforma Global de Cursos — Backend

API REST desarrollada con Node.js 22+, Express 5 y PostgreSQL.
Utiliza pg para consultas SQL y Sequelize para operaciones mediante modelos.

## 1. Requisitos

- Node.js 22 o superior.
- PostgreSQL para ejecución local.
- Docker Engine y Docker Compose para ejecución con contenedores.
- Git.

## 2. Ejecución con Docker

1. Clonar el repositorio.
2. Crear la configuración local: cp .env.example .env
3. Editar .env y configurar POSTGRES_PASSWORD, JWT_SECRET,
   ADMIN_EMAIL y ADMIN_PASSWORD.
4. Generar secretos con openssl rand -hex 24 y openssl rand -hex 48.
5. Construir e iniciar los servicios: docker compose up --build -d
6. Revisar los contenedores: docker compose ps
7. Crear el administrador:
   docker compose exec api node scripts/create-admin.js

Direcciones:
- API: http://localhost:3000
- Salud: http://localhost:3000/health
- Swagger: http://localhost:3000/api-docs

No publicar ni compartir el archivo .env.

## 3. Base de datos

Al crear un volumen PostgreSQL vacío, Docker ejecuta:
- database/schema.sql: crea las tablas e índices.
- database/seed.sql: inserta categorías y cursos de ejemplo.

Estos scripts solo se ejecutan al inicializar un volumen vacío.
Las migraciones de database/migrations/ se conservan para
instalaciones existentes. No ejecutar las migraciones después
de schema.sql en una base nueva.

Para detener Docker sin borrar los datos: docker compose down

No utilizar docker compose down -v salvo que se quiera eliminar
el volumen y todos sus datos.

## 4. Ejecución local sin Docker

Requisitos: Node.js 22+, PostgreSQL y una base de datos vacía.

1. Instalar dependencias: npm ci
2. Crear .env desde .env.example y configurar DATABASE_URL,
   JWT_SECRET y las credenciales del administrador.
3. Inicializar una base nueva:
   export DATABASE_URL="$(node -r dotenv/config -e 'process.stdout.write(process.env.DATABASE_URL || "")')"
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
4. Crear el administrador: node scripts/create-admin.js
5. Iniciar el servidor: npm run dev
6. Ejecutar pruebas: npm test

No ejecutar schema.sql sobre una base de datos existente.

## 5. Variables de entorno

Consulta .env.example para conocer todas las variables.

- DATABASE_URL: conexión PostgreSQL local.
- POSTGRES_DB: nombre de la base utilizada por Docker.
- POSTGRES_USER: usuario PostgreSQL de Docker.
- POSTGRES_PASSWORD: contraseña PostgreSQL de Docker.
- JWT_SECRET: secreto utilizado para firmar y verificar JWT.
- JWT_EXPIRES_IN: duración del token.
- PORT: puerto de la API, por defecto 3000.
- ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD: administrador inicial.
- SMTP_* y EMAIL_FROM: configuración del correo.
- SUPABASE_GRAPHQL_URL y SUPABASE_API_KEY: integración Supabase.

En Docker, la API se conecta al servicio PostgreSQL llamado db.
En ejecución local, DATABASE_URL debe apuntar a PostgreSQL local.

## 6. API y módulos

- Estado: GET /health
- Documentación: /api-docs
- Prefijo de API: /api/v1
- Autenticación: JWT mediante Authorization: Bearer TOKEN.

Módulos:
- Autenticación y usuarios.
- Categorías.
- Cursos y búsquedas.
- Traducciones.
- Inscripciones y progreso.
- Analíticas administrativas.

## 7. Traducciones

El contenido original se almacena en español en courses.
Las traducciones al inglés (en) y francés (fr) se almacenan
en course_translations.

Consulta pública:
GET /api/v1/courses/:id/translation?lang=es|en|fr

Cuando no existe una traducción, se utiliza el contenido original
en español. La administración requiere autenticación y permisos
de administrador o del instructor propietario.

## 8. Pruebas

Ejecutar la suite automatizada mediante npm test.
Las pruebas de integración requieren PostgreSQL accesible
y credenciales de administrador configuradas.

## 9. Seguridad

- .env está excluido de Git.
- No publicar contraseñas, tokens ni claves.
- Cambiar los valores de ejemplo antes de ejecutar el proyecto.
- Los datos de seed.sql son datos de demostración.
- Realizar respaldos antes de operaciones destructivas.
