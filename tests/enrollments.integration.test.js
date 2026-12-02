'use strict';

require('dotenv').config();

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const argon2 = require('argon2');

const { pool, sequelize } = require('../src/config/database');
const { User, Course, Category } = require('../src/models');
const app = require('../src/app');

const password = 'PruebaTemporal2026!';

let server;
let baseUrl;
let category;
let studentA;
let studentB;
let freeCourse;
let paidCourse;

let tokenA;
let tokenB;

async function api(path, { method = 'GET', token, body } = {}) {
    const headers = {};

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });

    const data = await response.json().catch(() => ({}));

    return {
        status: response.status,
        body: data
    };
}

async function createStudent(name) {
    return User.create({
        name,
        email: `${crypto.randomUUID()}@example.test`,
        passwordHash: await argon2.hash(password),
        role: 'student',
        emailVerifiedAt: new Date()
    });
}

async function login(student) {
    const result = await api('/auth/login', {
        method: 'POST',
        body: {
            email: student.email,
            password
        }
    });

    assert.equal(result.status, 200, 'El login debe funcionar.');
    assert.ok(result.body.data?.token);

    return result.body.data.token;
}

// Preparar registros temporales y un servidor aislado para la prueba.
before(async () => {
    await sequelize.authenticate();

    category = await Category.create({
        name: `Categoria test ${crypto.randomUUID()}`,
        description: 'Categoría temporal para pruebas automatizadas.'
    });

    studentA = await createStudent('Estudiante de prueba A');
    studentB = await createStudent('Estudiante de prueba B');

    freeCourse = await Course.create({
        title: `Curso gratuito test ${crypto.randomUUID()}`,
        description: 'Curso temporal gratuito.',
        price: 0,
        category_id: category.id
    });

    paidCourse = await Course.create({
        title: `Curso de pago test ${crypto.randomUUID()}`,
        description: 'Curso temporal de pago.',
        price: 59.99,
        category_id: category.id
    });

    // Primero iniciar el servidor temporal para disponer de baseUrl.
    server = await new Promise((resolve, reject) => {
        const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
        instance.once('error', reject);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

    // Después autenticar a los estudiantes.
    tokenA = await login(studentA);
    tokenB = await login(studentB);
});

// Eliminar registros temporales incluso si alguna prueba falla.
after(async () => {
    try {
        if (server) {
            await new Promise(resolve => server.close(resolve));
        }

        if (freeCourse) {
            await Course.destroy({ where: { id: freeCourse.id } });
        }

        if (paidCourse) {
            await Course.destroy({ where: { id: paidCourse.id } });
        }

        if (studentA) {
            await User.destroy({ where: { id: studentA.id } });
        }

        if (studentB) {
            await User.destroy({ where: { id: studentB.id } });
        }

        if (category) {
            await Category.destroy({ where: { id: category.id } });
        }

        console.log('✅ Datos temporales de inscripciones eliminados.');
    } finally {
        await Promise.allSettled([
            pool.end(),
            sequelize.close()
        ]);
    }
});

test('módulo de inscripciones: permisos, pagos y progreso', async () => {
    // 1. Las rutas deben exigir autenticación.
    let result = await api('/enrollments/me');
    assert.equal(result.status, 401);

    result = await api('/enrollments', {
        method: 'POST',
        body: { course_id: freeCourse.id }
    });
    assert.equal(result.status, 401);

    // 2. Inscripción gratuita.
    result = await api('/enrollments', {
        method: 'POST',
        token: tokenA,
        body: { course_id: freeCourse.id }
    });

    assert.equal(result.status, 201);
    assert.equal(result.body.data.status, 'active');

    const enrollmentId = result.body.data.id;

    // 3. Evitar inscripciones duplicadas.
    result = await api('/enrollments', {
        method: 'POST',
        token: tokenA,
        body: { course_id: freeCourse.id }
    });
    assert.equal(result.status, 409);

    // 4. Consultar las inscripciones propias.
    result = await api('/enrollments/me', { token: tokenA });
    assert.equal(result.status, 200);
    assert.ok(result.body.data.some(item => item.id === enrollmentId));

    // 5. Consultar el detalle.
    result = await api(`/enrollments/${enrollmentId}`, {
        token: tokenA
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.data.course.id, freeCourse.id);

    // 6. Impedir que otro estudiante consulte o modifique la inscripción.
    result = await api(`/enrollments/${enrollmentId}`, {
        token: tokenB
    });
    assert.equal(result.status, 403);

    result = await api(`/enrollments/${enrollmentId}/progress`, {
        method: 'PATCH',
        token: tokenB,
        body: { progress: 30 }
    });
    assert.equal(result.status, 403);

    // 7. Validar el rango del progreso.
    result = await api(`/enrollments/${enrollmentId}/progress`, {
        method: 'PATCH',
        token: tokenA,
        body: { progress: 150 }
    });
    assert.equal(result.status, 400);

    // 8. Actualizar progreso y completar el curso.
    result = await api(`/enrollments/${enrollmentId}/progress`, {
        method: 'PATCH',
        token: tokenA,
        body: { progress: 50 }
    });
    assert.equal(result.status, 200);
    assert.equal(Number(result.body.data.progress), 50);

    result = await api(`/enrollments/${enrollmentId}/progress`, {
        method: 'PATCH',
        token: tokenA,
        body: { progress: 100 }
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.data.status, 'completed');
    assert.ok(result.body.data.completedAt);

    // 9. No permitir cancelar un curso completado.
    result = await api(`/enrollments/${enrollmentId}/cancel`, {
        method: 'PATCH',
        token: tokenA
    });
    assert.equal(result.status, 409);

    // 10. Los cursos de pago quedan pendientes.
    result = await api('/enrollments', {
        method: 'POST',
        token: tokenA,
        body: { course_id: paidCourse.id }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.data.status, 'pending_payment');

    const paidEnrollmentId = result.body.data.id;

    // Un curso pendiente de pago no puede registrar progreso.
    result = await api(`/enrollments/${paidEnrollmentId}/progress`, {
        method: 'PATCH',
        token: tokenA,
        body: { progress: 20 }
    });
    assert.equal(result.status, 409);

    // 11. Cancelar y reactivar la inscripción.
    result = await api(`/enrollments/${paidEnrollmentId}/cancel`, {
        method: 'PATCH',
        token: tokenA
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.data.status, 'cancelled');

    result = await api('/enrollments', {
        method: 'POST',
        token: tokenA,
        body: { course_id: paidCourse.id }
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.data.status, 'pending_payment');
    assert.equal(result.body.data.id, paidEnrollmentId);

    console.log('✅ Todas las reglas del módulo de inscripciones pasaron.');
});
