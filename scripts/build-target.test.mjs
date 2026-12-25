import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {buildArguments, resolveBuildTarget} from './build-target.mjs';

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

describe('Netlify deployment contexts', () => {
  const apiUrl = 'https://vps.example.ts.net:8443/api';
  it('uses staging for every Netlify hosted preview', () => {
    for (const context of ['deploy-preview', 'branch-deploy', 'preview-server']) {
      const env = {NETLIFY:'true', CONTEXT:context};
      assert.throws(() => resolveBuildTarget(env));
      assert.throws(() => resolveBuildTarget({...env, LMC_PREVIEW_API_URL:'https://lmc.louiiuol.dev/api'}));
      assert.deepEqual(resolveBuildTarget({...env,LMC_PREVIEW_API_URL:apiUrl}), {configuration:'production,preview',apiUrl});
    }
    assert.deepEqual(resolveBuildTarget({NETLIFY_PREVIEW_SERVER:'true',LMC_PREVIEW_API_URL:apiUrl}), {configuration:'production,preview',apiUrl});
  });
  it('keeps production and Netlify Dev separate', () => {
    assert.deepEqual(resolveBuildTarget({NETLIFY:'true', CONTEXT:'production', LMC_PREVIEW_API_URL:apiUrl}), {configuration:'production'});
    assert.deepEqual(resolveBuildTarget({NETLIFY:'true', CONTEXT:'dev'}), {configuration:'development'});
  });
  it('fails closed with an unknown context or conflicting hosts', () => {
    assert.throws(() => resolveBuildTarget({NETLIFY:'true'}));
    assert.throws(() => resolveBuildTarget({NETLIFY:'true', CONTEXT:'unknown'}));
    assert.throws(() => resolveBuildTarget({NETLIFY:'true', CONTEXT:'deploy-preview',VERCEL_ENV:'production'}));
  });
});

describe('Angular build arguments', () => {
  const target = {configuration: 'production,preview'};
  it('forwards additional build options without losing the selected target', () => {
    assert.deepEqual(buildArguments(target, ['--base-href=/fixture/', '--output-path', 'dist/example']),
      ['build', '--configuration=production,preview', '--base-href=/fixture/', '--output-path', 'dist/example']);
    assert.deepEqual(buildArguments({configuration:'production'}), ['build', '--configuration=production']);
  });
  it('rejects attempts to override the selected configuration', () => {
    for (const args of [['--configuration=production'], ['--configuration', 'production'],
      ['-c', 'production'], ['-c=production'], ['-cproduction'], ['-wc', 'production'],
      ['--no-configuration']]) {
      assert.throws(() => buildArguments(target, args), /hosting target selects it/);
    }
  });
});
