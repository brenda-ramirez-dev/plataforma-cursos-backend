'use strict';

require('dotenv').config();

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const argon2 = require('argon2');

const { pool, sequelize } = require('../src/config/database');
const { User, Category, Course } = require('../src/models');
const app = require('../src/app');

let server;
let baseUrl;

let adminToken;
let studentToken;
let ownerInstructorToken;
let otherInstructorToken;

let category;
let student;
let ownerInstructor;
let otherInstructor;
let course;
let apiCreatedCourseId;

const temporaryPassword = 'PruebaTemporal2026!';

async function api(path, options = {}) {
    const headers = {
        ...(options.body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
        ...(options.token
            ? { Authorization: `Bearer ${options.token}` }
            : {})
    };

    const response = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers,
        ...(options.body !== undefined
            ? { body: JSON.stringify(options.body) }
            : {})
    });

    return {
        status: response.status,
        body: await response.json().catch(() => ({}))
    };
}

async function login(email, password) {
    const result = await api('/auth/login', {
        method: 'POST',
        body: { email, password }
    });

    assert.equal(result.status, 200, 'El login debe funcionar.');
    assert.ok(result.body.data?.token, 'Se esperaba un JWT.');

    return result.body.data.token;
}

async function createUser(name, role) {
    return User.create({
        name,
        email: `${crypto.randomUUID()}@example.test`,
        passwordHash: await argon2.hash(temporaryPassword),
        role,
        emailVerifiedAt: new Date()
    });
}

