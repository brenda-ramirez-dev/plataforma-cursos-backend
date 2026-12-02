'use strict';

const { Enrollment, Course } = require('../models');

const enrollmentController = {};

const courseAttributes = [
    'id',
    'title',
    'description',
    'price',
    'category_id',
    'created_by'
];

function validId(value) {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;
}

function courseInclude() {
    return {
        model: Course,
        as: 'course',
        attributes: courseAttributes
    };
}

function isStudent(req) {
    return req.user?.role === 'student';
}

function handleDuplicate(error, res, next) {
    if (
        error.name === 'SequelizeUniqueConstraintError' ||
        error.original?.code === '23505'
    ) {
        return res.status(409).json({
            success: false,
            error: {
                code: 'ALREADY_ENROLLED',
                message: 'El estudiante ya tiene una inscripción para este curso.'
            }
        });
    }

    return next(error);
}

// ============================================================
// POST /api/v1/enrollments
// Inscribir al estudiante autenticado en un curso.
// ============================================================

enrollmentController.create = async (req, res, next) => {
    try {
        if (!isStudent(req)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'STUDENT_REQUIRED',
                    message: 'Solo los estudiantes pueden inscribirse a cursos.'
                }
            });
        }

        const courseId = validId(req.body?.course_id);

        if (!courseId) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_COURSE_ID',
                    message: 'Proporciona un course_id válido.'
                }
            });
        }

        const course = await Course.findByPk(courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'COURSE_NOT_FOUND',
                    message: 'El curso solicitado no existe.'
                }
            });
        }

        // Los cursos gratuitos se activan inmediatamente.
        // Los cursos de pago esperan la confirmación del pago.
        const status = Number(course.price) > 0
            ? 'pending_payment'
            : 'active';

        const existing = await Enrollment.findOne({
            where: {
                userId: req.user.id,
                courseId
            }
        });

        let enrollment;
        let httpStatus = 201;
        let message;

        if (existing) {
            if (existing.status !== 'cancelled') {
                return res.status(409).json({
                    success: false,
                    error: {
                        code: 'ALREADY_ENROLLED',
                        message: 'Ya existe una inscripción para este curso.',
                        enrollment_status: existing.status
                    }
                });
            }

            // Reactiva una inscripción cancelada.
            await existing.update({
                status,
                progress: 0,
                enrolledAt: new Date(),
                completedAt: null
            });

            enrollment = existing;
            httpStatus = 200;
            message = 'La inscripción anterior fue reactivada.';
        } else {
            enrollment = await Enrollment.create({
                userId: req.user.id,
                courseId,
                status,
                progress: 0
            });

            message = status === 'active'
                ? 'Inscripción realizada correctamente.'
                : 'Inscripción creada. Debes completar el pago para acceder al curso.';
        }

        const result = await Enrollment.findByPk(enrollment.id, {
            include: [courseInclude()]
        });

        return res.status(httpStatus).json({
            success: true,
            message,
            data: result
        });

    } catch (error) {
        return handleDuplicate(error, res, next);
    }
};

// ============================================================
// GET /api/v1/enrollments/me
// Consultar las inscripciones del estudiante autenticado.
// ============================================================

