import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {buildArguments, resolveBuildTarget} from './build-target.mjs';

describe('Netlify deployment contexts', () => {
  const apiUrl = 'https://vps.example.ts.net:8443/api';
  const previewEnv = {NETLIFY:'true', CONTEXT:'deploy-preview'};

  it('keeps the existing local production build', () => {
    assert.deepEqual(resolveBuildTarget({}), {configuration:'production'});
  });

  it('keeps Netlify production and development separate', () => {
    assert.deepEqual(resolveBuildTarget({NETLIFY:'true', CONTEXT:'production', LMC_PREVIEW_API_URL:apiUrl}), {configuration:'production'});
    assert.deepEqual(resolveBuildTarget({NETLIFY:'true', CONTEXT:'dev'}), {configuration:'development'});
  });

  it('uses staging for hosted preview builds', () => {
    for (const context of ['deploy-preview', 'branch-deploy', 'preview-server']) {
      const env = {NETLIFY:'true', CONTEXT:context};
      assert.throws(() => resolveBuildTarget(env));
      assert.deepEqual(resolveBuildTarget({...env, LMC_PREVIEW_API_URL:apiUrl}), {configuration:'production,preview',apiUrl});
    }
    assert.deepEqual(resolveBuildTarget({NETLIFY_PREVIEW_SERVER:'true',LMC_PREVIEW_API_URL:apiUrl}), {configuration:'production,preview',apiUrl});
  });

  it('refuses production or invalid URLs in preview builds', () => {
    for (const url of ['https://lmc.louiiuol.dev/api','http://staging-lmc.louiiuol.dev/api','https://example.com/api','https://demo.ts.net/api?foo=bar','https://user:pass@demo.ts.net/api','https://demo.ts.net/api#fragment','https://demo.ts.net/other']) {
      assert.throws(() => resolveBuildTarget({...previewEnv, LMC_PREVIEW_API_URL:url}));
    }
  });

  it('accepts a private HTTPS endpoint and normalizes its trailing slash', () => {
    assert.deepEqual(resolveBuildTarget({...previewEnv,LMC_PREVIEW_API_URL:apiUrl+'/'}), {configuration:'production,preview',apiUrl});
    assert.deepEqual(resolveBuildTarget({...previewEnv,LMC_PREVIEW_API_URL:'https://staging-lmc.louiiuol.dev/api'}), {configuration:'production,preview',apiUrl:'https://staging-lmc.louiiuol.dev/api'});
  });

  it('fails closed with an unknown or missing Netlify context', () => {
    assert.throws(() => resolveBuildTarget({NETLIFY:'true'}));
    assert.throws(() => resolveBuildTarget({NETLIFY:'true', CONTEXT:'unknown'}));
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
