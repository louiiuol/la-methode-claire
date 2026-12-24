import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {resolveBuildTarget} from './build-target.mjs';

describe('Vercel API target', () => {
  it('keeps existing production and local development configurations', () => {
    assert.deepEqual(resolveBuildTarget({}), {configuration: 'production'});
    assert.deepEqual(resolveBuildTarget({VERCEL_ENV:'production', LMC_PREVIEW_API_URL:'https://demo.ts.net/api'}), {configuration: 'production'});
    assert.deepEqual(resolveBuildTarget({VERCEL_ENV:'development'}), {configuration:'development'});
  });
  it('requires a separate HTTPS preview API', () => {
    assert.throws(() => resolveBuildTarget({VERCEL_ENV:'preview'}));
    for (const url of ['https://lmc.louiiuol.dev/api','http://staging-lmc.louiiuol.dev/api','https://example.com/api','https://demo.ts.net/api?foo=bar','https://user:pass@demo.ts.net/api']) {
      assert.throws(() => resolveBuildTarget({VERCEL_ENV:'preview',LMC_PREVIEW_API_URL:url}));
    }
  });
  it('supports a private Tailscale HTTPS endpoint with a dedicated port', () => {
    assert.deepEqual(resolveBuildTarget({VERCEL_ENV:'preview',LMC_PREVIEW_API_URL:'https://vps.example.ts.net:8443/api/'}), {configuration:'production,preview',apiUrl:'https://vps.example.ts.net:8443/api'});
    assert.deepEqual(resolveBuildTarget({VERCEL_ENV:'preview',LMC_PREVIEW_API_URL:'https://staging-lmc.louiiuol.dev/api'}), {configuration:'production,preview',apiUrl:'https://staging-lmc.louiiuol.dev/api'});
  });
  it('fails closed if Vercel did not expose the environment', () => {
    assert.throws(() => resolveBuildTarget({VERCEL:'1'}));
    assert.throws(() => resolveBuildTarget({VERCEL_ENV:'unknown'}));
  });
});
