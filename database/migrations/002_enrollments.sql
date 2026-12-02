-- ============================================================
-- MIGRACION 002: MODULO DE INSCRIPCIONES
-- Plataforma de Cursos - Codigo Chisme
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    -- Relaciones con estudiantes y cursos.
    user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    course_id INTEGER NOT NULL
        REFERENCES courses(id) ON DELETE CASCADE,

    -- Estado de la inscripción.
    status VARCHAR(30) NOT NULL DEFAULT 'active'
        CHECK (status IN (
            'pending_payment',
            'active',
            'completed',
            'cancelled'
        )),

    -- Progreso del estudiante: de 0 a 100%.
    progress NUMERIC(5,2) NOT NULL DEFAULT 0
        CHECK (progress >= 0 AND progress <= 100),

    -- Fechas importantes.
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Impide inscripciones duplicadas.
    CONSTRAINT uq_enrollments_user_course
        UNIQUE (user_id, course_id),

    -- Una inscripción completada debe tener avance del 100%
    -- y fecha de finalización.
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

-- Índices para acelerar las consultas habituales.
CREATE INDEX IF NOT EXISTS idx_enrollments_user_id
    ON enrollments(user_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_course_status
    ON enrollments(course_id, status);

CREATE INDEX IF NOT EXISTS idx_enrollments_status
    ON enrollments(status);

COMMIT;
