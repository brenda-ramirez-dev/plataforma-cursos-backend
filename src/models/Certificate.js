'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => sequelize.define('Certificate', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  enrollmentId: { type: DataTypes.INTEGER, allowNull: false, unique: true, field: 'enrollment_id' },
  userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
  courseId: { type: DataTypes.INTEGER, allowNull: false, field: 'course_id' },
  verificationCode: { type: DataTypes.UUID, allowNull: false, unique: true, defaultValue: DataTypes.UUIDV4, field: 'verification_code' },
  filePath: { type: DataTypes.STRING(500), allowNull: false, field: 'file_path' },
  sha256: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  blockchainTx: { type: DataTypes.STRING(100), allowNull: true, field: 'blockchain_tx' },
  blockchainNetwork: { type: DataTypes.STRING(80), allowNull: true, field: 'blockchain_network' },
}, { tableName: 'certificates', timestamps: true, underscored: true });
