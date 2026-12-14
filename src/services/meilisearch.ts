/**
 * Meilisearch Service for Strapi v5
 */

import { Meilisearch, Index, Key } from 'meilisearch';

export const INDEX_CONFIGS = {
  products: {
    uid: 'products',
    primaryKey: 'id',
    searchableAttributes: ['name', 'tagline', 'summary', 'goal_label', 'features', 'unaccented'],
    filterableAttributes: ['market', 'locale', 'id', 'slug', 'number', 'createdAt', 'updatedAt'],
    sortableAttributes: ['createdAt', 'updatedAt', 'number'],
    synonyms: {
      'san pham': ['sản phẩm'],
      'dich vu': ['dịch vụ'],
      'quang cao': ['quảng cáo'],
      'giai phap': ['giải pháp'],
    },
  },
  resources: {
    uid: 'resources',
    primaryKey: 'id',
    searchableAttributes: ['title', 'industry', 'type', 'unaccented'],
    filterableAttributes: ['market', 'locale', 'type', 'industry', 'year', 'gated', 'id', 'slug'],
    sortableAttributes: ['year', 'createdAt', 'updatedAt'],
    synonyms: {
      'tai lieu': ['tài liệu'],
      'bao cao': ['báo cáo'],
      'sach trang': ['whitepaper', 'sách trắng'],
    },
  },
  events: {
    uid: 'events',
    primaryKey: 'id',
    searchableAttributes: ['title', 'location', 'mode', 'unaccented'],
    filterableAttributes: ['market', 'locale', 'mode', 'is_registration_open', 'start', 'end', 'id', 'slug'],
    sortableAttributes: ['start', 'createdAt'],
    synonyms: {
      'su kien': ['sự kiện'],
      'hoi thao': ['hội thảo', 'webinar'],
    },
  },
  articles: {
    uid: 'articles',
    primaryKey: 'id',
    searchableAttributes: ['title', 'description', 'unaccented'],
    filterableAttributes: ['market', 'locale', 'id', 'slug', 'createdAt', 'updatedAt'],
    sortableAttributes: ['createdAt', 'updatedAt'],
    synonyms: {
      'tin tuc': ['tin tức'],
      'bai viet': ['bài viết'],
    },
  },
  jobs: {
    uid: 'jobs',
    primaryKey: 'id',
    searchableAttributes: ['title', 'department', 'location', 'summary', 'description', 'unaccented'],
    filterableAttributes: ['market', 'locale', 'department', 'location', 'employment_type', 'deadline', 'id', 'slug'],
    sortableAttributes: ['deadline', 'createdAt'],
    synonyms: {
      'tuyen dung': ['tuyển dụng'],
      'viec lam': ['việc làm', 'cơ hội nghề nghiệp'],
    },
  },
};

export type IndexName = keyof typeof INDEX_CONFIGS;

/**
 * Removes Vietnamese diacritical marks for unaccented search fallback
 */
