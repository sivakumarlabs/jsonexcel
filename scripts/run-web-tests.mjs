// Runs the web app's unit tests (`ng test --watch=false`) from apps/web.
//
// Node 25+ turns on its own Web Storage, whose `localStorage` is empty unless
// --localstorage-file is given, and it hides the one jsdom provides, so tests
// that use localStorage fail. Vitest starts its workers as new processes, so
// the flag that turns it off has to travel in NODE_OPTIONS. It is added only
// when this Node knows the flag (it exists from Node 22.4).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const FLAG = '--no-experimental-webstorage';
const ng = fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url));

const options = [process.env.NODE_OPTIONS];
if (process.allowedNodeEnvironmentFlags.has('--experimental-webstorage')) options.push(FLAG);

const result = spawnSync(process.execPath, [ng, 'test', '--watch=false', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, NODE_OPTIONS: options.filter(Boolean).join(' ') },
});
process.exit(result.status ?? 1);
