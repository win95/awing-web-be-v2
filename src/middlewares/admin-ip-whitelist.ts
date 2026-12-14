/**
 * Admin IP Whitelist Middleware
 */

import type { Core } from '@strapi/strapi';

export default (config: any, { strapi }: { strapi: Core.Strapi }) => {
  return async (ctx: any, next: () => Promise<void>) => {
    // Only filter admin routes
    if (ctx.request.url.startsWith('/admin')) {
      const allowedIpsStr = process.env.ADMIN_ALLOWED_IPS;

      // If no IP whitelist is configured, allow (default in development)
      if (!allowedIpsStr || allowedIpsStr.trim() === '') {
        return next();
      }

      const clientIp = (
        ctx.request.header['x-forwarded-for'] ||
        ctx.request.ip ||
        ctx.req.socket.remoteAddress ||
        ''
      )
        .split(',')[0]
        .trim();

      const allowedIps = allowedIpsStr
        .split(',')
        .map((ip) => ip.trim())
        .filter(Boolean);

      const isAllowed = allowedIps.some((allowed) => {
        if (allowed === '*' || allowed === 'all') return true;
        // Exact IP match or local loopback match
        if (clientIp === allowed) return true;
        if ((allowed === '127.0.0.1' || allowed === 'localhost') && (clientIp === '::1' || clientIp === '127.0.0.1')) {
          return true;
        }
        return false;
      });

      if (!isAllowed) {
        strapi.log.warn(`[SECURITY] Blocked admin access attempt from unauthorized IP: ${clientIp}`);
        ctx.status = 403;
        ctx.body = {
          statusCode: 403,
          error: 'Forbidden',
          message: 'Admin panel access is restricted to authorized IP addresses / VPN.',
        };
        return;
      }
    }

    await next();
  };
};
