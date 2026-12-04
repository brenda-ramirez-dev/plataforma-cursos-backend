'use strict';

const { sequelize } = require('../config/database');

const defineUser = require('./User');
const definePayment = require('./Payment');
const defineCertificate = require('./Certificate');

const User = defineUser(sequelize);
const Category = require('./Category');
const Course = require('./Course');
const Enrollment = require('./Enrollment');
const CourseTranslation = require('./CourseTranslation');
const Payment = definePayment(sequelize);
const Certificate = defineCertificate(sequelize);

// ============================================================
// RELACIONES DE USUARIOS E INSCRIPCIONES
// ============================================================

User.hasMany(Enrollment, { foreignKey: 'userId', as: 'enrollments' });
Enrollment.belongsTo(User, { foreignKey: 'userId', as: 'student' });

// ============================================================
// RELACIONES DE CURSOS E INSCRIPCIONES
// ============================================================

Course.hasMany(Enrollment, { foreignKey: 'courseId', as: 'enrollments' });
Enrollment.belongsTo(Course, { foreignKey: 'courseId', as: 'course' });

// ============================================================
// RELACIONES DE CURSOS Y TRADUCCIONES
// ============================================================

Course.hasMany(CourseTranslation, { foreignKey: 'courseId', as: 'translations' });
CourseTranslation.belongsTo(Course, { foreignKey: 'courseId', as: 'course' });

// ============================================================
// RELACIONES DE PAGOS
// ============================================================

User.hasMany(Payment, { foreignKey: 'userId', as: 'payments' });
Payment.belongsTo(User, { foreignKey: 'userId', as: 'student' });

Course.hasMany(Payment, { foreignKey: 'courseId', as: 'payments' });
Payment.belongsTo(Course, { foreignKey: 'courseId', as: 'course' });

Enrollment.hasMany(Payment, { foreignKey: 'enrollmentId', as: 'payments' });
Payment.belongsTo(Enrollment, { foreignKey: 'enrollmentId', as: 'enrollment' });

// ============================================================
// RELACIONES DE CERTIFICADOS
// ============================================================

User.hasMany(Certificate, { foreignKey: 'userId', as: 'certificates' });
Certificate.belongsTo(User, { foreignKey: 'userId', as: 'student' });

Course.hasMany(Certificate, { foreignKey: 'courseId', as: 'certificates' });
Certificate.belongsTo(Course, { foreignKey: 'courseId', as: 'course' });

Enrollment.hasOne(Certificate, { foreignKey: 'enrollmentId', as: 'certificate' });
Certificate.belongsTo(Enrollment, { foreignKey: 'enrollmentId', as: 'enrollment' });

module.exports = {
    sequelize,
    User,
    Category,
    Course,
    Enrollment,
    CourseTranslation,
    Payment,
    Certificate
};
