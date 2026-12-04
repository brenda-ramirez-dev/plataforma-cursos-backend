'use strict';

const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const CourseTranslation = sequelize.define(
    'CourseTranslation',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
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

        languageCode: {
            type: DataTypes.STRING(5),
            allowNull: false,
            field: 'language_code',
            validate: {
                isIn: [['en', 'fr']]
            }
        },

        title: {
            type: DataTypes.STRING(200),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        content: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    },
    {
        tableName: 'course_translations',
        timestamps: true,
        underscored: true
    }
);

module.exports = CourseTranslation;
