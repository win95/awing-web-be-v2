const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhoneToE164, isValidEmail, checkRateLimit } = require('../../dist/src/utils/validator');
const { redisService } = require('../../dist/src/services/redis');

describe('Validator Utils', () => {
  after(async () => {
    await redisService.disconnect();
  });
  describe('normalizePhoneToE164', () => {
    it('normalizes Vietnamese 0-prefixed numbers to +84', () => {
      const res = normalizePhoneToE164('0912345678');
      assert.equal(res.isValid, true);
      assert.equal(res.e164, '+84912345678');
    });

    it('keeps valid + prefixed E.164 numbers', () => {
      const res = normalizePhoneToE164('+1 415-555-2671');
      assert.equal(res.isValid, true);
      assert.equal(res.e164, '+14155552671');
    });

    it('rejects empty or invalid short phone numbers', () => {
      assert.equal(normalizePhoneToE164('').isValid, false);
      assert.equal(normalizePhoneToE164('123').isValid, false);
      assert.equal(normalizePhoneToE164('abc').isValid, false);
    });
  });

  describe('isValidEmail', () => {
    it('accepts valid email addresses', () => {
      assert.equal(isValidEmail('user@aw-v2.com'), true);
      assert.equal(isValidEmail('first.last+tag@company.co.vn'), true);
    });

    it('rejects invalid email addresses', () => {
      assert.equal(isValidEmail(''), false);
      assert.equal(isValidEmail('invalid-email'), false);
      assert.equal(isValidEmail('user@'), false);
      assert.equal(isValidEmail('@domain.com'), false);
    });
  });

  describe('checkRateLimit', () => {
    it('allows requests under limit and blocks requests over limit', async () => {
      const key = `unit-test-${Date.now()}-${Math.random()}`;
      const r1 = await checkRateLimit(key, 2, 60000);
      const r2 = await checkRateLimit(key, 2, 60000);
      const r3 = await checkRateLimit(key, 2, 60000);

      assert.equal(r1.allowed, true);
      assert.equal(r1.remaining, 1);
      assert.equal(r2.allowed, true);
      assert.equal(r2.remaining, 0);
      assert.equal(r3.allowed, false);
      assert.equal(r3.remaining, 0);
    });
  });
});
