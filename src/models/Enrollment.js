'use strict';

const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Enrollment = sequelize.define(
    'Enrollment',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        userId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'user_id',
            references: {
                model: 'users',
                key: 'id'
            }
        },

        courseId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'course_id',
            references: {
                model: 'courses',
                key: 'id'
            }
        },

        status: {
            type: DataTypes.STRING(30),
            allowNull: false,
            defaultValue: 'active',
            validate: {
                isIn: [[
                    'pending_payment',
                    'active',
                    'completed',
                    'cancelled'
                ]]
            }
        },

        progress: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 0,
            validate: {
                min: 0,
                max: 100
            }
        },

        enrolledAt: {
            type: DataTypes.DATE,
            allowNull: false,
            field: 'enrolled_at',
            defaultValue: DataTypes.NOW
        },

        completedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'completed_at'
        }
    },
    {
        tableName: 'enrollments',
        timestamps: true,
        underscored: true
    }
);

module.exports = Enrollment;