export function removeVietnameseAccents(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

class MeilisearchService {
  private client: Meilisearch | null = null;
  private host: string;
  private masterKey: string;

  constructor() {
    this.host = process.env.MEILISEARCH_HOST || 'http://localhost:7700';
    this.masterKey = process.env.MEILISEARCH_MASTER_KEY || 'masterKey_strapi_meilisearch_2026';
  }

  getClient(): Meilisearch {
    if (!this.client) {
      this.client = new Meilisearch({
        host: this.host,
        apiKey: this.masterKey,
      });
    }
    return this.client;
  }

  async isHealthy(): Promise<boolean> {
    try {
      const health = await this.getClient().isHealthy();
      return health;
    } catch {
      return false;
    }
  }

  /**
   * Initializes all search indexes with settings, searchable, filterable, sortable attributes and synonyms
   */
  async setupIndexes(): Promise<void> {
    const client = this.getClient();

    for (const [key, config] of Object.entries(INDEX_CONFIGS)) {
      try {
        let index: Index;
        try {
          index = await client.getIndex(config.uid);
        } catch {
          const task = await client.createIndex(config.uid, { primaryKey: config.primaryKey });
          await client.tasks.waitForTask(task.taskUid);
          index = client.index(config.uid);
        }

        // Apply settings
        const settingsTask = await index.updateSettings({
          searchableAttributes: config.searchableAttributes,
          filterableAttributes: config.filterableAttributes,
          sortableAttributes: config.sortableAttributes,
          synonyms: config.synonyms,
          pagination: {
            maxTotalHits: 1000,
          },
        });
        await client.tasks.waitForTask(settingsTask.taskUid);
        console.log(`[MEILISEARCH] Index '${config.uid}' configured successfully.`);
      } catch (err: any) {
        console.error(`[MEILISEARCH ERROR] Setting up index '${key}':`, err.message);
      }
    }
  }

  /**
   * Transforms Strapi document entity into searchable Meilisearch document
   */
  formatDocument(indexName: IndexName, item: any): Record<string, any> {
    const doc: Record<string, any> = {
      id: item.id,
      slug: item.slug || '',
      market: item.market || 'vn',
      locale: item.locale || 'vi',
      createdAt: item.createdAt ? new Date(item.createdAt).getTime() : Date.now(),
      updatedAt: item.updatedAt ? new Date(item.updatedAt).getTime() : Date.now(),
    };

    switch (indexName) {
      case 'products':
        doc.name = item.name || '';
        doc.number = item.number || '';
        doc.tagline = item.tagline || '';
        doc.goal_label = item.goal_label || '';
        doc.summary = item.summary || '';
        doc.color_token = item.color_token || '';
        doc.features = Array.isArray(item.features) ? item.features.map((f: any) => f.title).join(' ') : '';
        doc.unaccented = removeVietnameseAccents(`${doc.name} ${doc.tagline} ${doc.summary}`);
        break;

      case 'resources':
        doc.title = item.title || '';
        doc.type = item.type || 'report';
        doc.industry = item.industry || '';
        doc.year = item.year || new Date().getFullYear();
        doc.gated = Boolean(item.gated);
        doc.unaccented = removeVietnameseAccents(`${doc.title} ${doc.industry} ${doc.type}`);
        break;

      case 'events':
        doc.title = item.title || '';
        doc.location = item.location || '';
        doc.mode = item.mode || 'offline';
        doc.start = item.start ? new Date(item.start).getTime() : null;
        doc.end = item.end ? new Date(item.end).getTime() : null;
        doc.is_registration_open = Boolean(item.is_registration_open);
        doc.unaccented = removeVietnameseAccents(`${doc.title} ${doc.location}`);
        break;

      case 'articles':
        doc.title = item.title || '';
        doc.description = item.description || '';
        doc.unaccented = removeVietnameseAccents(`${doc.title} ${doc.description}`);
        break;

      case 'jobs':
        doc.title = item.title || '';
        doc.department = item.department || '';
        doc.location = item.location || '';
        doc.employment_type = item.employment_type || 'full_time';
        doc.summary = item.summary || '';
        doc.deadline = item.deadline ? new Date(item.deadline).getTime() : null;
        doc.unaccented = removeVietnameseAccents(`${doc.title} ${doc.department} ${doc.location} ${doc.summary}`);
        break;
    }

    return doc;
  }

  /**
   * Syncs one document to Meilisearch index
   */
  async syncDocument(indexName: IndexName, item: any): Promise<void> {
    try {
      const client = this.getClient();
      const doc = this.formatDocument(indexName, item);
      const index = client.index(INDEX_CONFIGS[indexName].uid);
      await index.addDocuments([doc]);
    } catch (err: any) {
      console.error(`[MEILISEARCH SYNC ERROR] ${indexName} #${item.id}:`, err.message);
    }
  }

  /**
   * Removes one document from Meilisearch index
   */
  async deleteDocument(indexName: IndexName, id: string | number): Promise<void> {
    try {
      const client = this.getClient();
      const index = client.index(INDEX_CONFIGS[indexName].uid);
      await index.deleteDocument(id);
    } catch (err: any) {
      console.error(`[MEILISEARCH DELETE ERROR] ${indexName} #${id}:`, err.message);
    }
  }

  /**
   * Retrieves or creates a scoped search-only API key for Frontend usage
   */
  async getOrCreateSearchKey(): Promise<string> {
    const client = this.getClient();
    const indexes = Object.values(INDEX_CONFIGS).map((c) => c.uid);

    try {
      const keys = await client.getKeys();
      const existingKey = keys.results.find((k: Key) => k.name === 'Public Frontend Search Key');

      if (existingKey) {
        return existingKey.key;
      }

      const createdKey = await client.createKey({
        name: 'Public Frontend Search Key',
        description: 'Read-only search key for AW-v2 Next.js frontend',
        actions: ['search'],
        indexes,
        expiresAt: null,
      });

      return createdKey.key;
    } catch (err: any) {
      console.error('[MEILISEARCH KEY ERROR]:', err.message);
      return '';
    }
  }
}

export const meilisearchService = new MeilisearchService();
