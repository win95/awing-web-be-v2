import { factories } from '@strapi/strapi';
import { normalizePhoneToE164, isValidEmail, checkRateLimit } from '../../../utils/validator';
import { generateICS } from '../../../utils/ics';
import { sendEmail } from '../../../utils/email';
import { crmQueueService } from '../../../services/crm-queue';

export default factories.createCoreController('api::event-registration.event-registration', ({ strapi }) => ({
  async register(ctx) {
    const clientIp = ctx.request.ip || '127.0.0.1';

    // Rate limit check: max 10 per minute
    const rateCheck = await checkRateLimit(`event-reg-${clientIp}`, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.tooManyRequests('Too many registration requests. Please wait.');
    }

    const {
      eventId,
      full_name,
      email,
      phone,
      company,
      job_title,
      utm = {},
    } = ctx.request.body || {};

    if (!full_name || full_name.trim().length < 2) {
      return ctx.badRequest('Full name is required');
    }

    if (!isValidEmail(email)) {
      return ctx.badRequest('Valid email is required');
    }

    const phoneCheck = normalizePhoneToE164(phone);

    // Verify event exists
    let event = null;
    if (eventId) {
      event = await strapi.db.query('api::event.event').findOne({
        where: { id: eventId },
      });
    }

    const registration = await strapi.db.query('api::event-registration.event-registration').create({
      data: {
        event: event ? event.id : null,
        full_name: full_name.trim(),
        email: email.trim().toLowerCase(),
        phone: phoneCheck.isValid ? phoneCheck.e164 : phone,
        company: company ? company.trim() : null,
        job_title: job_title ? job_title.trim() : null,
        status: 'confirmed',
        utm,
      },
    });

    // Generate .ics if event has start date
    if (event && event.start) {
      const icsData = generateICS({
        title: event.title,
        description: event.location || 'Online Event',
        location: event.location,
        start: new Date(event.start),
        end: event.end ? new Date(event.end) : undefined,
      });

      await sendEmail({
        to: email.trim().toLowerCase(),
        subject: `Event Confirmation: ${event.title}`,
        html: `
          <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
            <h2>Registration Confirmed!</h2>
            <p>Hi ${full_name},</p>
            <p>You are successfully registered for <strong>${event.title}</strong>.</p>
            <p><strong>Date & Time:</strong> ${new Date(event.start).toLocaleString()}</p>
            <p><strong>Location:</strong> ${event.location || 'Online'}</p>
            <p>We have attached a calendar invite (.ics) to this email so you can add it to your calendar.</p>
          </div>
        `,
        attachments: [
          {
            filename: 'event.ics',
            content: icsData,
            contentType: 'text/calendar; charset=utf-8',
          },
        ],
      });

      await strapi.db.query('api::event-registration.event-registration').update({
        where: { id: registration.id },
        data: { ics_sent: true },
      });
    }

    // Push event registration to CRM Queue
    crmQueueService
      .enqueue(strapi, {
        entityUid: 'api::event-registration.event-registration',
        recordId: registration.id,
        payload: {
          registrationId: registration.id,
          eventId: event?.id,
          eventTitle: event?.title,
          full_name: registration.full_name,
          email: registration.email,
          phone: registration.phone,
          company: registration.company,
        },
      })
      .catch((err) => {
        console.error('[CRM EVENT ENQUEUE ERROR]:', err.message);
      });

    return ctx.send({
      success: true,
      message: 'Registration successful',
      data: {
        id: registration.id,
        full_name: registration.full_name,
        email: registration.email,
        status: registration.status,
      },
    });
  },
}));
