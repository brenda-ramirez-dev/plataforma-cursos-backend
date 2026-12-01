'use strict';

const { sequelize } = require('../config/database');

const defineUser = require('./User');

const User = defineUser(sequelize);
const Category = require('./Category');
const Course = require('./Course');
const Enrollment = require('./Enrollment');

// Un usuario puede tener muchas inscripciones.
User.hasMany(Enrollment, {
    foreignKey: 'userId',
    as: 'enrollments'
});

// Cada inscripción pertenece a un usuario.
Enrollment.belongsTo(User, {
    foreignKey: 'userId',
    as: 'student'
});

// Un curso puede tener muchas inscripciones.
Course.hasMany(Enrollment, {
    foreignKey: 'courseId',
    as: 'enrollments'
});

// Cada inscripción pertenece a un curso.
Enrollment.belongsTo(Course, {
    foreignKey: 'courseId',
    as: 'course'
});

module.exports = {
    sequelize,
    User,
    Category,
    Course,
    Enrollment
};
