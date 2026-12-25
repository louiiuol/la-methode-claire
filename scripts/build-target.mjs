const STAGING_HOST = 'staging-lmc.louiiuol.dev';
const NETLIFY_CONTEXT = {
  production: 'production',
  'deploy-preview': 'preview',
  'branch-deploy': 'preview',
  'preview-server': 'preview',
  dev: 'development',
};

function resolveHostingTarget(env) {
  const netlify = Boolean(env.NETLIFY || env.NETLIFY_PREVIEW_SERVER);
  const vercel = Boolean(env.VERCEL || env.VERCEL_ENV);
  if (netlify && vercel) throw new Error('Conflicting hosting environments');
  if (netlify) {
    if (env.NETLIFY_PREVIEW_SERVER) return 'preview';
    if (!Object.hasOwn(NETLIFY_CONTEXT, env.CONTEXT)) {
      throw new Error('Unknown or missing Netlify CONTEXT: cannot safely choose API environment');
    }
    return NETLIFY_CONTEXT[env.CONTEXT];
  }
  if (vercel) {
    if (!['production', 'development', 'preview'].includes(env.VERCEL_ENV)) {
      throw new Error('Unknown or missing VERCEL_ENV: cannot safely choose API environment');
    }
    return env.VERCEL_ENV;
  }
  // Existing explicit local production build; development still uses npm start.
  return 'production';
}

export function resolveBuildTarget(env) {
  const target = resolveHostingTarget(env);
  if (target === 'production') return {configuration: 'production'};
  if (target === 'development') return {configuration: 'development'};

  const raw = env.LMC_PREVIEW_API_URL;
  if (!raw) throw new Error('Set LMC_PREVIEW_API_URL in the Preview build context before building');
  const url = new URL(raw);
  if (url.protocol !== 'https:' ||
      !(url.hostname.endsWith('.ts.net') || url.hostname === STAGING_HOST) ||
      url.username || url.password || url.search || url.hash ||
      !['/api','/api/'].includes(url.pathname)) {
    throw new Error('Preview requires a dedicated HTTPS staging URL ending in /api');
  }
  return {configuration: 'production,preview', apiUrl: url.origin + '/api'};
}

export function buildArguments(target, forwarded = []) {
  // Angular accepts -c, --configuration and grouped short flags. The hosting
  // target alone chooses the configuration; other build options pass through.
  const overridesConfiguration = forwarded.some(arg =>
    /^--(?:no-)?configuration(?:=|$)/.test(arg) || /^-[^-\s=]*c/.test(arg)
  );
  if (overridesConfiguration) {
    throw new Error('Do not pass --configuration or -c: the hosting target selects it');
  }
  return ['build', '--configuration=' + target.configuration, ...forwarded];
}
