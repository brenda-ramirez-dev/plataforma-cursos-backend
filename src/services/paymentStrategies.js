'use strict';

const Stripe = require('stripe');
const { minorUnits } = require('./paymentIntegrity');

class StripeStrategy {
  constructor() {
    if (!process.env.STRIPE_SECRET_KEY) throw new Error('Falta STRIPE_SECRET_KEY.');
    this.client = new Stripe(process.env.STRIPE_SECRET_KEY);
  }

  async createCheckout({ payment, course, user, successUrl, cancelUrl }) {
    const session = await this.client.checkout.sessions.create({
      mode: 'payment',
      customer_email: user.email,
      client_reference_id: String(payment.id),
      metadata: { paymentId: String(payment.id), enrollmentId: String(payment.enrollmentId) },
      payment_intent_data: { metadata: { paymentId: String(payment.id), enrollmentId: String(payment.enrollmentId) } },
      line_items: [{
        quantity: 1,
        price_data: {
          currency: payment.currency.toLowerCase(),
          unit_amount: minorUnits(payment.amount, payment.currency),
          product_data: { name: course.title },
        },
      }],
      success_url: successUrl,
      cancel_url: cancelUrl,
    });
    return { reference: session.id, approvalUrl: session.url };
  }

  async retrieveSession(sessionId) { return this.client.checkout.sessions.retrieve(sessionId); }
  async retrievePaymentIntent(paymentIntentId) { return this.client.paymentIntents.retrieve(paymentIntentId); }
  constructWebhookEvent(rawBody, signature) {
    if (!process.env.STRIPE_WEBHOOK_SECRET) throw new Error('Falta STRIPE_WEBHOOK_SECRET.');
    return this.client.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  }
}

class PayPalStrategy {
  constructor() {
    this.baseUrl = process.env.PAYPAL_BASE_URL || 'https://api-m.sandbox.paypal.com';
  }
  async accessToken() {
    const credentials = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64');
    const response = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
      method: 'POST', headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error_description || 'No se pudo autenticar con PayPal.');
    return data.access_token;
  }
  async request(path, options = {}) {
    const token = await this.accessToken();
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Error en PayPal.');
    return data;
  }
  async createCheckout({ payment, course }) {
    const order = await this.request('/v2/checkout/orders', {
      method: 'POST',
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: String(payment.id),
          custom_id: String(payment.enrollmentId),
          description: course.title,
          amount: { currency_code: payment.currency, value: Number(payment.amount).toFixed(2) },
        }],
        application_context: {
          return_url: process.env.PAYPAL_RETURN_URL || `${process.env.APP_BASE_URL}/payment-return`,
          cancel_url: process.env.PAYPAL_CANCEL_URL || `${process.env.APP_BASE_URL}/payment-cancel`,
          user_action: 'PAY_NOW',
        },
      }),
    });
    const link = order.links?.find((item) => item.rel === 'approve');
    if (!link) throw new Error('PayPal no devolvió el enlace de aprobación.');
    return { reference: order.id, approvalUrl: link.href };
  }
  async captureOrder(orderId) {
    const current = await this.request(`/v2/checkout/orders/${encodeURIComponent(orderId)}`, { method: 'GET' });
    if (current.status === 'COMPLETED') return current;
    if (current.status !== 'APPROVED') throw new Error('La orden PayPal todavía no está aprobada.');
    return this.request(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
      method: 'POST',
      body: '{}'
    });
  }
  async verifyWebhook(headers, event) {
    if (!process.env.PAYPAL_WEBHOOK_ID) throw new Error('Falta PAYPAL_WEBHOOK_ID.');
    const result = await this.request('/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      body: JSON.stringify({
        auth_algo: headers['paypal-auth-algo'],
        cert_url: headers['paypal-cert-url'],
        transmission_id: headers['paypal-transmission-id'],
        transmission_sig: headers['paypal-transmission-sig'],
        transmission_time: headers['paypal-transmission-time'],
        webhook_id: process.env.PAYPAL_WEBHOOK_ID,
        webhook_event: event
      })
    });
    return result.verification_status === 'SUCCESS';
  }
}

function getPaymentStrategy(provider) {
  if (provider === 'stripe') return new StripeStrategy();
  if (provider === 'paypal') return new PayPalStrategy();
  const error = new Error('Proveedor de pago no soportado. Usa stripe o paypal.');
  error.status = 400;
  throw error;
}

module.exports = { getPaymentStrategy, StripeStrategy, PayPalStrategy };
