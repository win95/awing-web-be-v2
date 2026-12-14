/**
 * Redis Service (ioredis)
 * Provides shared Rate Limiting, Caching, Idempotency Locks, and Queue primitives.
 */

import Redis from 'ioredis';

class RedisService {
  private client: Redis | null = null;
  private isConnected = false;

  private getClient(): Redis | null {
    if (this.client) return this.client;

    const redisUrl = process.env.REDIS_URL;
    const host = process.env.REDIS_HOST || 'localhost';
    const port = parseInt(process.env.REDIS_PORT || '6379', 10);
    const password = process.env.REDIS_PASSWORD || undefined;
    const db = parseInt(process.env.REDIS_DB || '0', 10);

    try {
      this.client = redisUrl
        ? new Redis(redisUrl, {
            maxRetriesPerRequest: 2,
            enableReadyCheck: true,
            retryStrategy: (times) => Math.min(times * 500, 5000),
          })
        : new Redis({
            host,
            port,
            password,
            db,
            maxRetriesPerRequest: 2,
            enableReadyCheck: true,
            retryStrategy: (times) => Math.min(times * 500, 5000),
          });

      this.client.on('ready', () => {
        this.isConnected = true;
      });

      this.client.on('error', (err) => {
        this.isConnected = false;
        if (process.env.NODE_ENV !== 'test') {
          console.warn('[REDIS WARN]:', err.message);
        }
      });

      this.client.on('close', () => {
        this.isConnected = false;
      });

      return this.client;
    } catch (err: any) {
      console.warn('[REDIS INIT ERROR]:', err.message);
      return null;
    }
  }

  public init(): void {
    this.getClient();
  }

  public isReady(): boolean {
    const client = this.getClient();
    return Boolean(client && (this.isConnected || client.status === 'ready'));
  }

  public async ping(): Promise<boolean> {
    try {
      const client = this.getClient();
      if (!client) return false;
      const res = await client.ping();
      return res === 'PONG';
    } catch {
      return false;
    }
  }

  public async incrementRateLimit(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<{ allowed: boolean; remaining: number } | null> {
    try {
      const client = this.getClient();
      if (!client || !this.isReady()) return null;

      const redisKey = `rl:${key}`;
      const count = await client.incr(redisKey);
      if (count === 1) {
        await client.pexpire(redisKey, windowMs);
      }

      if (count > maxRequests) {
        return { allowed: false, remaining: 0 };
      }
      return { allowed: true, remaining: Math.max(0, maxRequests - count) };
    } catch {
      return null;
    }
  }

  public async acquireIdempotencyLock(key: string, ttlSeconds = 300): Promise<boolean> {
    try {
      const client = this.getClient();
      if (!client || !this.isReady()) return true; // Fail-open when Redis unavailable
      const result = await client.set(`lock:${key}`, '1', 'EX', ttlSeconds, 'NX');
      return result === 'OK';
    } catch {
      return true;
    }
  }

  public async getJson<T>(key: string): Promise<T | null> {
    try {
      const client = this.getClient();
      if (!client || !this.isReady()) return null;
      const raw = await client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  public async setJson(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    try {
      const client = this.getClient();
      if (!client || !this.isReady()) return;
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // Ignore cache write errors
    }
  }

  public async enqueue(queueName: string, payload: unknown): Promise<boolean> {
    try {
      const client = this.getClient();
      if (!client || !this.isReady()) return false;
      await client.rpush(queueName, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  public async dequeue<T>(queueName: string): Promise<T | null> {
    try {
      const client = this.getClient();
      if (!client || !this.isReady()) return null;
      const raw = await client.lpop(queueName);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  public async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit().catch(() => {});
      this.client = null;
      this.isConnected = false;
    }
  }
}

export const redisService = new RedisService();
