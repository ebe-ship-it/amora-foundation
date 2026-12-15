import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const bin = resolve(root, 'node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js');
const params = [
  '--headless', '--isolated', '--no-usage-statistics', '--redactNetworkHeaders',
  '--no-fileNavigations', '--no-javascriptEvaluation', '--no-categoryExtensions',
  '--no-categoryExperimentalThirdParty', '--no-categoryExperimentalWebmcp',
  '--allowedUrlPattern=http://127.0.0.1:*/*',
];
if (process.env.AMORA_QA_CHROME) params.push('--executablePath='+process.env.AMORA_QA_CHROME);
// Optional only in a disposable local runner with no real accounts, production keys or signed-in profiles.
if (process.env.AMORA_QA_DISPOSABLE_CONTAINER === 'true') params.push('--chrome-arg=--no-sandbox');
const safeEnv = Object.fromEntries(['PATH','HOME','TMPDIR','TEMP','LANG','LC_ALL','XDG_RUNTIME_DIR','XDG_CACHE_HOME','DISPLAY','NODE_EXTRA_CA_CERTS']
  .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
const runner = spawn(process.execPath, [bin, ...params], { cwd:root, env:safeEnv, stdio:'inherit' });
for (const s of ['SIGINT','SIGTERM']) process.on(s,()=>runner.kill(s));
runner.on('error', error=>{ console.error('AMORA DevTools could not start:',error.message);process.exitCode=1; });
runner.on('exit', (code,signal)=>{process.exitCode=code??(signal?1:0);});
