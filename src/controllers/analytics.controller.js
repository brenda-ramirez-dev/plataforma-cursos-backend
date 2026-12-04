'use strict';

const { pool } = require('../config/database');

const analyticsController = {};

// ============================================================
// GET /api/v1/analytics/overview
// Resumen general de la plataforma.
// ============================================================

analyticsController.getOverview = async (req, res, next) => {
    try {
        const [usersResult, coursesResult, enrollmentsResult] =
            await Promise.all([

                pool.query(`
                    SELECT
                        COUNT(*) FILTER (WHERE role = 'student') AS students,
                        COUNT(*) FILTER (WHERE role = 'instructor') AS instructors,
                        COUNT(*) FILTER (WHERE role = 'admin') AS admins,
                        COUNT(*) AS total
                    FROM users
                `),

                pool.query(`
                    SELECT COUNT(*) AS total
                    FROM courses
                `),

                pool.query(`
                    SELECT
                        COUNT(*) AS total,
                        COUNT(*) FILTER (WHERE status = 'active') AS active,
                        COUNT(*) FILTER (WHERE status = 'pending_payment') AS pending_payment,
                        COUNT(*) FILTER (WHERE status = 'completed') AS completed,
                        COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled
                    FROM enrollments
                `)
            ]);

        const users = usersResult.rows[0];
        const enrollments = enrollmentsResult.rows[0];

        const active = Number(enrollments.active);
        const completed = Number(enrollments.completed);

        // La tasa considera solamente inscripciones activas
        // y completadas. Excluye pendientes de pago y canceladas.
        const eligible = active + completed;

        const completionRate = eligible > 0
            ? Number(((completed / eligible) * 100).toFixed(2))
            : 0;

        return res.status(200).json({
            success: true,
            data: {
                users: {
                    total: Number(users.total),
                    students: Number(users.students),
                    instructors: Number(users.instructors),
                    admins: Number(users.admins)
                },

                courses: {
                    total: Number(coursesResult.rows[0].total)
                },

                enrollments: {
                    total: Number(enrollments.total),
                    active,
                    pending_payment: Number(enrollments.pending_payment),
                    completed,
                    cancelled: Number(enrollments.cancelled)
                },

                completion_rate: completionRate
            }
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// GET /api/v1/analytics/top-courses?limit=5
// Cursos con mayor cantidad de inscripciones efectivas.
// ============================================================

analyticsController.getTopCourses = async (req, res, next) => {
    try {
        const limit = req.query.limit === undefined
            ? 5
            : Number(req.query.limit);

        if (
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 20
        ) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_LIMIT',
                    message: 'El límite debe ser un entero entre 1 y 20.'
                }
            });
        }

        const result = await pool.query(`
            SELECT
                c.id,
                c.title,
                cat.name AS category_name,

                COUNT(e.id) FILTER (
                    WHERE e.status IN ('active', 'completed')
                ) AS enrolled_students,

                COUNT(e.id) FILTER (
                    WHERE e.status = 'completed'
                ) AS completed_students

            FROM courses c

            LEFT JOIN categories cat
                ON cat.id = c.category_id

            LEFT JOIN enrollments e
                ON e.course_id = c.id

            GROUP BY c.id, c.title, cat.name

            ORDER BY enrolled_students DESC, c.title ASC

            LIMIT $1
        `, [limit]);

        const courses = result.rows.map(course => ({
            ...course,
            enrolled_students: Number(course.enrolled_students),
            completed_students: Number(course.completed_students)
        }));

        return res.status(200).json({
            success: true,
            data: courses
        });

    } catch (error) {
        return next(error);
    }
};

// ============================================================
// GET /api/v1/analytics/enrollment-trends
// Inscripciones efectivas de los últimos seis meses.
// ============================================================

analyticsController.getEnrollmentTrends = async (req, res, next) => {
    try {
        const result = await pool.query(`
            WITH months AS (
                SELECT generate_series(
                    date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
                    date_trunc('month', CURRENT_DATE),
                    INTERVAL '1 month'
                ) AS month_start
            )

            SELECT
                TO_CHAR(m.month_start, 'YYYY-MM') AS month,

                COUNT(e.id) FILTER (
                    WHERE e.status IN ('active', 'completed')
                ) AS enrollments

            FROM months m

            LEFT JOIN enrollments e
                ON date_trunc('month', e.enrolled_at) = m.month_start

            GROUP BY m.month_start

            ORDER BY m.month_start ASC
        `);

        const trends = result.rows.map(item => ({
            month: item.month,
            enrollments: Number(item.enrollments)
        }));

        return res.status(200).json({
            success: true,
            data: trends
        });

    } catch (error) {
        return next(error);
    }
};

module.exports = analyticsController;
