/**
 * Validation utilities
 */

import { redisService } from '../services/redis';

// Fallback in-memory rate limiter when Redis is unavailable
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export async function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowMs = 60000
): Promise<{ allowed: boolean; remaining: number }> {
  const redisResult = await redisService.incrementRateLimit(key, maxRequests, windowMs);
  if (redisResult) {
    return redisResult;
  }

  const now = Date.now();
  const record = rateLimitStore.get(key);

  if (!record || now > record.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (record.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }

  record.count += 1;
  return { allowed: true, remaining: maxRequests - record.count };
}

/**
 * Normalizes phone number to E.164 format.
 * Examples:
 * - 0912345678 (VN) -> +84912345678
 * - +84912345678 -> +84912345678
 * - +14155552671 -> +14155552671
 */
export function normalizePhoneToE164(phone: string, defaultCountryCode = '84'): { isValid: boolean; e164: string } {
  if (!phone) return { isValid: false, e164: '' };

  // Remove non-digit characters except leading plus
  let cleaned = phone.trim().replace(/[^\d+]/g, '');

  if (cleaned.startsWith('+')) {
    // E.164: + followed by 7 to 15 digits
    const isValid = /^\+[1-9]\d{6,14}$/.test(cleaned);
    return { isValid, e164: cleaned };
  }

  // If starts with 0, replace with default country code
  if (cleaned.startsWith('0')) {
    cleaned = '+' + defaultCountryCode + cleaned.substring(1);
    const isValid = /^\+[1-9]\d{6,14}$/.test(cleaned);
    return { isValid, e164: cleaned };
  }

  if (/^[1-9]\d{6,14}$/.test(cleaned)) {
    cleaned = '+' + cleaned;
    return { isValid: true, e164: cleaned };
  }

  return { isValid: false, e164: phone };
}

export function isValidEmail(email: string): boolean {
  if (!email) return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.toLowerCase());
}
