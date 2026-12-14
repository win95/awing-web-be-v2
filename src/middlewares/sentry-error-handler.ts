/**
 * Global Sentry Error Tracking Middleware for Strapi/Koa
 */

import type { Core } from '@strapi/strapi';
import { sentryService } from '../services/sentry';

export default (_config: any, { strapi }: { strapi: Core.Strapi }) => {
  return async (ctx: any, next: () => Promise<void>) => {
    try {
      await next();
    } catch (err: any) {
      const status = err?.status || err?.statusCode || 500;

      // Capture server errors (5xx) and unexpected exceptions
      if (status >= 500) {
        sentryService.captureException(err, {
          method: ctx.request?.method,
          url: ctx.request?.url,
          ip: ctx.request?.ip,
          userId: ctx.state?.user?.id,
        });
        strapi.log.error(`[UNHANDLED ERROR] ${ctx.request?.method} ${ctx.request?.url}:`, err);
      }

      throw err;
    }
  };
};
