import { factories } from '@strapi/strapi';
import crypto from 'crypto';
import { checkRateLimit, normalizePhoneToE164, isValidEmail } from '../../../utils/validator';
import { verifyTurnstileToken } from '../../../utils/turnstile';
import { sendEmail, getOtpEmailTemplate, getMagicLinkEmailTemplate } from '../../../utils/email';
import { crmQueueService } from '../../../services/crm-queue';

export default factories.createCoreController('api::lead.lead', ({ strapi }) => ({
  /**
   * Submit new lead (LEAD.01)
   */
  async submitLead(ctx) {
    const clientIp = ctx.request.ip || '127.0.0.1';
    const userAgent = ctx.request.header['user-agent'] || '';

    // 1. Rate limiting (10 requests per minute per IP)
    const rateCheck = await checkRateLimit(`lead-submit-${clientIp}`, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.tooManyRequests('Too many lead submissions from your IP. Please try again later.');
    }

    const {
      full_name,
      email,
      phone,
      company,
      job_title,
      message,
      form_type = 'contact',
      market = 'vn',
      turnstileToken,
      utm = {},
      consent = {},
    } = ctx.request.body || {};

    // 2. Cloudflare Turnstile Verification
    const turnstileCheck = await verifyTurnstileToken(turnstileToken, clientIp);
    if (!turnstileCheck.success) {
      return ctx.badRequest(`Turnstile validation failed: ${turnstileCheck.error}`);
    }

    // 3. Validation
    if (!full_name || full_name.trim().length < 2 || full_name.trim().length > 100) {
      return ctx.badRequest('Full name must be between 2 and 100 characters');
    }

    if (!isValidEmail(email)) {
      return ctx.badRequest('A valid email address is required');
    }

    const phoneCheck = normalizePhoneToE164(phone);
    if (!phoneCheck.isValid) {
      return ctx.badRequest('A valid phone number (E.164 format) is required');
    }

    // 4. Extract UTM and Consent
    const sanitizedUtm = {
      utm_source: utm.utm_source || ctx.query.utm_source || '',
      utm_medium: utm.utm_medium || ctx.query.utm_medium || '',
      utm_campaign: utm.utm_campaign || ctx.query.utm_campaign || '',
      utm_term: utm.utm_term || ctx.query.utm_term || '',
      utm_content: utm.utm_content || ctx.query.utm_content || '',
      referrer: utm.referrer || ctx.request.header['referer'] || '',
    };

    const consentLog = {
      marketing_consent: Boolean(consent.marketing_consent),
      privacy_consent: Boolean(consent.privacy_consent),
      consent_timestamp: new Date().toISOString(),
      ip_address: clientIp,
      user_agent: userAgent,
    };

    // 5. Save to database
    const lead = await strapi.db.query('api::lead.lead').create({
      data: {
        full_name: full_name.trim(),
        email: email.trim().toLowerCase(),
        phone: phoneCheck.e164,
        company: company ? company.trim() : null,
        job_title: job_title ? job_title.trim() : null,
        message: message ? message.trim() : null,
        form_type,
        market,
        source: sanitizedUtm.referrer || 'website',
        utm: sanitizedUtm,
        consent: consentLog,
        status: 'new',
        is_verified: false,
      },
    });

    // 6. Forward to Legacy Webhook (Song song luồng cũ ngay khi submit)
    const legacyWebhookUrl = process.env.LEGACY_LEAD_WEBHOOK_URL;
    if (legacyWebhookUrl) {
      fetch(legacyWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          fullName: lead.full_name,
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          message: lead.message,
          utm: sanitizedUtm,
          createdAt: lead.createdAt,
        }),
      }).catch((err) => {
        console.error('[LEGACY WEBHOOK ERROR]:', err.message);
      });
    }

    // 7. Push to CRM Queue (Redis-backed with retry, deduplication, and sales notification)
    crmQueueService
      .enqueue(strapi, {
        entityUid: 'api::lead.lead',
        recordId: lead.id,
        payload: {
          leadId: lead.id,
          full_name: lead.full_name,
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          market: lead.market,
          utm: sanitizedUtm,
        },
      })
      .catch((err) => {
        console.error('[CRM ENQUEUE ERROR]:', err.message);
      });

    return ctx.send({
      success: true,
      message: 'Lead submitted successfully',
      data: {
        id: lead.id,
        full_name: lead.full_name,
        email: lead.email,
        phone: lead.phone,
        status: lead.status,
        is_verified: lead.is_verified,
      },
    });
  },

  /**
   * Send OTP or Magic link (LEAD.01)
   */
  async sendOtp(ctx) {
    const { email, phone, leadId, type = 'otp', lang = 'vi' } = ctx.request.body || {};
    const identifier = (email || phone || '').trim().toLowerCase();

    if (!identifier) {
      return ctx.badRequest('An email or phone number is required');
    }

    // Rate limit: max 5 requests per 10 minutes
    const rateCheck = await checkRateLimit(`otp-${identifier}`, 5, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return ctx.tooManyRequests('Too many OTP requests. Please wait before trying again.');
    }

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes TTL
    let code: string | null = null;
    let token: string | null = null;

    if (type === 'otp') {
      code = Math.floor(100000 + Math.random() * 900000).toString();
    } else {
      token = crypto.randomBytes(32).toString('hex');
    }

    // Save token
    await strapi.db.query('api::otp-token.otp-token').create({
      data: {
        identifier,
        code,
        token,
        type,
        purpose: 'lead_verification',
        expires_at: expiresAt,
        metadata: { leadId },
      },
    });

    // Send via email if email identifier
    if (isValidEmail(identifier)) {
      if (type === 'otp' && code) {
        const { subject, html } = getOtpEmailTemplate(code, lang);
        await sendEmail({ to: identifier, subject, html });
      } else if (type === 'magic_link' && token) {
        const baseUrl = process.env.PUBLIC_URL || 'http://localhost:1337';
        const magicLink = `${baseUrl}/api/leads/verify-magic-link?token=${token}`;
        const { subject, html } = getMagicLinkEmailTemplate(magicLink, lang);
        await sendEmail({ to: identifier, subject, html });
      }
    }

    return ctx.send({
      success: true,
      message: `${type === 'otp' ? 'OTP' : 'Magic link'} sent successfully`,
      expires_in_seconds: 600,
    });
  },

  /**
   * Verify OTP (LEAD.01)
   */
  async verifyOtp(ctx) {
    const { identifier, code, leadId } = ctx.request.body || {};
    const cleanId = (identifier || '').trim().toLowerCase();

    if (!cleanId || !code) {
      return ctx.badRequest('Identifier and code are required');
    }

    const otpRecord = await strapi.db.query('api::otp-token.otp-token').findOne({
      where: {
        identifier: cleanId,
        type: 'otp',
        purpose: 'lead_verification',
        is_used: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      return ctx.badRequest('No pending verification code found');
    }

    if (new Date(otpRecord.expires_at).getTime() < Date.now()) {
      return ctx.badRequest('Verification code has expired. Please request a new one.');
    }

    if (otpRecord.attempts >= otpRecord.max_attempts) {
      return ctx.tooManyRequests('Maximum attempts exceeded. Please request a new code.');
    }

    if (otpRecord.code !== code.trim()) {
      await strapi.db.query('api::otp-token.otp-token').update({
        where: { id: otpRecord.id },
        data: { attempts: otpRecord.attempts + 1 },
      });
      return ctx.badRequest('Invalid verification code');
    }

    // Mark token as used
    await strapi.db.query('api::otp-token.otp-token').update({
      where: { id: otpRecord.id },
      data: { is_used: true, used_at: new Date() },
    });

    // Update lead if leadId or matching email/phone
    const targetLeadId = leadId || otpRecord.metadata?.leadId;
    let verifiedLead = null;

    if (targetLeadId) {
      verifiedLead = await strapi.db.query('api::lead.lead').update({
        where: { id: targetLeadId },
        data: {
          is_verified: true,
          status: 'verified',
          verified_at: new Date(),
        },
      });
    } else {
      const match = await strapi.db.query('api::lead.lead').findOne({
        where: { email: cleanId },
        orderBy: { createdAt: 'desc' },
      });
      if (match) {
        verifiedLead = await strapi.db.query('api::lead.lead').update({
          where: { id: match.id },
          data: {
            is_verified: true,
            status: 'verified',
            verified_at: new Date(),
          },
        });
      }
    }

    // Generate signed lead session token (HMAC-SHA256)
    const secret = process.env.JWT_SECRET || 'secret-key';
    const payload = JSON.stringify({
      leadId: verifiedLead ? verifiedLead.id : null,
      identifier: cleanId,
      verifiedAt: Date.now(),
    });
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const sessionToken = Buffer.from(payload).toString('base64url') + '.' + signature;

    return ctx.send({
      success: true,
      message: 'Verified successfully',
      sessionToken,
      lead: verifiedLead,
    });
  },

  /**
   * Verify Magic Link (LEAD.01)
   */
  async verifyMagicLink(ctx) {
    const { token } = ctx.query;

    if (!token) {
      return ctx.badRequest('Magic link token is required');
    }

    const record = await strapi.db.query('api::otp-token.otp-token').findOne({
      where: {
        token: String(token),
        type: 'magic_link',
        is_used: false,
      },
    });

    if (!record || new Date(record.expires_at).getTime() < Date.now()) {
      return ctx.badRequest('Magic link has expired or has already been used');
    }

    await strapi.db.query('api::otp-token.otp-token').update({
      where: { id: record.id },
      data: { is_used: true, used_at: new Date() },
    });

    if (record.metadata?.leadId) {
      await strapi.db.query('api::lead.lead').update({
        where: { id: record.metadata.leadId },
        data: {
          is_verified: true,
          status: 'verified',
          verified_at: new Date(),
        },
      });
    }

    return ctx.send({
      success: true,
      message: 'Magic link verification successful',
      identifier: record.identifier,
    });
  },
}));
