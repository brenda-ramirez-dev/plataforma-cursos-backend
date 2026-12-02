-- database/schema.sql
-- Esquema inicial de la plataforma de cursos.
-- Ejecutar una sola vez en una base de datos de desarrollo vacía.
-- Este archivo es la fuente de verdad del esquema.

CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'student'
        CHECK (role IN ('admin', 'instructor', 'student')),
	email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Evita correos duplicados sin distinguir mayúsculas y minúsculas.
CREATE UNIQUE INDEX uq_users_email_lower
    ON users (LOWER(email));

CREATE TABLE categories (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE courses (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    content TEXT,
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00
        CHECK (price >= 0),
    category_id INTEGER NOT NULL
        REFERENCES categories(id) ON DELETE RESTRICT,
    created_by INTEGER
        REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_courses_category_id
    ON courses(category_id);

CREATE INDEX idx_courses_created_by
    ON courses(created_by);

-- Tokens de confirmación de correo y recuperación de contraseña.
CREATE TABLE user_action_tokens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    purpose VARCHAR(30) NOT NULL
        CHECK (purpose IN ('verify_email', 'reset_password')),
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_user_action_tokens_user_purpose
    ON user_action_tokens(user_id, purpose);

CREATE INDEX idx_user_action_tokens_expires
    ON user_action_tokens(expires_at);

-- ============================================================
-- MODULO DE INSCRIPCIONES
-- ============================================================

CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    course_id INTEGER NOT NULL
        REFERENCES courses(id) ON DELETE CASCADE,

    status VARCHAR(30) NOT NULL DEFAULT 'active'
        CHECK (status IN (
            'pending_payment',
            'active',
            'completed',
            'cancelled'
        )),

    progress NUMERIC(5,2) NOT NULL DEFAULT 0
        CHECK (progress >= 0 AND progress <= 100),

    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_enrollments_user_course
        UNIQUE (user_id, course_id),

    CONSTRAINT chk_enrollments_completion
        CHECK (
            (
                status = 'completed'
                AND progress = 100
                AND completed_at IS NOT NULL
            )
            OR
            (
                status <> 'completed'
                AND progress < 100
                AND completed_at IS NULL
            )
        )
);

CREATE INDEX IF NOT EXISTS idx_enrollments_user_id
    ON enrollments(user_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_course_status
    ON enrollments(course_id, status);

CREATE INDEX IF NOT EXISTS idx_enrollments_status
    ON enrollments(status);

-- ============================================================
-- MODULO DE TRADUCCIONES DE CURSOS
-- ============================================================

CREATE TABLE IF NOT EXISTS course_translations (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    course_id INTEGER NOT NULL
        REFERENCES courses(id) ON DELETE CASCADE,

    language_code VARCHAR(5) NOT NULL
        CHECK (language_code IN ('en', 'fr')),

    title VARCHAR(200) NOT NULL,
    description TEXT,
    content TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_course_translations_course_language
        UNIQUE (course_id, language_code)
);

CREATE INDEX IF NOT EXISTS idx_course_translations_course_id
    ON course_translations(course_id);

CREATE INDEX IF NOT EXISTS idx_course_translations_language
    ON course_translations(language_code);
