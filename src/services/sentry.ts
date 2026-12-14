/**
 * Sentry Error Tracking & Performance Service
 * Activates automatically when SENTRY_DSN is configured.
 */

import * as Sentry from '@sentry/node';

class SentryService {
  private initialized = false;

  public init(): void {
    const dsn = process.env.SENTRY_DSN;
    if (!dsn || this.initialized) {
      return;
    }

    const tracesSampleRate = parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE || '0.1');

    Sentry.init({
      dsn,
      environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
      release: process.env.SENTRY_RELEASE || process.env.npm_package_version,
      tracesSampleRate: Number.isNaN(tracesSampleRate) ? 0.1 : tracesSampleRate,
    });

    this.initialized = true;
    console.log('[SENTRY] Error tracking initialized.');
  }

  public isEnabled(): boolean {
    return this.initialized;
  }

  public captureException(error: unknown, context?: Record<string, unknown>): void {
    if (!this.initialized) return;

    Sentry.withScope((scope) => {
      if (context) {
        scope.setExtras(context);
      }
      Sentry.captureException(error);
    });
  }

  public async flush(timeoutMs = 2000): Promise<void> {
    if (!this.initialized) return;
    await Sentry.flush(timeoutMs).catch(() => {});
  }
}

export const sentryService = new SentryService();
