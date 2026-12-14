const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isEmailConfigured,
  sendEmail,
  getOtpEmailTemplate,
  getMagicLinkEmailTemplate,
  getNewsletterConfirmEmailTemplate,
} = require('../../dist/src/utils/email');

describe('Email Utility & Optional Provider', () => {
  it('reports unconfigured when no email env vars are set', () => {
    const prev = {
      EMAIL_ENABLED: process.env.EMAIL_ENABLED,
      SMTP_HOST: process.env.SMTP_HOST,
      SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
      AWS_SES_REGION: process.env.AWS_SES_REGION,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
    };

    delete process.env.EMAIL_ENABLED;
    delete process.env.SMTP_HOST;
    delete process.env.SENDGRID_API_KEY;
    delete process.env.AWS_SES_REGION;
    delete process.env.RESEND_API_KEY;

    assert.equal(isEmailConfigured(), false);

    process.env.EMAIL_ENABLED = 'true';
    assert.equal(isEmailConfigured(), true);

    Object.assign(process.env, prev);
  });

  it('skips sending gracefully when email provider is optional/not configured', async () => {
    delete process.env.EMAIL_ENABLED;
    delete process.env.SMTP_HOST;
    const ok = await sendEmail({
      to: 'test@aw-v2.com',
      subject: 'Test',
      html: '<p>Hello</p>',
    });
    assert.equal(ok, true);
  });

  it('generates vi and en OTP, Magic Link and Newsletter templates', () => {
    const otpVi = getOtpEmailTemplate('123456', 'vi');
    const otpEn = getOtpEmailTemplate('123456', 'en');
    assert.ok(otpVi.subject.includes('123456'));
    assert.ok(otpEn.html.includes('123456'));

    const magicVi = getMagicLinkEmailTemplate('https://aw-v2.com/verify?t=abc', 'vi');
    const magicEn = getMagicLinkEmailTemplate('https://aw-v2.com/verify?t=abc', 'en');
    assert.ok(magicVi.html.includes('https://aw-v2.com/verify?t=abc'));
    assert.ok(magicEn.html.includes('https://aw-v2.com/verify?t=abc'));

    const newsVi = getNewsletterConfirmEmailTemplate('https://aw-v2.com/confirm?t=xyz', 'vi');
    assert.ok(newsVi.html.includes('https://aw-v2.com/confirm?t=xyz'));
  });
});
