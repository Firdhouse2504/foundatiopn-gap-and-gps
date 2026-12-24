import os from 'os';
import path from 'path';

export const isServerlessRuntime = Boolean(
  process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT ||
    process.env.VERCEL
);

/**
 * Resolves the writable directory for JSON store files.
 * - On local/Node/AI Studio servers: uses `<cwd>/data` (persistent disk).
 * - On Netlify Functions / AWS Lambda: `<cwd>` is read-only (`/var/task`), so
 *   we fall back to `<os.tmpdir()>/foundation-gap-data` unless `DATA_DIR` is set.
 *   Note: `/tmp` is ephemeral across cold starts and separate function instances.
 */
export function resolveDataDir(): string {
  const configured = String(process.env.DATA_DIR || '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  if (isServerlessRuntime) {
    return path.join(os.tmpdir(), 'foundation-gap-data');
  }
  return path.resolve(process.cwd(), 'data');
}
