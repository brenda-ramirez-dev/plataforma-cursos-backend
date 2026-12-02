'use strict';

const { sequelize } = require('../config/database');

const defineUser = require('./User');

const User = defineUser(sequelize);
const Category = require('./Category');
const Course = require('./Course');
const Enrollment = require('./Enrollment');
const CourseTranslation = require('./CourseTranslation');

// ============================================================
// RELACIONES DE USUARIOS E INSCRIPCIONES
// ============================================================

User.hasMany(Enrollment, {
    foreignKey: 'userId',
    as: 'enrollments'
});

Enrollment.belongsTo(User, {
    foreignKey: 'userId',
    as: 'student'
});

// ============================================================
// RELACIONES DE CURSOS E INSCRIPCIONES
// ============================================================

Course.hasMany(Enrollment, {
    foreignKey: 'courseId',
    as: 'enrollments'
});

Enrollment.belongsTo(Course, {
    foreignKey: 'courseId',
    as: 'course'
});

// ============================================================
// RELACIONES DE CURSOS Y TRADUCCIONES
// ============================================================

// Un curso puede tener una traducción al inglés y otra al francés.
Course.hasMany(CourseTranslation, {
    foreignKey: 'courseId',
    as: 'translations'
});

// Cada traducción pertenece a un solo curso.
CourseTranslation.belongsTo(Course, {
    foreignKey: 'courseId',
    as: 'course'
});

module.exports = {
    sequelize,
    User,
    Category,
    Course,
    Enrollment,
    CourseTranslation
};