// Preparar la base de datos, servidor y usuarios temporales.
before(async () => {
    await sequelize.authenticate();

    // Primero se inicia el servidor para disponer de baseUrl.
    server = await new Promise((resolve, reject) => {
        const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
        instance.once('error', reject);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

    // Autenticar al administrador existente.
    adminToken = await login(
        process.env.ADMIN_EMAIL,
        process.env.ADMIN_PASSWORD
    );

    // Crear los usuarios temporales.
    student = await createUser('Estudiante de traducciones', 'student');
    ownerInstructor = await createUser('Instructor propietario', 'instructor');
    otherInstructor = await createUser('Instructor diferente', 'instructor');

    studentToken = await login(student.email, temporaryPassword);
    ownerInstructorToken = await login(
        ownerInstructor.email,
        temporaryPassword
    );
    otherInstructorToken = await login(
        otherInstructor.email,
        temporaryPassword
    );

    // Crear una categoría y un curso perteneciente al instructor propietario.
    category = await Category.create({
        name: `Categoria translations ${crypto.randomUUID()}`,
        description: 'Categoría temporal para pruebas.'
    });

    course = await Course.create({
        title: `Curso original ${crypto.randomUUID()}`,
        description: 'Descripción original en español.',
        content: 'Contenido original del curso en español.',
        price: 0,
        category_id: category.id,
        created_by: ownerInstructor.id
    });
});

// Limpiar los registros temporales al terminar.
after(async () => {
    try {
        if (server) {
            await new Promise(resolve => server.close(resolve));
        }

        if (apiCreatedCourseId) {
            await Course.destroy({ where: { id: apiCreatedCourseId } });
        }

        if (course) {
            await Course.destroy({ where: { id: course.id } });
        }

        if (category) {
            await Category.destroy({ where: { id: category.id } });
        }

        if (student) {
            await User.destroy({ where: { id: student.id } });
        }

        if (ownerInstructor) {
            await User.destroy({ where: { id: ownerInstructor.id } });
        }

        if (otherInstructor) {
            await User.destroy({ where: { id: otherInstructor.id } });
        }

        console.log('✅ Datos temporales de traducciones eliminados.');
    } finally {
        await Promise.allSettled([
            pool.end(),
            sequelize.close()
        ]);
    }
});

test('traducciones: idiomas, fallback y permisos por propietario', async () => {
    // 1. El contenido original en español es público.
    let result = await api(`/courses/${course.id}/translation?lang=es`);

    assert.equal(result.status, 200);
    assert.equal(result.body.data.language.resolved, 'es');
    assert.equal(result.body.data.language.fallback, false);
    assert.equal(
        result.body.data.course.content,
        'Contenido original del curso en español.'
    );

    // 2. Si no existe traducción, se utiliza el español.
    result = await api(`/courses/${course.id}/translation?lang=en`);

    assert.equal(result.status, 200);
    assert.equal(result.body.data.language.requested, 'en');
    assert.equal(result.body.data.language.resolved, 'es');
    assert.equal(result.body.data.language.fallback, true);

    // 3. Rechazar un idioma no soportado.
    result = await api(`/courses/${course.id}/translation?lang=de`);
    assert.equal(result.status, 400);

    // 4. La escritura requiere autenticación.
    result = await api(`/courses/${course.id}/translations/en`, {
        method: 'PUT',
        body: { title: 'English title' }
    });
    assert.equal(result.status, 401);

    // 5. Crear traducción como administrador.
    result = await api(`/courses/${course.id}/translations/en`, {
        method: 'PUT',
        token: adminToken,
        body: {
            title: 'Introduction to Web Development',
            description: 'Course description in English.',
            content: 'Course content in English.'
        }
    });

    assert.equal(result.status, 201);
    assert.equal(result.body.data.languageCode, 'en');

    // 6. Consultar el curso en inglés.
    result = await api(`/courses/${course.id}/translation?lang=en`);

    assert.equal(result.status, 200);
    assert.equal(result.body.data.language.resolved, 'en');
    assert.equal(result.body.data.language.fallback, false);
    assert.equal(
        result.body.data.course.title,
        'Introduction to Web Development'
    );

    // 7. Actualizar la traducción existente.
    result = await api(`/courses/${course.id}/translations/en`, {
        method: 'PUT',
        token: adminToken,
        body: {
            title: 'Modern Web Development',
            description: 'Updated English description.',
            content: 'Updated English content.'
        }
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.data.title, 'Modern Web Development');

    // 8. Consultar las traducciones como administrador.
    result = await api(`/courses/${course.id}/translations`, {
        token: adminToken
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.data.length, 1);

    // 9. Un estudiante no puede administrar traducciones.
    result = await api(`/courses/${course.id}/translations`, {
        token: studentToken
    });
    assert.equal(result.status, 403);

    result = await api(`/courses/${course.id}/translations/fr`, {
        method: 'PUT',
        token: studentToken,
        body: {
            title: 'Développement Web',
            description: 'Description en français.',
            content: 'Contenu en français.'
        }
    });
    assert.equal(result.status, 403);

    // 10. El instructor propietario sí puede crear traducciones.
    result = await api(`/courses/${course.id}/translations/fr`, {
        method: 'PUT',
        token: ownerInstructorToken,
        body: {
            title: 'Développement Web',
            description: 'Description en français.',
            content: 'Contenu en français.'
        }
    });

    assert.equal(result.status, 201);

    // 11. Un instructor diferente no puede administrar ese curso.
    result = await api(`/courses/${course.id}/translations`, {
        token: otherInstructorToken
    });
    assert.equal(result.status, 403);

    result = await api(`/courses/${course.id}/translations/fr`, {
        method: 'PUT',
        token: otherInstructorToken,
        body: {
            title: 'Another translation',
            description: 'Not allowed.',
            content: 'Not allowed.'
        }
    });
    assert.equal(result.status, 403);

    result = await api(`/courses/${course.id}/translations/fr`, {
        method: 'DELETE',
        token: otherInstructorToken
    });
    assert.equal(result.status, 403);

    // 12. El instructor propietario puede consultar y eliminar su traducción.
    result = await api(`/courses/${course.id}/translations`, {
        token: ownerInstructorToken
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.data.length, 2);

    result = await api(`/courses/${course.id}/translations/fr`, {
        method: 'DELETE',
        token: ownerInstructorToken
    });
    assert.equal(result.status, 200);

    // 13. El administrador elimina la traducción inglesa.
    result = await api(`/courses/${course.id}/translations/en`, {
        method: 'DELETE',
        token: adminToken
    });
    assert.equal(result.status, 200);

    // 14. Al eliminar la traducción, vuelve el contenido en español.
    result = await api(`/courses/${course.id}/translation?lang=en`);

    assert.equal(result.status, 200);
    assert.equal(result.body.data.language.resolved, 'es');
    assert.equal(result.body.data.language.fallback, true);

    // 15. Crear un curso mediante la API con su contenido original en español.
    result = await api('/courses', {
        method: 'POST',
        token: ownerInstructorToken,
        body: {
            title: `Curso creado por API ${crypto.randomUUID()}`,
            description: 'Descripción del curso.',
            content: 'Contenido original creado mediante la API.',
            price: 0,
            category_id: category.id
        }
    });

    assert.equal(result.status, 201);
    assert.equal(
        result.body.data.content,
        'Contenido original creado mediante la API.'
    );

    apiCreatedCourseId = result.body.data.id;

    // 16. Actualizar el contenido original mediante la API.
    result = await api(`/courses/${apiCreatedCourseId}`, {
        method: 'PUT',
        token: ownerInstructorToken,
        body: {
            content: 'Contenido original actualizado mediante la API.'
        }
    });

    assert.equal(result.status, 200);
    assert.equal(
        result.body.data.content,
        'Contenido original actualizado mediante la API.'
    );

    // 17. Consultar el curso y comprobar que el contenido quedó guardado.
    result = await api(`/courses/${apiCreatedCourseId}`);

    assert.equal(result.status, 200);
    assert.equal(
        result.body.data.content,
        'Contenido original actualizado mediante la API.'
    );

    // 18. Rechazar contenido que no sea texto ni null.
    result = await api(`/courses/${apiCreatedCourseId}`, {
        method: 'PUT',
        token: ownerInstructorToken,
        body: {
            content: { texto: 'Esto no es válido.' }
        }
    });

    assert.equal(result.status, 400);

    console.log('✅ Todos los escenarios de traducciones y contenido original pasaron.');
});
