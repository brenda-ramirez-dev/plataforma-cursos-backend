'use strict';

const swaggerAutogen = require('swagger-autogen')({
    openapi: '3.0.0',
    language: 'en-US'
});

const doc = {
    info: {
        title: 'Plataforma de Cursos API REST',
        description:
            'API REST multilingüe para la plataforma global de cursos. ' +
            'Incluye autenticación, gestión de usuarios, catálogo, ' +
            'inscripciones, progreso académico y analíticas administrativas.',
        version: '2.2.0'
    },

    servers: [
        {
            url: 'http://localhost:3000',
            description: 'Servidor local de desarrollo'
        }
    ],

    tags: [
        {
            name: 'Health',
            description: 'Estado y disponibilidad de la API'
        },
        {
            name: 'Autenticación',
            description: 'Registro, inicio de sesión y gestión de credenciales'
        },
        {
            name: 'Usuarios',
            description: 'Perfiles y administración de usuarios'
        },
        {
            name: 'Categorías',
            description: 'Gestión y consulta de categorías'
        },
        {
            name: 'Cursos',
            description: 'Catálogo y administración de cursos'
        },
        {
            name: 'Inscripciones',
            description: 'Inscripciones, cancelaciones y progreso académico'
        },
        {
            name: 'Analíticas',
            description: 'Indicadores y estadísticas administrativas'
        },
        {
            name: 'Traducciones',
            description: 'Consulta y administración de contenidos en español, inglés y francés'
        },
        {
            name: 'Notificaciones',
            description: 'Envío de notificaciones por correo electrónico'
        }
    ],

    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Ingresa el JWT obtenido al iniciar sesión.'
            }
        }
    }
};

const outputFile = './swagger-output.json';

// app.js es el punto de entrada que registra los routers.
const endpointsFiles = ['./src/app.js'];

swaggerAutogen(outputFile, endpointsFiles, doc).then(() => {
    console.log('Swagger generado correctamente: swagger-output.json');
}).catch(error => {
    console.error('Error al generar Swagger:', error);
    process.exitCode = 1;
});
