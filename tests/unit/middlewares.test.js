const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const adminIpWhitelistFactory = require('../../dist/src/middlewares/admin-ip-whitelist').default;
const sentryErrorHandlerFactory = require('../../dist/src/middlewares/sentry-error-handler').default;
const { sentryService } = require('../../dist/src/services/sentry');

describe('Security & Error Middlewares', () => {
  it('admin-ip-whitelist blocks unauthorized IP on /admin and allows whitelisted IP', async () => {
    const prevIps = process.env.ADMIN_ALLOWED_IPS;
    process.env.ADMIN_ALLOWED_IPS = '10.10.10.1,127.0.0.1';

    const mockStrapi = { log: { warn: () => {}, error: () => {} } };
    const middleware = adminIpWhitelistFactory({}, { strapi: mockStrapi });

    // Unauthorized IP
    const blockedCtx = {
      request: { url: '/admin/login', header: {}, ip: '203.0.113.50' },
      req: { socket: { remoteAddress: '203.0.113.50' } },
      status: 200,
      body: null,
    };
    let nextCalled = false;
    await middleware(blockedCtx, async () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(blockedCtx.status, 403);

    // Authorized IP
    const allowedCtx = {
      request: { url: '/admin/login', header: { 'x-forwarded-for': '10.10.10.1' }, ip: '127.0.0.1' },
      req: { socket: { remoteAddress: '127.0.0.1' } },
      status: 200,
      body: null,
    };
    await middleware(allowedCtx, async () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);

    // Non-admin route bypass
    nextCalled = false;
    const apiCtx = {
      request: { url: '/api/articles', header: {}, ip: '203.0.113.50' },
      req: { socket: { remoteAddress: '203.0.113.50' } },
    };
    await middleware(apiCtx, async () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);

    if (prevIps === undefined) delete process.env.ADMIN_ALLOWED_IPS;
    else process.env.ADMIN_ALLOWED_IPS = prevIps;
  });

  it('sentry-error-handler logs and rethrows 500 errors safely when DSN is absent', async () => {
    let logged = false;
    const mockStrapi = {
      log: {
        error: () => {
          logged = true;
        },
      },
    };
    const middleware = sentryErrorHandlerFactory({}, { strapi: mockStrapi });
    const ctx = {
      request: { method: 'GET', url: '/api/fail', ip: '127.0.0.1' },
      state: {},
    };

    assert.equal(sentryService.isEnabled(), false);

    await assert.rejects(
      async () => {
        await middleware(ctx, async () => {
          const err = new Error('Boom');
          err.status = 500;
          throw err;
        });
      },
      { message: 'Boom' }
    );
    assert.equal(logged, true);
  });
});
