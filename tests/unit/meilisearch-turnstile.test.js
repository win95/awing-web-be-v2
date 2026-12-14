const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { verifyTurnstileToken } = require('../../dist/src/utils/turnstile');
const { removeVietnameseAccents } = require('../../dist/src/services/meilisearch');

describe('Turnstile & Meilisearch Helpers', () => {
  it('allows Turnstile check when TURNSTILE_SECRET_KEY is not set', async () => {
    const prev = process.env.TURNSTILE_SECRET_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;

    const res = await verifyTurnstileToken('any-token');
    assert.equal(res.success, true);

    if (prev !== undefined) process.env.TURNSTILE_SECRET_KEY = prev;
  });

  it('strips Vietnamese diacritical marks properly for search', () => {
    assert.equal(
      removeVietnameseAccents('Giải pháp Quảng cáo Ngoài trời Đỉnh cao'),
      'giai phap quang cao ngoai troi dinh cao'
    );
    assert.equal(removeVietnameseAccents('Đà Nẵng - Hồ Chí Minh'), 'da nang - ho chi minh');
    assert.equal(removeVietnameseAccents(''), '');
  });
});
