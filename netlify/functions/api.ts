import serverless from 'serverless-http';
import { createApp } from '../../server';

const NETLIFY_FUNCTION_PREFIX = '/.netlify/functions/api';

let cachedHandler: ((event: any, context: any) => Promise<any>) | null = null;

function normalizeEventPath(event: any) {
  if (!event || typeof event !== 'object') return event;

  const rawPath = String(event.path || event.rawPath || '');
  if (!rawPath) return event;

  let normalizedPath = rawPath;
  if (normalizedPath.startsWith(NETLIFY_FUNCTION_PREFIX)) {
    const suffix = normalizedPath.slice(NETLIFY_FUNCTION_PREFIX.length);
    if (!suffix || suffix === '/') {
      normalizedPath = '/api';
    } else if (suffix.startsWith('/api/') || suffix === '/api') {
      normalizedPath = suffix;
    } else {
      normalizedPath = `/api${suffix.startsWith('/') ? '' : '/'}${suffix}`;
    }
  } else if (!normalizedPath.startsWith('/api/') && normalizedPath !== '/api') {
    normalizedPath = `/api${normalizedPath.startsWith('/') ? '' : '/'}${normalizedPath}`;
  }

  if (normalizedPath === rawPath) return event;

  return {
    ...event,
    path: normalizedPath,
    rawPath: normalizedPath,
  };
}

async function getHandler() {
  if (!cachedHandler) {
    const app = await createApp({ mountFrontend: false });
    cachedHandler = serverless(app);
  }
  return cachedHandler;
}

export const handler = async (event: any, context: any) => {
  if (context && typeof context === 'object') {
    // Allow Lambda container to return immediately after Express responds.
    context.callbackWaitsForEmptyEventLoop = false;
  }
  const fn = await getHandler();
  const normalizedEvent = normalizeEventPath(event);
  return fn(normalizedEvent, context);
};