enrollmentController.getMine = async (req, res, next) => {
    try {
        if (!isStudent(req)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'STUDENT_REQUIRED',
                    message: 'Esta consulta está disponible para estudiantes.'
                }
            });
        }

        const enrollments = await Enrollment.findAll({
            where: { userId: req.user.id },
            include: [courseInclude()],
            order: [['enrolledAt', 'DESC']]
        });

        return res.status(200).json({
            success: true,
            data: enrollments
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// GET /api/v1/enrollments/:id
// Consultar una inscripción con control de permisos.
// ============================================================

enrollmentController.getById = async (req, res, next) => {
    try {
        const id = validId(req.params.id);

        if (!id) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_ID',
                    message: 'El ID debe ser un entero positivo.'
                }
            });
        }

        const enrollment = await Enrollment.findByPk(id, {
            include: [courseInclude()]
        });

        if (!enrollment) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'ENROLLMENT_NOT_FOUND',
                    message: 'Inscripción no encontrada.'
                }
            });
        }

        const isOwner =
            Number(enrollment.userId) === Number(req.user.id);

        const isAdmin = req.user.role === 'admin';

        const isCourseInstructor =
            req.user.role === 'instructor' &&
            enrollment.course &&
            Number(enrollment.course.created_by) === Number(req.user.id);

        if (!isOwner && !isAdmin && !isCourseInstructor) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'FORBIDDEN',
                    message: 'No tienes permiso para consultar esta inscripción.'
                }
            });
        }

        return res.status(200).json({
            success: true,
            data: enrollment
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// PATCH /api/v1/enrollments/:id/progress
// Actualizar el progreso de un curso.
// ============================================================

enrollmentController.updateProgress = async (req, res, next) => {
    try {
        if (!isStudent(req)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'STUDENT_REQUIRED',
                    message: 'Solo el estudiante puede actualizar su progreso.'
                }
            });
        }

        const id = validId(req.params.id);

        if (!id) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_ID',
                    message: 'El ID debe ser un entero positivo.'
                }
            });
        }

        const progress = req.body?.progress;

        if (
            typeof progress !== 'number' ||
            !Number.isFinite(progress) ||
            progress < 0 ||
            progress > 100
        ) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_PROGRESS',
                    message: 'El progreso debe ser un número entre 0 y 100.'
                }
            });
        }

        const enrollment = await Enrollment.findByPk(id);

        if (!enrollment) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'ENROLLMENT_NOT_FOUND',
                    message: 'Inscripción no encontrada.'
                }
            });
        }

        if (Number(enrollment.userId) !== Number(req.user.id)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'FORBIDDEN',
                    message: 'No puedes modificar el progreso de otro estudiante.'
                }
            });
        }

        if (!['active', 'completed'].includes(enrollment.status)) {
            return res.status(409).json({
                success: false,
                error: {
                    code: 'ENROLLMENT_NOT_ACTIVE',
                    message: 'Solo puedes actualizar el progreso de una inscripción activa.'
                }
            });
        }

        const completed = progress === 100;

        await enrollment.update({
            progress,
            status: completed ? 'completed' : 'active',
            completedAt: completed ? new Date() : null
        });

        return res.status(200).json({
            success: true,
            message: completed
                ? '¡Felicidades! Has completado el curso.'
                : 'Progreso actualizado correctamente.',
            data: enrollment
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// PATCH /api/v1/enrollments/:id/cancel
// Cancelar una inscripción sin borrar el historial.
// ============================================================

enrollmentController.cancel = async (req, res, next) => {
    try {
        if (!isStudent(req)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'STUDENT_REQUIRED',
                    message: 'Solo el estudiante puede cancelar su inscripción.'
                }
            });
        }

        const id = validId(req.params.id);

        if (!id) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_ID',
                    message: 'El ID debe ser un entero positivo.'
                }
            });
        }

        const enrollment = await Enrollment.findByPk(id);

        if (!enrollment) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'ENROLLMENT_NOT_FOUND',
                    message: 'Inscripción no encontrada.'
                }
            });
        }

        if (Number(enrollment.userId) !== Number(req.user.id)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'FORBIDDEN',
                    message: 'No puedes cancelar la inscripción de otro estudiante.'
                }
            });
        }

        if (!['active', 'pending_payment'].includes(enrollment.status)) {
            return res.status(409).json({
                success: false,
                error: {
                    code: 'INVALID_ENROLLMENT_STATUS',
                    message: 'Esta inscripción no se puede cancelar.'
                }
            });
        }

        await enrollment.update({
            status: 'cancelled',
            progress: 0,
            completedAt: null
        });

        return res.status(200).json({
            success: true,
            message: 'Inscripción cancelada correctamente.',
            data: enrollment
        });

    } catch (error) {
        return next(error);
    }
};

module.exports = enrollmentController;
