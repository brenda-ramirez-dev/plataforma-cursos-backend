'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('../swagger-output.json');

const userRoutes = require('./routes/userRoutes');
const categoryRoutes = require('./routes/category.routes');
const courseRoutes = require('./routes/course.routes');
const courseTranslationRoutes = require('./routes/courseTranslation.routes');
const enrollmentRoutes = require('./routes/enrollment.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const paymentRoutes = require('./routes/payment.routes');
const certificateRoutes = require('./routes/certificate.routes');
const paymentController = require('./controllers/payment.controller');

const app = express();

app.disable('x-powered-by');

app.use(helmet());
app.use(cors());

// Webhooks antes de express.json() global:
// Stripe requiere cuerpo crudo (raw) para validar su firma criptográfica.
app.post(
  '/api/v1/payments/webhook/stripe',
  express.raw({ type: 'application/json' }),
  (req, res) => {
    /* #swagger.tags = ['Pagos'] */
    /* #swagger.description = 'Webhook firmado de Stripe (cuerpo raw)' */
    return paymentController.stripeWebhook(req, res);
  }
);

app.post(
  '/api/v1/payments/webhook/paypal',
  express.json({ limit: '256kb' }),
  (req, res) => {
    /* #swagger.tags = ['Pagos'] */
    /* #swagger.description = 'Webhook verificado de PayPal Sandbox' */
    return paymentController.paypalWebhook(req, res);
  }
);

app.use(express.json({ limit: '10kb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Demasiadas solicitudes. Intenta más tarde.',
    },
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'LOGIN_RATE_LIMITED',
      message: 'Demasiados intentos. Intenta más tarde.',
    },
  },
});

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: { status: 'ok' },
  });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use('/api/v1/auth/login', loginLimiter);
app.use('/api/v1', apiLimiter);

app.use('/api/v1', userRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/courses', courseRoutes);
app.use('/api/v1/courses', courseTranslationRoutes);
app.use(
  '/api/v1/enrollments',
  enrollmentRoutes
  /*
  #swagger.tags = ['Inscripciones']
  #swagger.security = [{ "bearerAuth": [] }]
  */
);
app.use(
  '/api/v1/analytics',
  analyticsRoutes
  /*
  #swagger.tags = ['Analíticas']
  #swagger.security = [{ "bearerAuth": [] }]
  */
);
app.use(
  '/api/v1/payments',
  paymentRoutes
  /*
  #swagger.tags = ['Pagos']
  #swagger.security = [{ "bearerAuth": [] }]
  */
);
app.use(
  '/api/v1/certificates',
  certificateRoutes
  /*
  #swagger.tags = ['Certificados']
  */
);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'La ruta solicitada no existe.',
    },
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  const status =
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 500
      ? error.status
      : 500;

  if (status >= 500) {
    console.error('Error interno de API:', error.message);
  }

  return res.status(status).json({
    success: false,
    error: {
      code: status >= 500 ? 'SERVER_ERROR' : (error.code || 'INVALID_REQUEST'),
      message:
        status >= 500
          ? 'Ocurrió un error interno del servidor.'
          : (error.code ? error.message : 'La solicitud no es válida.'),
    },
  });
});

module.exports = app;
