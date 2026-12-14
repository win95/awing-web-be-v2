/**
 * Next.js On-demand Revalidation Service
 */

interface RevalidateOptions {
  model: string;
  slug?: string;
  action: 'publish' | 'unpublish' | 'update' | 'delete';
}

const MODEL_PATH_MAP: Record<string, string> = {
  'api::product.product': '/products',
  'api::solution.solution': '/solutions',
  'api::resource.resource': '/resources',
  'api::event.event': '/events',
  'api::article.article': '/news',
  'api::job.job': '/careers',
  'api::global.global': '/',
};

export async function triggerNextRevalidation(options: RevalidateOptions): Promise<boolean> {
  const revalidateUrl = process.env.NEXT_REVALIDATE_URL;
  const revalidateSecret = process.env.NEXT_REVALIDATE_SECRET || 'revalidate-secret-token';

  if (!revalidateUrl) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[REVALIDATE MOCK] Model: ${options.model} | Action: ${options.action} | Slug: ${options.slug || 'N/A'}`);
    }
    return true;
  }

  const basePath = MODEL_PATH_MAP[options.model] || '';
  const paths: string[] = ['/'];

  if (basePath) {
    paths.push(basePath);
    if (options.slug) {
      paths.push(`${basePath}/${options.slug}`);
    }
  }

  const tag = options.model.replace('api::', '').split('.')[0];

  try {
    const res = await fetch(revalidateUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-revalidate-secret': revalidateSecret,
      },
      body: JSON.stringify({
        secret: revalidateSecret,
        paths,
        tag,
        action: options.action,
        timestamp: Date.now(),
      }),
    });

    if (res.ok) {
      console.log(`[REVALIDATE SUCCESS] Paths: ${paths.join(', ')} | Tag: ${tag}`);
      return true;
    }

    console.warn(`[REVALIDATE WARN] Frontend returned status: ${res.status}`);
    return false;
  } catch (err: any) {
    console.error(`[REVALIDATE ERROR]:`, err.message);
    return false;
  }
}
