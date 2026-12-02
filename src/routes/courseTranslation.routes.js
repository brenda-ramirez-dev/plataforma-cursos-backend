'use strict';

const express = require('express');
const authenticate = require('../middleware/authenticate');
const controller = require('../controllers/courseTranslation.controller');

const router = express.Router();

// Consulta pública de un curso en el idioma solicitado.
router.get(
    '/:id/translation',
    /* #swagger.tags = ['Traducciones'] */
    controller.getLocalizedCourse
);

// Gestión de traducciones protegida mediante JWT.
router.get(
    '/:courseId/translations',
    /* #swagger.tags = ['Traducciones'] */
    /* #swagger.security = [{ "bearerAuth": [] }] */
    authenticate,
    controller.listTranslations
);

router.put(
    '/:courseId/translations/:languageCode',
    /* #swagger.tags = ['Traducciones'] */
    /* #swagger.security = [{ "bearerAuth": [] }] */
    authenticate,
    controller.upsertTranslation
);

router.delete(
    '/:courseId/translations/:languageCode',
    /* #swagger.tags = ['Traducciones'] */
    /* #swagger.security = [{ "bearerAuth": [] }] */
    authenticate,
    controller.deleteTranslation
);

module.exports = router;
