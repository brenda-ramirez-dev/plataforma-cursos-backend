-- ============================================================
-- MIGRACION 003: CONTENIDOS MULTILINGUES
-- Plataforma de Cursos - Codigo Chisme
-- ============================================================

BEGIN;

-- Contenido original del curso en español.
ALTER TABLE courses
ADD COLUMN IF NOT EXISTS content TEXT;

-- Traducciones de los cursos.
-- Español es el idioma original almacenado en courses.
-- Inglés y francés se almacenan en esta tabla.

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

    -- Un curso solamente puede tener una traducción por idioma.
    CONSTRAINT uq_course_translations_course_language
        UNIQUE (course_id, language_code)
);

-- Índices para acelerar las búsquedas.
CREATE INDEX IF NOT EXISTS idx_course_translations_course_id
    ON course_translations(course_id);

CREATE INDEX IF NOT EXISTS idx_course_translations_language
    ON course_translations(language_code);

COMMIT;
