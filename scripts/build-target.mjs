const STAGING_HOST = 'staging-lmc.louiiuol.dev';

export function resolveBuildTarget(env) {
  const target = env.VERCEL_ENV;
  if (!target && env.VERCEL) {
    throw new Error('VERCEL_ENV missing: cannot safely choose API environment');
  }
  if (!target || target === 'production') return {configuration: 'production'};
  if (target === 'development') return {configuration: 'development'};
  if (target !== 'preview') throw new Error('Unsupported Vercel environment: ' + target);

  const raw = env.LMC_PREVIEW_API_URL;
  if (!raw) throw new Error('Set LMC_PREVIEW_API_URL in Vercel Preview before building');
  const url = new URL(raw);
  if (url.protocol !== 'https:' ||
      !(url.hostname.endsWith('.ts.net') || url.hostname === STAGING_HOST) ||
      url.username || url.password || url.search || url.hash ||
      !['/api','/api/'].includes(url.pathname)) {
    throw new Error('Preview requires a dedicated HTTPS staging URL ending in /api');
  }
  return {configuration: 'production,preview', apiUrl: url.origin + '/api'};
}
