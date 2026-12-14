import { meilisearchService } from '../../../services/meilisearch';
import { redisService } from '../../../services/redis';

export default {
  async check(ctx: any) {
    const startTime = Date.now();
    let dbStatus = 'healthy';
    let meiliStatus = 'unknown';
    let redisStatus = 'unknown';

    // 1. Check Database connection
    try {
      await strapi.db.connection.raw('SELECT 1');
    } catch (err: any) {
      dbStatus = `unhealthy: ${err.message}`;
    }

    // 2. Check Meilisearch
    try {
      const isMeiliUp = await meilisearchService.isHealthy();
      meiliStatus = isMeiliUp ? 'healthy' : 'unhealthy';
    } catch {
      meiliStatus = 'unreachable';
    }

    // 3. Check Redis
    try {
      const isRedisUp = await redisService.ping();
      redisStatus = isRedisUp ? 'healthy' : 'unhealthy';
    } catch {
      redisStatus = 'unreachable';
    }

    const memoryUsage = process.memoryUsage();
    const isOverallHealthy = dbStatus === 'healthy';

    const healthData = {
      status: isOverallHealthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      responseTimeMs: Date.now() - startTime,
      environment: process.env.NODE_ENV || 'development',
      services: {
        database: dbStatus,
        search: meiliStatus,
        redis: redisStatus,
      },
      memory: {
        rssMB: Math.round(memoryUsage.rss / 1024 / 1024),
        heapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      },
    };

    if (!isOverallHealthy) {
      ctx.status = 503;
    } else {
      ctx.status = 200;
    }

    return ctx.send(healthData);
  },
};
