const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createStrapi } = require('@strapi/strapi');

describe('Strapi Backend Self Test (Integration)', () => {
  let app;
  let baseUrl;
  const cleanupRecords = [];

  before(async () => {
    app = await createStrapi({ distDir: './dist' }).load();
    await app.server.mount();

    await new Promise((resolve) => {
      app.server.listen(0, '127.0.0.1', () => {
        const addr = app.server.httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    // Cleanup test records created during self-test
    for (const item of cleanupRecords) {
      try {
        if (item.documentId) {
          await app.documents(item.uid).delete({ documentId: item.documentId });
        } else if (item.id) {
          await app.db.query(item.uid).delete({ where: { id: item.id } });
        }
      } catch {
        // Ignore cleanup errors
      }
    }

    if (app) {
      await app.destroy();
    }
  });

  it('registers all required content types and localized slug fields', () => {
    const requiredModels = [
      'api::article.article',
      'api::product.product',
      'api::solution.solution',
      'api::ad-format.ad-format',
      'api::case-study.case-study',
      'api::resource.resource',
      'api::event.event',
      'api::job.job',
      'api::partner.partner',
      'api::data-snapshot.data-snapshot',
      'api::global.global',
      'api::lead.lead',
      'api::otp-token.otp-token',
      'api::event-registration.event-registration',
      'api::newsletter-subscription.newsletter-subscription',
    ];

    for (const uid of requiredModels) {
      const model = app.getModel(uid);
      assert.ok(model, `Missing content type: ${uid}`);
    }

    const articleSchema = app.getModel('api::article.article');
    assert.equal(articleSchema.attributes.slug.pluginOptions?.i18n?.localized, true);
  });

  it('supports multi-slug per locale on Article documents', async () => {
    const suffix = Date.now();
    const docService = app.documents('api::article.article');

    const viDoc = await docService.create({
      locale: 'vi',
      status: 'published',
      data: {
        title: `Self Test Bai Viet ${suffix}`,
        slug: `self-test-vi-${suffix}`,
        market: 'vn',
      },
    });
    cleanupRecords.push({ uid: 'api::article.article', documentId: viDoc.documentId });

    const enDoc = await docService.update({
      documentId: viDoc.documentId,
      locale: 'en',
      status: 'published',
      data: {
        title: `Self Test Article ${suffix}`,
        slug: `self-test-en-${suffix}`,
        market: 'global',
      },
    });

    assert.equal(viDoc.documentId, enDoc.documentId);
    assert.equal(viDoc.slug, `self-test-vi-${suffix}`);
    assert.equal(enDoc.slug, `self-test-en-${suffix}`);
  });

  it('responds 200 OK on /api/up and /api/health with healthy services', async () => {
    const upRes = await fetch(`${baseUrl}/api/up`);
    assert.equal(upRes.status, 200);
    const upJson = await upRes.json();
    assert.equal(upJson.status, 'ok');

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.services.database, 'healthy');
    assert.equal(healthJson.services.redis, 'healthy');
    assert.equal(healthJson.services.search, 'healthy');
  });

  it('returns public search config from /api/search/config', async () => {
    const res = await fetch(`${baseUrl}/api/search/config`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data.host);
    assert.ok(Array.isArray(json.data.indexes));
    assert.ok(json.data.indexes.includes('articles'));
  });

  it('validates and accepts lead submission via POST /api/leads', async () => {
    // Invalid phone should return 400
    const badRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Self Test User',
        phone: '123',
        consent_marketing: true,
      }),
    });
    assert.equal(badRes.status, 400);

    // Valid lead submission should succeed
    const okRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Self Test Lead',
        email: `selftest-${Date.now()}@aw-v2.com`,
        phone: '0912345678',
        market: 'vn',
        consent_marketing: true,
        utm: { utm_source: 'self_test' },
      }),
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.success, true);
    assert.equal(okJson.data.phone, '+84912345678');

    cleanupRecords.push({ uid: 'api::lead.lead', id: okJson.data.id });
  });

  it('handles newsletter double opt-in subscription via POST /api/newsletter/subscribe', async () => {
    const email = `newsletter-${Date.now()}@aw-v2.com`;
    const res = await fetch(`${baseUrl}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, market: 'vn', lang: 'vi' }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);

    const sub = await app.db.query('api::newsletter-subscription.newsletter-subscription').findOne({
      where: { email },
    });
    if (sub) {
      cleanupRecords.push({ uid: 'api::newsletter-subscription.newsletter-subscription', id: sub.id });
    }
  });
});
