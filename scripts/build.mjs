import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {writeFileSync, rmSync} from 'node:fs';
import {buildArguments, resolveBuildTarget} from './build-target.mjs';

const target = resolveBuildTarget(process.env);
const args = buildArguments(target, process.argv.slice(2));
const previewFile = new URL('../src/environments/environment.preview.ts', import.meta.url);
if (target.apiUrl) {
  writeFileSync(previewFile, 'export const environment = ' + JSON.stringify({
    production: true,
    hmr: false,
    root_url: target.apiUrl,
  }, null, 2) + ';\n');
}

try {
  const cli = new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url);
  const result = spawnSync(process.execPath, [
    fileURLToPath(cli), ...args,
  ], {stdio: 'inherit'});
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (target.apiUrl) rmSync(previewFile, {force: true});
}
