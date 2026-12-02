'use strict';

const express = require('express');
const authenticate = require('../middleware/authenticate');
const controller = require('../controllers/enrollment.controller');

const router = express.Router();

// Todas las rutas de inscripción requieren autenticación.
router.use(authenticate);

router.post('/', controller.create);

router.get('/me', controller.getMine);

router.get('/:id', controller.getById);

router.patch('/:id/progress', controller.updateProgress);

router.patch('/:id/cancel', controller.cancel);

module.exports = router;
