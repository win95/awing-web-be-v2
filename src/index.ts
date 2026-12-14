import type { Core } from '@strapi/strapi';
import { meilisearchService, IndexName } from './services/meilisearch';
import { triggerNextRevalidation } from './services/revalidate';
import { redisService } from './services/redis';
import { crmQueueService } from './services/crm-queue';
import { sentryService } from './services/sentry';

const SYNC_MODELS: Record<string, IndexName> = {
  'api::product.product': 'products',
  'api::resource.resource': 'resources',
  'api::event.event': 'events',
  'api::article.article': 'articles',
  'api::job.job': 'jobs',
};

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {
    sentryService.init();
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // Initialize Redis and CRM retry worker
    redisService.init();
    crmQueueService.startWorker(strapi);
    // Ensure default Vietnamese locale exists alongside English
    const localesService = strapi.plugin('i18n')?.service('locales');
    if (localesService) {
      const viLocale = await localesService.findByCode('vi');
      if (!viLocale) {
        await localesService.create({ name: 'Vietnamese (vi)', code: 'vi' });
      }
    }

    // Subscribe to DB lifecycles for Meilisearch sync & Next.js On-demand Revalidation
    strapi.db.lifecycles.subscribe({
      async afterCreate(event) {
        const indexName = SYNC_MODELS[event.model.uid];
        if (indexName && event.result) {
          await meilisearchService.syncDocument(indexName, event.result);
          await triggerNextRevalidation({
            model: event.model.uid,
            slug: event.result.slug,
            action: 'publish',
          });
        }
      },
      async afterUpdate(event) {
        const indexName = SYNC_MODELS[event.model.uid];
        if (indexName && event.result) {
          await meilisearchService.syncDocument(indexName, event.result);
          await triggerNextRevalidation({
            model: event.model.uid,
            slug: event.result.slug,
            action: 'update',
          });
        }
      },
      async afterDelete(event) {
        const indexName = SYNC_MODELS[event.model.uid];
        if (indexName && event.result?.id) {
          await meilisearchService.deleteDocument(indexName, event.result.id);
          await triggerNextRevalidation({
            model: event.model.uid,
            slug: event.result.slug,
            action: 'delete',
          });
        }
      },
    });
  },

  async destroy() {
    crmQueueService.stopWorker();
    await redisService.disconnect();
    await sentryService.flush();
  },
};

