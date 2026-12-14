/**
 * Transactional Email Dispatcher with multilingual templates (vi / en)
 */

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: string;
    contentType?: string;
  }>;
}

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env.EMAIL_ENABLED === 'true' ||
      process.env.SMTP_HOST ||
      process.env.SENDGRID_API_KEY ||
      process.env.AWS_SES_REGION ||
      process.env.RESEND_API_KEY
  );
}

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  const isDev = process.env.NODE_ENV !== 'production';

  // Optional email dispatch: skip sending if no provider is configured
  if (!isEmailConfigured()) {
    console.log(`[EMAIL SKIPPED - NOT CONFIGURED] To: ${options.to} | Subject: "${options.subject}"`);
    return true;
  }

  try {
    // If strapi email plugin is initialized and available
    if (typeof strapi !== 'undefined' && strapi.plugin && strapi.plugin('email')) {
      await strapi.plugin('email').service('email').send({
        to: options.to,
        from: process.env.EMAIL_DEFAULT_FROM || 'no-reply@aw-v2.com',
        replyTo: process.env.EMAIL_DEFAULT_REPLY_TO || 'support@aw-v2.com',
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: options.attachments,
      });
      return true;
    }

    if (isDev) {
      console.log(`[EMAIL DISPATCH] To: ${options.to} | Subject: "${options.subject}"`);
      return true;
    }

    return false;
  } catch (err: any) {
    console.error('[EMAIL ERROR]:', err.message);
    if (isDev) return true; // Don't fail the request in dev
    return false;
  }
}

export function getOtpEmailTemplate(otp: string, lang: 'vi' | 'en' = 'vi'): { subject: string; html: string } {
  if (lang === 'en') {
    return {
      subject: `Your verification code is ${otp}`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
          <h2>Verification Code</h2>
          <p>Please enter the code below to complete your verification:</p>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; padding: 15px; background: #f4f4f5; text-align: center; border-radius: 8px;">
            ${otp}
          </div>
          <p style="color: #666; font-size: 14px; margin-top: 20px;">This code expires in 10 minutes. If you did not request this, please ignore this email.</p>
        </div>
      `,
    };
  }

  return {
    subject: `Mã xác thực của bạn: ${otp}`,
    html: `
      <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
        <h2>Mã xác thực yêu cầu</h2>
        <p>Vui lòng nhập mã bên dưới để hoàn tất xác thực thông tin:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; padding: 15px; background: #f4f4f5; text-align: center; border-radius: 8px;">
          ${otp}
        </div>
        <p style="color: #666; font-size: 14px; margin-top: 20px;">Mã có hiệu lực trong vòng 10 phút. Nếu bạn không gửi yêu cầu này, vui lòng bỏ qua email.</p>
      </div>
    `,
  };
}

export function getMagicLinkEmailTemplate(link: string, lang: 'vi' | 'en' = 'vi'): { subject: string; html: string } {
  if (lang === 'en') {
    return {
      subject: 'Your Magic Sign-in Link',
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
          <h2>Sign-in via Magic Link</h2>
          <p>Click the button below to verify your request:</p>
          <p style="text-align: center; margin: 30px 0;">
            <a href="${link}" style="background: #2563eb; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Verify My Request</a>
          </p>
          <p style="color: #666; font-size: 14px;">This link will expire in 10 minutes.</p>
        </div>
      `,
    };
  }

  return {
    subject: 'Liên kết xác thực nhanh (Magic Link)',
    html: `
      <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
        <h2>Xác thực qua Magic Link</h2>
        <p>Bấm vào nút bên dưới để xác thực thông tin yêu cầu của bạn:</p>
        <p style="text-align: center; margin: 30px 0;">
          <a href="${link}" style="background: #2563eb; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Xác thực yêu cầu</a>
        </p>
        <p style="color: #666; font-size: 14px;">Liên kết này có hiệu lực trong vòng 10 phút.</p>
      </div>
    `,
  };
}

export function getNewsletterConfirmEmailTemplate(confirmUrl: string, lang: 'vi' | 'en' = 'vi'): { subject: string; html: string } {
  if (lang === 'en') {
    return {
      subject: 'Confirm your newsletter subscription',
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
          <h2>Please confirm your subscription</h2>
          <p>Thank you for subscribing to our newsletter! Please confirm your email address below:</p>
          <p style="text-align: center; margin: 30px 0;">
            <a href="${confirmUrl}" style="background: #16a34a; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Confirm Subscription</a>
          </p>
        </div>
      `,
    };
  }

  return {
    subject: 'Xác nhận đăng ký nhận bản tin',
    html: `
      <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
        <h2>Xác nhận đăng ký nhận tin</h2>
        <p>Cảm ơn bạn đã đăng ký nhận bản tin! Vui lòng xác nhận địa chỉ email của bạn bằng nút bên dưới:</p>
        <p style="text-align: center; margin: 30px 0;">
          <a href="${confirmUrl}" style="background: #16a34a; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Xác nhận nhận tin</a>
        </p>
      </div>
    `,
  };
}
