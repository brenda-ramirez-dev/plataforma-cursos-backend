'use strict';

require('dotenv').config();

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const argon2 = require('argon2');

const { pool, sequelize } = require('../src/config/database');
const { User, Category, Course, Enrollment } = require('../src/models');
const app = require('../src/app');

let server;
let baseUrl;

let adminToken;
let studentToken;

let student;
let category;
let freeCourse;
let paidCourse;

let baselineOverview;
let baselineTrends;

// Realiza solicitudes HTTP a la API.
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

    return {
        status: response.status,
        body: await response.json()
    };
}

async function login(email, password) {
    const result = await api('/auth/login', {
        method: 'POST',
        body: { email, password }
    });

    assert.equal(result.status, 200, 'El inicio de sesión debe funcionar.');
    assert.ok(result.body.data?.token);

    return result.body.data.token;
}

// Preparar servidor y datos de prueba.
before(async () => {
    await sequelize.authenticate();

    server = await new Promise((resolve, reject) => {
        const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
        instance.once('error', reject);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

    // Autenticar administrador existente.
    adminToken = await login(
        process.env.ADMIN_EMAIL,
        process.env.ADMIN_PASSWORD
    );

    // Guardar estadísticas iniciales para medir los cambios.
    const overview = await api('/analytics/overview', {
        token: adminToken
    });

    assert.equal(overview.status, 200);
    baselineOverview = overview.body.data;

    const trends = await api('/analytics/enrollment-trends', {
        token: adminToken
    });

    assert.equal(trends.status, 200);
    baselineTrends = trends.body.data;

    // Crear estudiante temporal.
    student = await User.create({
        name: 'Estudiante de analíticas',
        email: `${crypto.randomUUID()}@example.test`,
        passwordHash: await argon2.hash('PruebaTemporal2026!'),
        role: 'student',
        emailVerifiedAt: new Date()
    });

    studentToken = await login(
        student.email,
        'PruebaTemporal2026!'
    );

    // Crear categoría y cursos temporales.
    category = await Category.create({
        name: `Categoria analytics ${crypto.randomUUID()}`,
        description: 'Categoría temporal de pruebas.'
    });

    freeCourse = await Course.create({
        title: `Curso gratuito ${crypto.randomUUID()}`,
        description: 'Curso temporal gratuito.',
        price: 0,
        category_id: category.id
    });

    paidCourse = await Course.create({
        title: `Curso de pago ${crypto.randomUUID()}`,
        description: 'Curso temporal de pago.',
        price: 59.99,
        category_id: category.id
    });

    // Una inscripción activa y otra pendiente de pago.
    await Enrollment.create({
        userId: student.id,
        courseId: freeCourse.id,
        status: 'active',
        progress: 0
    });

    await Enrollment.create({
        userId: student.id,
        courseId: paidCourse.id,
        status: 'pending_payment',
        progress: 0
    });
});

// Limpiar los datos temporales después de las pruebas.
after(async () => {
    try {
        if (server) {
            await new Promise(resolve => server.close(resolve));
        }

        if (student) {
            await Enrollment.destroy({
                where: { userId: student.id }
            });
        }

        if (freeCourse) {
            await Course.destroy({
                where: { id: freeCourse.id }
            });
        }

        if (paidCourse) {
            await Course.destroy({
                where: { id: paidCourse.id }
            });
        }

        if (student) {
            await User.destroy({
                where: { id: student.id }
            });
        }

        if (category) {
            await Category.destroy({
                where: { id: category.id }
            });
        }

        console.log('✅ Datos temporales de analíticas eliminados.');
    } finally {
        await Promise.allSettled([
            pool.end(),
            sequelize.close()
        ]);
    }
});

test('analíticas: estadísticas, tendencias y permisos administrativos', async () => {
    // 1. Protección sin token.
    let result = await api('/analytics/overview');
    assert.equal(result.status, 401);

    // 2. Protección para estudiantes.
    result = await api('/analytics/overview', {
        token: studentToken
    });
    assert.equal(result.status, 403);

    // 3. Consultar resumen general.
    result = await api('/analytics/overview', {
        token: adminToken
    });

    assert.equal(result.status, 200);

    const overview = result.body.data;

    assert.equal(
        overview.users.students,
        baselineOverview.users.students + 1
    );

    assert.equal(
        overview.courses.total,
        baselineOverview.courses.total + 2
    );

    assert.equal(
        overview.enrollments.total,
        baselineOverview.enrollments.total + 2
    );

    assert.equal(
        overview.enrollments.active,
        baselineOverview.enrollments.active + 1
    );

    assert.equal(
        overview.enrollments.pending_payment,
        baselineOverview.enrollments.pending_payment + 1
    );

    // 4. Comprobar cursos populares.
    result = await api('/analytics/top-courses?limit=20', {
        token: adminToken
    });

    assert.equal(result.status, 200);

    const freeTopCourse = result.body.data.find(
        course => course.id === freeCourse.id
    );

    const paidTopCourse = result.body.data.find(
        course => course.id === paidCourse.id
    );

    assert.ok(freeTopCourse);
    assert.ok(paidTopCourse);

    assert.equal(freeTopCourse.enrolled_students, 1);
    assert.equal(paidTopCourse.enrolled_students, 0);

    // 5. Validar límite de resultados.
    result = await api('/analytics/top-courses?limit=25', {
        token: adminToken
    });

    assert.equal(result.status, 400);

    // 6. Comprobar tendencia de los últimos seis meses.
    result = await api('/analytics/enrollment-trends', {
        token: adminToken
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.data.length, 6);

    const currentMonthBefore = baselineTrends.at(-1).enrollments;
    const currentMonthAfter = result.body.data.at(-1).enrollments;

    assert.equal(
        currentMonthAfter,
        currentMonthBefore + 1
    );

    console.log('✅ Estadísticas y permisos de analíticas verificados.');
});
