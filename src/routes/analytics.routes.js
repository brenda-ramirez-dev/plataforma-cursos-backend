'use strict';

const express = require('express');
const authenticate = require('../middleware/authenticate');
const controller = require('../controllers/analytics.controller');

const router = express.Router();

function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            error: {
                code: 'FORBIDDEN',
                message: 'Se requieren permisos de administrador.'
            }
        });
    }

    return next();
}

// Todas las rutas requieren JWT y rol de administrador.
router.use(authenticate, requireAdmin);

router.get('/overview', controller.getOverview);
router.get('/top-courses', controller.getTopCourses);
router.get('/enrollment-trends', controller.getEnrollmentTrends);

module.exports = router;
