'use strict';

const { Payment, Enrollment, Course, User, sequelize } = require('../models');
const { getPaymentStrategy } = require('../services/paymentStrategies');
const { matchesPayment, minorUnits, canTransition } = require('../services/paymentIntegrity');

function sendError(res, status, code, message) {
  return res.status(status).json({ success: false, error: { code, message } });
}

async function transitionPayment(paymentId, nextStatus, providerReference) {
  return sequelize.transaction(async (transaction) => {
    const payment = await Payment.findByPk(paymentId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!payment) return { changed: false, reason: 'PAYMENT_NOT_FOUND' };
    if (payment.status === nextStatus) return { changed: false, reason: 'ALREADY_PROCESSED' };
    if (!canTransition(payment.status, nextStatus)) {
      return { changed: false, reason: 'INVALID_TRANSITION' };
    }

    const enrollment = await Enrollment.findByPk(payment.enrollmentId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!enrollment || Number(enrollment.userId) !== Number(payment.userId)
      || Number(enrollment.courseId) !== Number(payment.courseId)) {
      throw new Error('La inscripción no coincide con el usuario o curso del pago.');
    }

    payment.status = nextStatus;
    if (providerReference) payment.providerReference = providerReference;
    if (nextStatus === 'paid') payment.paidAt = new Date();
    await payment.save({ transaction });

    if (nextStatus === 'paid' && ['pending_payment', 'cancelled'].includes(enrollment.status)) {
      await enrollment.update({
        status: 'active',
        progress: 0,
        completedAt: null
      }, { transaction });
    }
    if (nextStatus === 'refunded') {
      await enrollment.update({
        status: 'cancelled',
        progress: 0,
        completedAt: null
      }, { transaction });
    }
    return { changed: true, payment };
  });
}

