/**
 * CRM Sync Queue & Sales Notification Service (backed by Redis)
 * Handles deduplication, automatic retries, and sales alerts.
 */

import type { Core } from '@strapi/strapi';
import { redisService } from './redis';

const CRM_QUEUE_KEY = 'crm:sync:queue';
const MAX_ATTEMPTS = 3;

export interface CrmSyncJob {
  entityUid: 'api::lead.lead' | 'api::event-registration.event-registration';
  recordId: number;
  payload: Record<string, unknown>;
  attempt: number;
  nextAttemptAt: number;
}

class CrmQueueService {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  public startWorker(strapi: Core.Strapi, intervalMs = 10000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.processQueue(strapi).catch((err) => {
        console.error('[CRM QUEUE WORKER ERROR]:', err.message);
      });
    }, intervalMs);
    this.timer.unref();
  }

  public stopWorker(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async enqueue(strapi: Core.Strapi, job: Omit<CrmSyncJob, 'attempt' | 'nextAttemptAt'>): Promise<void> {
    const lockKey = `crm:${job.entityUid}:${job.recordId}`;
    const acquired = await redisService.acquireIdempotencyLock(lockKey, 300);
    if (!acquired) {
      return;
    }

    const fullJob: CrmSyncJob = {
      ...job,
      attempt: 0,
      nextAttemptAt: Date.now(),
    };

    // Notify sales immediately for new leads (if configured)
    if (job.entityUid === 'api::lead.lead') {
      this.notifySales(job.payload).catch((err) => {
        console.error('[SALES NOTIFY ERROR]:', err.message);
      });
    }

    // Attempt immediate delivery first; push to Redis retry queue on failure
    const sent = await this.deliverToCrm(strapi, fullJob);
    if (!sent && process.env.CRM_WEBHOOK_URL) {
      const requeueJob: CrmSyncJob = {
        ...fullJob,
        attempt: 1,
        nextAttemptAt: Date.now() + 15000,
      };
      await redisService.enqueue(CRM_QUEUE_KEY, requeueJob);
    }
  }

  private async processQueue(strapi: Core.Strapi): Promise<void> {
    if (this.isProcessing || !redisService.isReady() || !process.env.CRM_WEBHOOK_URL) {
      return;
    }

    this.isProcessing = true;
    try {
      // Drain ready items up to 20 per tick
      const deferred: CrmSyncJob[] = [];
      for (let i = 0; i < 20; i++) {
        const job = await redisService.dequeue<CrmSyncJob>(CRM_QUEUE_KEY);
        if (!job) break;

        if (Date.now() < job.nextAttemptAt) {
          deferred.push(job);
          continue;
        }

        const ok = await this.deliverToCrm(strapi, job);
        if (!ok && job.attempt < MAX_ATTEMPTS) {
          const backoffMs = Math.pow(2, job.attempt) * 15000;
          deferred.push({
            ...job,
            attempt: job.attempt + 1,
            nextAttemptAt: Date.now() + backoffMs,
          });
        }
      }

      for (const item of deferred) {
        await redisService.enqueue(CRM_QUEUE_KEY, item);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private async deliverToCrm(strapi: Core.Strapi, job: CrmSyncJob): Promise<boolean> {
    const crmWebhookUrl = process.env.CRM_WEBHOOK_URL;
    if (!crmWebhookUrl) return true;

    try {
      const res = await fetch(crmWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-idempotency-key': `${job.entityUid}-${job.recordId}`,
        },
        body: JSON.stringify(job.payload),
      });

      if (!res.ok) {
        throw new Error(`CRM HTTP ${res.status}`);
      }

      if (job.entityUid === 'api::lead.lead') {
        await strapi.db.query(job.entityUid).update({
          where: { id: job.recordId },
          data: { crm_synced: true, crm_sync_error: null },
        });
      }
      return true;
    } catch (err: any) {
      if (job.entityUid === 'api::lead.lead') {
        await strapi.db.query(job.entityUid).update({
          where: { id: job.recordId },
          data: { crm_sync_error: err.message },
        });
      }
      console.error(`[CRM SYNC FAILED] attempt=${job.attempt + 1} id=${job.recordId}:`, err.message);
      return false;
    }
  }

  private async notifySales(payload: Record<string, unknown>): Promise<void> {
    const salesWebhookUrl = process.env.SALES_NOTIFY_WEBHOOK_URL;
    if (!salesWebhookUrl) return;

    await fetch(salesWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `New Lead: ${payload.full_name || 'N/A'} (${payload.email || payload.phone || 'N/A'}) - Market: ${payload.market || 'vn'}`,
        lead: payload,
      }),
    });
  }
}

export const crmQueueService = new CrmQueueService();
