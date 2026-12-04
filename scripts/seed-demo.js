'use strict';

require('dotenv').config();

const { Pool } = require('pg');
const argon2 = require('argon2');

async function ensureUser(pool, { name, email, password, role }) {
  const normalized = email.trim().toLowerCase();
  const existing = await pool.query(
    'SELECT id, email, role FROM users WHERE LOWER(email) = LOWER($1)',
    [normalized]
  );
  if (existing.rows.length > 0) return existing.rows[0];

  const passwordHash = await argon2.hash(password);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, email_verified_at)
     VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
     RETURNING id, email, role`,
    [name, normalized, passwordHash, role]
  );
  return rows[0];
}

async function seedDemo() {
  if (process.env.AUTO_SEED_DEMO === 'false') {
    console.log('AUTO_SEED_DEMO=false: omitiendo carga de datos demo.');
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@cursoscloud.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const demoPassword = process.env.DEMO_USER_PASSWORD || adminPassword;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL no está configurada.');
  }
  if (!adminPassword || adminPassword.length < 12) {
    console.log('Seed demo omitido: define ADMIN_PASSWORD (mínimo 12 caracteres) en .env.');
    return;
  }

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    // 1. Usuarios listos para pruebas (Admin, Instructor, 2 Estudiantes)
    const admin = await ensureUser(pool, {
      name: process.env.ADMIN_NAME || 'Admin Plataforma',
      email: adminEmail,
      password: adminPassword,
      role: 'admin'
    });

    const instructor = await ensureUser(pool, {
      name: 'Carlos Méndez (Instructor)',
      email: 'instructor@cursoscloud.com',
      password: demoPassword,
      role: 'instructor'
    });

    const student1 = await ensureUser(pool, {
      name: 'Ana Estudiante',
      email: 'estudiante@cursoscloud.com',
      password: demoPassword,
      role: 'student'
    });

    const student2 = await ensureUser(pool, {
      name: 'Sofía Ramírez',
      email: 'sofia@cursoscloud.com',
      password: demoPassword,
      role: 'student'
    });

    // 2. Categoría y curso gratuito extra + enriquecer contenido/autor de cursos existentes
    await pool.query(
      `INSERT INTO categories (name, description)
       VALUES ('Programación Web', 'Desarrollo web frontend y backend.')
       ON CONFLICT (name) DO NOTHING`
    );

    const { rows: webCatRows } = await pool.query(
      "SELECT id FROM categories WHERE name = 'Programación Web' LIMIT 1"
    );
    const webCatId = webCatRows[0]?.id;

    if (webCatId) {
      const freeTitle = 'Fundamentos de Git y GitHub (Gratis)';
      const { rows: existingFree } = await pool.query(
        'SELECT id FROM courses WHERE title = $1 LIMIT 1',
        [freeTitle]
      );
      if (existingFree.length === 0) {
        await pool.query(
          `INSERT INTO courses (title, description, content, price, category_id, created_by)
           VALUES ($1, $2, $3, 0.00, $4, $5)`,
          [
            freeTitle,
            'Curso introductorio gratuito sobre control de versiones y trabajo colaborativo.',
            'Módulo 1: Repositorios y commits. Módulo 2: Ramas y Pull Requests. Módulo 3: Resolución de conflictos.',
            webCatId,
            instructor.id
          ]
        );
      }
    }

    await pool.query(
      `UPDATE courses
       SET created_by = COALESCE(created_by, $1),
           content = COALESCE(
             content,
             'Contenido estructurado del curso: teoría aplicada, laboratorios prácticos y proyecto evaluable.'
           )`,
      [instructor.id]
    );

    const { rows: courses } = await pool.query(
      'SELECT id, title, price FROM courses ORDER BY id ASC'
    );
    if (courses.length === 0) return;

    // 3. Traducciones en inglés (en) y francés (fr) para probar soporte multilingüe
    const translations = [
      {
        match: 'Desarrollo Backend con Node.js',
        en: ['Backend Development with Node.js', 'Building REST APIs with Express and PostgreSQL.', 'Module 1: Express architecture. Module 2: JWT security. Module 3: Deployment.'],
        fr: ['Développement Backend avec Node.js', 'Création d’API REST avec Express et PostgreSQL.', 'Module 1 : Architecture Express. Module 2 : Sécurité JWT. Module 3 : Déploiement.']
      },
      {
        match: 'PostgreSQL desde cero',
        en: ['PostgreSQL from Scratch', 'Relational database modeling and SQL queries.', 'Module 1: Schemas and constraints. Module 2: Indexes and transactions.'],
        fr: ['PostgreSQL de zéro', 'Modélisation relationnelle et requêtes SQL.', 'Module 1 : Schémas et contraintes. Module 2 : Index et transactions.']
      },
      {
        match: 'Fundamentos de Git y GitHub (Gratis)',
        en: ['Git & GitHub Fundamentals (Free)', 'Free introductory course on version control and team workflows.', 'Module 1: Commits. Module 2: Branches and Pull Requests.'],
        fr: ['Fondamentaux de Git et GitHub (Gratuit)', 'Cours gratuit sur le contrôle de version et la collaboration.', 'Module 1 : Commits. Module 2 : Branches et Pull Requests.']
      }
    ];

    for (const item of translations) {
      const course = courses.find((c) => c.title === item.match);
      if (!course) continue;
      for (const lang of ['en', 'fr']) {
        const [title, description, content] = item[lang];
        await pool.query(
          `INSERT INTO course_translations (course_id, language_code, title, description, content)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (course_id, language_code) DO NOTHING`,
          [course.id, lang, title, description, content]
        );
      }
    }

    // 4. Inscripciones variadas (respetando chk_enrollments_completion)
    const paidCourses = courses.filter((c) => Number(c.price) > 0);
    const freeCourse = courses.find((c) => Number(c.price) === 0);

    const enrollmentSpecs = [];
    if (paidCourses[0]) {
      enrollmentSpecs.push({ userId: student1.id, course: paidCourses[0], status: 'completed', progress: 100, daysAgo: 12, paidProvider: 'stripe' });
    }
    if (paidCourses[1]) {
      enrollmentSpecs.push({ userId: student1.id, course: paidCourses[1], status: 'active', progress: 45, daysAgo: 5, paidProvider: 'paypal' });
    }
    if (freeCourse) {
      enrollmentSpecs.push({ userId: student1.id, course: freeCourse, status: 'completed', progress: 100, daysAgo: 3, paidProvider: null });
    }
    if (paidCourses[0]) {
      enrollmentSpecs.push({ userId: student2.id, course: paidCourses[0], status: 'completed', progress: 100, daysAgo: 20, paidProvider: 'stripe' });
    }
    if (paidCourses[2]) {
      enrollmentSpecs.push({ userId: student2.id, course: paidCourses[2], status: 'active', progress: 70, daysAgo: 7, paidProvider: 'stripe' });
    }
    if (paidCourses[3]) {
      enrollmentSpecs.push({ userId: student2.id, course: paidCourses[3], status: 'pending_payment', progress: 0, daysAgo: 1, paidProvider: null });
    }

    for (const spec of enrollmentSpecs) {
      const completedAt = spec.status === 'completed' ? new Date() : null;
      await pool.query(
        `INSERT INTO enrollments (user_id, course_id, status, progress, enrolled_at, completed_at)
         VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP - ($5::int * INTERVAL '1 day'), $6)
         ON CONFLICT (user_id, course_id) DO NOTHING`,
        [spec.userId, spec.course.id, spec.status, spec.progress, spec.daysAgo, completedAt]
      );

      // 5. Pagos confirmados de demostración para historial y analíticas
      if (spec.paidProvider && Number(spec.course.price) > 0) {
        const { rows: enrRows } = await pool.query(
          'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
          [spec.userId, spec.course.id]
        );
        const enrollmentId = enrRows[0]?.id;
        if (enrollmentId) {
          const { rows: payExists } = await pool.query(
            "SELECT id FROM payments WHERE enrollment_id = $1 AND status IN ('pending', 'paid')",
            [enrollmentId]
          );
          if (payExists.length === 0) {
            const ref = `demo_${spec.paidProvider}_enr_${enrollmentId}`;
            await pool.query(
              `INSERT INTO payments (enrollment_id, user_id, course_id, provider, provider_reference, amount, currency, status, paid_at)
               VALUES ($1, $2, $3, $4, $5, $6, 'USD', 'paid', CURRENT_TIMESTAMP - ($7::int * INTERVAL '1 day'))
               ON CONFLICT DO NOTHING`,
              [enrollmentId, spec.userId, spec.course.id, spec.paidProvider, ref, spec.course.price, spec.daysAgo]
            );
          }
        }
      }
    }

    console.log(`Seed demo verificado: admin=${admin.email}, instructor=${instructor.email}, estudiantes=${student1.email}, ${student2.email}`);
  } finally {
    await pool.end();
  }
}

seedDemo().catch((error) => {
  console.error('Error en seed-demo:', error.message);
  process.exitCode = 1;
});
