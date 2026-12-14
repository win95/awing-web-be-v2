/**
 * Cloudflare Turnstile verification helper
 */

export async function verifyTurnstileToken(token: string, remoteIp?: string): Promise<{ success: boolean; error?: string }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  // In development, if secret key is not set or token is a test token, allow passing
  if (!secretKey) {
    return { success: true };
  }

  if (process.env.NODE_ENV !== 'production' && (token === 'test-token' || token === '1x00000000000000000000AA')) {
    return { success: true };
  }

  if (!token) {
    return { success: false, error: 'Turnstile verification token is missing' };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (remoteIp) {
      formData.append('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const data = (await res.json()) as { success: boolean; 'error-codes'?: string[] };

    if (!data.success) {
      return {
        success: false,
        error: data['error-codes']?.join(', ') || 'Turnstile verification failed',
      };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: `Turnstile verification request failed: ${err.message}`,
    };
  }
}
