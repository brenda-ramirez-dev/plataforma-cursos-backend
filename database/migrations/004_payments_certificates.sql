BEGIN;

-- Índice único necesario para validar que usuario y curso coincidan
-- exactamente con la inscripción referenciada.
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollments_id_user_course
  ON enrollments (id, user_id, course_id);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  provider VARCHAR(20) NOT NULL CHECK (provider IN ('stripe', 'paypal')),
  provider_reference VARCHAR(255),
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_enrollment_owner_course
    FOREIGN KEY (enrollment_id, user_id, course_id)
    REFERENCES enrollments(id, user_id, course_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_course_id ON payments(course_id);
CREATE INDEX IF NOT EXISTS idx_payments_enrollment_id ON payments(enrollment_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_provider_reference
  ON payments(provider, provider_reference)
  WHERE provider_reference IS NOT NULL;

-- Solo puede existir un pago pendiente o confirmado por inscripción.
-- Los pagos fallidos o reembolsados permiten volver a intentarlo.
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_one_open_per_enrollment
  ON payments(enrollment_id)
  WHERE status IN ('pending', 'paid');

CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id INTEGER NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  verification_code UUID NOT NULL UNIQUE,
  file_path VARCHAR(500) NOT NULL,
  sha256 CHAR(64) NOT NULL UNIQUE CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  blockchain_tx VARCHAR(100),
  blockchain_network VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_certificates_enrollment_owner_course
    FOREIGN KEY (enrollment_id, user_id, course_id)
    REFERENCES enrollments(id, user_id, course_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_certificates_user_id ON certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_course_id ON certificates(course_id);

COMMIT;
