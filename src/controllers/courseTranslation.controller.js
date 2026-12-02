'use strict';

const {
    Course,
    CourseTranslation
} = require('../models');

const controller = {};

const supportedLanguages = ['es', 'en', 'fr'];
const translationLanguages = ['en', 'fr'];

function validId(value) {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validText(value) {
    return value === undefined ||
        value === null ||
        typeof value === 'string';
}

// Busca un curso y verifica si el usuario puede administrar
// sus traducciones.
async function getManagedCourse(req, res) {
    const courseId = validId(req.params.courseId);

    if (!courseId) {
        res.status(400).json({
            success: false,
            error: {
                code: 'INVALID_COURSE_ID',
                message: 'El identificador del curso no es válido.'
            }
        });
        return null;
    }

    const course = await Course.findByPk(courseId);

    if (!course) {
        res.status(404).json({
            success: false,
            error: {
                code: 'COURSE_NOT_FOUND',
                message: 'El curso solicitado no existe.'
            }
        });
        return null;
    }

    const isAdmin = req.user.role === 'admin';

    const isOwner =
        req.user.role === 'instructor' &&
        Number(course.created_by) === Number(req.user.id);

    if (!isAdmin && !isOwner) {
        res.status(403).json({
            success: false,
            error: {
                code: 'FORBIDDEN',
                message: 'No tienes permiso para administrar las traducciones de este curso.'
            }
        });
        return null;
    }

    return course;
}

// ============================================================
// GET /api/v1/courses/:id/translation?lang=es|en|fr
// Obtener un curso en el idioma solicitado.
// Si no existe traducción, utilizar español como respaldo.
// ============================================================

controller.getLocalizedCourse = async (req, res, next) => {
    try {
        const id = validId(req.params.id);

        if (!id) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_COURSE_ID',
                    message: 'El identificador del curso no es válido.'
                }
            });
        }

        const language = String(req.query.lang || 'es')
            .trim()
            .toLowerCase();

        if (!supportedLanguages.includes(language)) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'UNSUPPORTED_LANGUAGE',
                    message: 'Los idiomas disponibles son es, en y fr.'
                }
            });
        }

        const course = await Course.findByPk(id);

        if (!course) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'COURSE_NOT_FOUND',
                    message: 'El curso solicitado no existe.'
                }
            });
        }

        let localizedCourse = {
            title: course.title,
            description: course.description,
            content: course.content
        };

        let resolvedLanguage = 'es';
        let fallback = false;

        if (language !== 'es') {
            const translation = await CourseTranslation.findOne({
                where: {
                    courseId: id,
                    languageCode: language
                }
            });

            if (translation) {
                localizedCourse = {
                    title: translation.title,
                    description: translation.description,
                    content: translation.content
                };

                resolvedLanguage = language;
            } else {
                fallback = true;
            }
        }

        return res.status(200).json({
            success: true,
            data: {
                course: {
                    id: course.id,
                    ...localizedCourse,
                    price: course.price,
                    category_id: course.category_id
                },
                language: {
                    requested: language,
                    resolved: resolvedLanguage,
                    fallback
                }
            }
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// GET /api/v1/courses/:courseId/translations
// Consultar las traducciones existentes.
// Solo administradores e instructores propietarios.
// ============================================================

controller.listTranslations = async (req, res, next) => {
    try {
        const course = await getManagedCourse(req, res);

        if (!course) return;

        const translations = await CourseTranslation.findAll({
            where: { courseId: course.id },
            order: [['languageCode', 'ASC']]
        });

        return res.status(200).json({
            success: true,
            data: translations
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// PUT /api/v1/courses/:courseId/translations/:languageCode
// Crear o actualizar una traducción.
// ============================================================

controller.upsertTranslation = async (req, res, next) => {
    try {
        const language = String(req.params.languageCode || '')
            .trim()
            .toLowerCase();

        if (!translationLanguages.includes(language)) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_TRANSLATION_LANGUAGE',
                    message: 'Solo puedes registrar traducciones en inglés (en) o francés (fr).'
                }
            });
        }

        const body = req.body || {};
        const title = typeof body.title === 'string'
            ? body.title.trim()
            : '';

        if (!title || title.length > 200) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_TITLE',
                    message: 'El título es obligatorio y debe tener máximo 200 caracteres.'
                }
            });
        }

        if (!validText(body.description) || !validText(body.content)) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_TEXT',
                    message: 'La descripción y el contenido deben ser texto o null.'
                }
            });
        }

        const course = await getManagedCourse(req, res);

        if (!course) return;

        const values = {
            title,
            description: body.description ?? null,
            content: body.content ?? null
        };

        let translation = await CourseTranslation.findOne({
            where: {
                courseId: course.id,
                languageCode: language
            }
        });

        let status;
        let message;

        if (translation) {
            await translation.update(values);
            status = 200;
            message = 'Traducción actualizada correctamente.';
        } else {
            translation = await CourseTranslation.create({
                courseId: course.id,
                languageCode: language,
                ...values
            });

            status = 201;
            message = 'Traducción creada correctamente.';
        }

        return res.status(status).json({
            success: true,
            message,
            data: translation
        });

    } catch (error) {
        if (
            error.name === 'SequelizeUniqueConstraintError' ||
            error.original?.code === '23505'
        ) {
            return res.status(409).json({
                success: false,
                error: {
                    code: 'DUPLICATE_TRANSLATION',
                    message: 'Ya existe una traducción para este curso e idioma.'
                }
            });
        }

        return next(error);
    }
};

// ============================================================
// DELETE /api/v1/courses/:courseId/translations/:languageCode
// Eliminar una traducción sin borrar el curso original.
// ============================================================

controller.deleteTranslation = async (req, res, next) => {
    try {
        const language = String(req.params.languageCode || '')
            .trim()
            .toLowerCase();

        if (!translationLanguages.includes(language)) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_TRANSLATION_LANGUAGE',
                    message: 'El idioma debe ser en o fr.'
                }
            });
        }

        const course = await getManagedCourse(req, res);

        if (!course) return;

        const translation = await CourseTranslation.findOne({
            where: {
                courseId: course.id,
                languageCode: language
            }
        });

        if (!translation) {
            return res.status(404).json({
                success: false,
                error: {
                    code: 'TRANSLATION_NOT_FOUND',
                    message: 'No existe una traducción para ese idioma.'
                }
            });
        }

        await translation.destroy();

        return res.status(200).json({
            success: true,
            message: 'Traducción eliminada correctamente.'
        });

    } catch (error) {
        return next(error);
    }
};

module.exports = controller;
