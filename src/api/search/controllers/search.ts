import { meilisearchService, INDEX_CONFIGS, IndexName } from '../../../services/meilisearch';

export default {
  /**
   * Returns Meilisearch connection config and scoped read-only search key for Frontend
   */
  async getConfig(ctx: any) {
    const isHealthy = await meilisearchService.isHealthy();
    const searchKey = isHealthy ? await meilisearchService.getOrCreateSearchKey() : '';

    return ctx.send({
      success: true,
      data: {
        host: process.env.PUBLIC_MEILISEARCH_HOST || process.env.MEILISEARCH_HOST || 'http://localhost:7700',
        searchKey,
        isHealthy,
        indexes: Object.keys(INDEX_CONFIGS),
      },
    });
  },

  /**
   * Universal search proxy with locale and market filters
   */
  async query(ctx: any) {
    const {
      q = '',
      index = 'products',
      market,
      locale,
      type,
      limit = 20,
      offset = 0,
    } = ctx.query;

    const indexKey = String(index) as IndexName;
    if (!INDEX_CONFIGS[indexKey]) {
      return ctx.badRequest(`Invalid search index. Available indexes: ${Object.keys(INDEX_CONFIGS).join(', ')}`);
    }

    const isHealthy = await meilisearchService.isHealthy();
    if (!isHealthy) {
      return ctx.serviceUnavailable('Meilisearch service is temporarily unavailable');
    }

    try {
      const client = meilisearchService.getClient();
      const meiliIndex = client.index(INDEX_CONFIGS[indexKey].uid);

      // Build filters
      const filterConditions: string[] = [];
      if (market) {
        filterConditions.push(`market = "${String(market)}"`);
      }
      if (locale) {
        filterConditions.push(`locale = "${String(locale)}"`);
      }
      if (type) {
        filterConditions.push(`type = "${String(type)}"`);
      }

      const searchOptions: Record<string, any> = {
        limit: Math.min(parseInt(String(limit), 10) || 20, 100),
        offset: parseInt(String(offset), 10) || 0,
      };

      if (filterConditions.length > 0) {
        searchOptions.filter = filterConditions.join(' AND ');
      }

      const results = await meiliIndex.search(String(q), searchOptions);

      return ctx.send({
        success: true,
        data: results,
      });
    } catch (err: any) {
      return ctx.badRequest(`Search failed: ${err.message}`);
    }
  },
};
