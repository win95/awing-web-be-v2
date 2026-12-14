import { factories } from '@strapi/strapi';
import crypto from 'crypto';
import { isValidEmail, checkRateLimit } from '../../../utils/validator';
import { sendEmail, getNewsletterConfirmEmailTemplate } from '../../../utils/email';

export default factories.createCoreController('api::newsletter-subscription.newsletter-subscription', ({ strapi }) => ({
  /**
   * Subscribe to newsletter (Double opt-in initiated)
   */
  async subscribe(ctx) {
    const clientIp = ctx.request.ip || '127.0.0.1';

    const rateCheck = await checkRateLimit(`newsletter-${clientIp}`, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.tooManyRequests('Too many subscription attempts. Please wait.');
    }

    const { email, market = 'vn', source = 'website_footer', lang = 'vi' } = ctx.request.body || {};

    if (!isValidEmail(email)) {
      return ctx.badRequest('A valid email address is required');
    }

    const cleanEmail = email.trim().toLowerCase();
    const token = crypto.randomBytes(32).toString('hex');

    const existing = await strapi.db.query('api::newsletter-subscription.newsletter-subscription').findOne({
      where: { email: cleanEmail },
    });

    if (existing) {
      if (existing.status === 'subscribed') {
        return ctx.send({
          success: true,
          message: 'You are already subscribed to our newsletter.',
          status: 'subscribed',
        });
      }

      // Re-issue token for pending
      await strapi.db.query('api::newsletter-subscription.newsletter-subscription').update({
        where: { id: existing.id },
        data: { double_opt_in_token: token },
      });
    } else {
      await strapi.db.query('api::newsletter-subscription.newsletter-subscription').create({
        data: {
          email: cleanEmail,
          status: 'pending',
          market,
          source,
          double_opt_in_token: token,
        },
      });
    }

    // Send confirmation email
    const baseUrl = process.env.PUBLIC_URL || 'http://localhost:1337';
    const confirmUrl = `${baseUrl}/api/newsletter/confirm?token=${token}`;
    const { subject, html } = getNewsletterConfirmEmailTemplate(confirmUrl, lang);
    await sendEmail({ to: cleanEmail, subject, html });

    return ctx.send({
      success: true,
      message: 'Subscription initiated. Please check your email to confirm.',
      status: 'pending',
    });
  },

  /**
   * Confirm double opt-in
   */
  async confirm(ctx) {
    const { token } = ctx.query;

    if (!token) {
      return ctx.badRequest('Confirmation token is required');
    }

    const record = await strapi.db.query('api::newsletter-subscription.newsletter-subscription').findOne({
      where: { double_opt_in_token: String(token) },
    });

    if (!record) {
      return ctx.badRequest('Invalid or expired confirmation link');
    }

    await strapi.db.query('api::newsletter-subscription.newsletter-subscription').update({
      where: { id: record.id },
      data: {
        status: 'subscribed',
        confirmed_at: new Date(),
        double_opt_in_token: null,
      },
    });

    return ctx.send({
      success: true,
      message: 'Subscription confirmed successfully! Thank you for joining.',
      email: record.email,
    });
  },
}));