exports.createCheckout = async (req, res, next) => {
  let payment;
  try {
    const { courseId, provider } = req.body || {};
    if (!Number.isSafeInteger(Number(courseId)) || Number(courseId) <= 0) {
      return sendError(res, 400, 'INVALID_COURSE', 'Indica un curso válido.');
    }
    if (!['stripe', 'paypal'].includes(provider)) {
      return sendError(res, 400, 'INVALID_PROVIDER', 'El proveedor debe ser stripe o paypal.');
    }

    const course = await Course.findByPk(Number(courseId));
    if (!course) return sendError(res, 404, 'COURSE_NOT_FOUND', 'Curso no encontrado.');
    const amount = Number(course.price);
    if (!Number.isFinite(amount) || amount <= 0) {
      return sendError(res, 400, 'FREE_COURSE', 'Este curso no requiere pago.');
    }
    const currency = String(process.env.PAYMENT_CURRENCY || 'USD').toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      return sendError(res, 500, 'INVALID_PAYMENT_CURRENCY', 'PAYMENT_CURRENCY debe ser un código de tres letras.');
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return sendError(res, 404, 'USER_NOT_FOUND', 'Usuario no encontrado.');

    let enrollment = await Enrollment.findOne({
      where: { userId: req.user.id, courseId: course.id }
    });
    if (enrollment && ['active', 'completed'].includes(enrollment.status)) {
      return sendError(res, 409, 'ALREADY_ENROLLED', 'Ya tienes acceso a este curso.');
    }
    if (enrollment && enrollment.status === 'cancelled') {
      await enrollment.update({ status: 'pending_payment', progress: 0, completedAt: null });
    }
    if (!enrollment) {
      enrollment = await Enrollment.create({
        userId: req.user.id,
        courseId: course.id,
        status: 'pending_payment',
        progress: 0
      });
    }

    const existingPayment = await Payment.findOne({
      where: { enrollmentId: enrollment.id, status: ['pending', 'paid'] }
    });
    if (existingPayment) {
      return sendError(
        res,
        409,
        'PAYMENT_ALREADY_EXISTS',
        existingPayment.status === 'paid'
          ? 'Este curso ya cuenta con un pago confirmado.'
          : 'Ya existe un pago pendiente para esta inscripción.'
      );
    }

    payment = await Payment.create({
      enrollmentId: enrollment.id,
      userId: req.user.id,
      courseId: course.id,
      provider,
      amount: amount.toFixed(2),
      currency,
      status: 'pending'
    });

    const strategy = getPaymentStrategy(provider);
    const result = await strategy.createCheckout({
      payment,
      course,
      user,
      successUrl: process.env.STRIPE_SUCCESS_URL
        || `${process.env.APP_BASE_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: process.env.STRIPE_CANCEL_URL
        || `${process.env.APP_BASE_URL}/payment-cancel`
    });
    await payment.update({ providerReference: result.reference });

    return res.status(201).json({
      success: true,
      data: {
        paymentId: payment.id,
        enrollmentId: enrollment.id,
        provider,
        approvalUrl: result.approvalUrl,
        status: 'pending'
      }
    });
  } catch (error) {
    if (payment && payment.status === 'pending' && !payment.providerReference) {
      await payment.update({ status: 'failed' }).catch(() => {});
    }
    if (error.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'PAYMENT_ALREADY_EXISTS',
        'Ya existe un pago pendiente o confirmado para esta inscripción.');
    }
    return next(error);
  }
};

exports.capturePayPal = async (req, res, next) => {
  try {
    const orderId = String(req.body?.orderId || '').trim();
    if (!orderId) return sendError(res, 400, 'ORDER_REQUIRED', 'Falta orderId.');

    const payment = await Payment.findOne({
      where: { provider: 'paypal', providerReference: orderId, userId: req.user.id }
    });
    if (!payment) return sendError(res, 404, 'PAYMENT_NOT_FOUND', 'No se encontró el pago.');
    if (payment.status === 'paid') {
      return res.status(200).json({ success: true, message: 'El pago ya estaba confirmado.' });
    }
    if (payment.status !== 'pending') {
      return sendError(res, 409, 'PAYMENT_NOT_PENDING', 'El pago ya no está pendiente.');
    }

    const capture = await getPaymentStrategy('paypal').captureOrder(orderId);
    const captureItem = capture.purchase_units?.flatMap(
      (unit) => unit.payments?.captures || []
    ).find((item) => item.status === 'COMPLETED');

    const valid = capture.status === 'COMPLETED'
      && Boolean(captureItem)
      && String(capture.purchase_units?.[0]?.reference_id || '') === String(payment.id)
      && matchesPayment({
        payment,
        amountMinor: minorUnits(captureItem.amount?.value, captureItem.amount?.currency_code),
        currency: captureItem.amount?.currency_code,
        enrollmentId: capture.purchase_units?.[0]?.custom_id
      });

    if (!valid) {
      return sendError(res, 409, 'PAYMENT_NOT_COMPLETED',
        'PayPal no confirmó un importe, moneda e inscripción coincidentes.');
    }

    const result = await transitionPayment(payment.id, 'paid', orderId);
    if (!result.changed && result.reason !== 'ALREADY_PROCESSED') {
      return sendError(res, 409, 'PAYMENT_STATE_CONFLICT', 'No se pudo actualizar el estado del pago.');
    }
    return res.status(200).json({
      success: true,
      message: 'Pago confirmado. La inscripción está activa.'
    });
  } catch (error) {
    return next(error);
  }
};

exports.stripeWebhook = async (req, res) => {
  try {
    const stripe = getPaymentStrategy('stripe');
    const event = stripe.constructWebhookEvent(
      req.body,
      req.headers['stripe-signature']
    );

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const paymentId = Number(session.metadata?.paymentId);
      const payment = Number.isSafeInteger(paymentId)
        ? await Payment.findByPk(paymentId)
        : null;

      const valid = payment
        && session.payment_status === 'paid'
        && String(session.client_reference_id) === String(payment.id)
        && session.id === payment.providerReference
        && matchesPayment({
          payment,
          amountMinor: session.amount_total,
          currency: session.currency,
          enrollmentId: session.metadata?.enrollmentId
        });

      if (valid) await transitionPayment(payment.id, 'paid', session.id);
    }

    if (['checkout.session.expired', 'checkout.session.async_payment_failed'].includes(event.type)) {
      const session = event.data.object;
      const paymentId = Number(session.metadata?.paymentId);
      const payment = Number.isSafeInteger(paymentId)
        ? await Payment.findByPk(paymentId)
        : null;
      if (payment && payment.providerReference === session.id && payment.status === 'pending') {
        await transitionPayment(payment.id, 'failed', session.id);
      }
    }

    if (event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object;
      const paymentId = Number(intent.metadata?.paymentId);
      const payment = Number.isSafeInteger(paymentId)
        ? await Payment.findByPk(paymentId)
        : null;
      if (payment && payment.status === 'pending') {
        await transitionPayment(payment.id, 'failed', payment.providerReference);
      }
    }

    if (event.type === 'charge.refunded') {
      const charge = event.data.object;
      if (charge.payment_intent) {
        const intent = await stripe.retrievePaymentIntent(charge.payment_intent);
        const paymentId = Number(intent.metadata?.paymentId);
        const payment = Number.isSafeInteger(paymentId)
          ? await Payment.findByPk(paymentId)
          : null;
        if (payment && payment.status === 'paid') {
          await transitionPayment(payment.id, 'refunded', payment.providerReference);
        }
      }
    }

    return res.json({ received: true });
  } catch (error) {
    console.error('Webhook Stripe rechazado:', error.message);
    return res.status(400).send('Webhook inválido.');
  }
};

exports.paypalWebhook = async (req, res) => {
  try {
    const strategy = getPaymentStrategy('paypal');
    const verified = await strategy.verifyWebhook(req.headers, req.body);
    if (!verified) return res.status(400).send('Webhook PayPal inválido.');

    const event = req.body || {};
    const orderId = event.resource?.supplementary_data?.related_ids?.order_id;
    if (event.event_type === 'PAYMENT.CAPTURE.REFUNDED' && orderId) {
      const payment = await Payment.findOne({
        where: { provider: 'paypal', providerReference: String(orderId) }
      });
      if (payment && payment.status === 'paid') {
        await transitionPayment(payment.id, 'refunded', payment.providerReference);
      }
    }
    if (event.event_type === 'PAYMENT.CAPTURE.DENIED' && orderId) {
      const payment = await Payment.findOne({
        where: { provider: 'paypal', providerReference: String(orderId) }
      });
      if (payment && payment.status === 'pending') {
        await transitionPayment(payment.id, 'failed', payment.providerReference);
      }
    }
    return res.json({ received: true });
  } catch (error) {
    console.error('Webhook PayPal rechazado:', error.message);
    return res.status(400).send('Webhook PayPal inválido.');
  }
};

exports.myPayments = async (req, res, next) => {
  try {
    const payments = await Payment.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']]
    });
    return res.json({ success: true, data: payments });
  } catch (error) {
    return next(error);
  }
};
