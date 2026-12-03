'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => sequelize.define('Payment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  enrollmentId: { type: DataTypes.INTEGER, allowNull: false, field: 'enrollment_id' },
  userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
  courseId: { type: DataTypes.INTEGER, allowNull: false, field: 'course_id' },
  provider: { type: DataTypes.STRING(20), allowNull: false, validate: { isIn: [['stripe', 'paypal']] } },
  providerReference: { type: DataTypes.STRING(255), allowNull: true, field: 'provider_reference' },
  amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'USD' },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending', validate: { isIn: [['pending', 'paid', 'failed', 'refunded']] } },
  paidAt: { type: DataTypes.DATE, allowNull: true, field: 'paid_at' },
}, { tableName: 'payments', timestamps: true, underscored: true });
