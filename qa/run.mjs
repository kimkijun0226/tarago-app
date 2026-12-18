/**
 * 모든 시나리오를 실제 터치로 돌리고 기능·디자인 결과를 모은다.
 *   node qa/run.mjs [이름...]        한 번 실행
 *   node qa/run.mjs --loop 3         연속 3번 모두 통과할 때까지 반복하고, 실패하면 그 자리에서 멈춘다
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
// 프로젝트 안에 쓰면 Metro가 파일 변화를 감지해 앱을 새로 고치므로 바깥에 둔다.
const out = join(tmpdir(), 'tarago-qa');
const args = process.argv.slice(2);
const loop = args.includes('--loop') ? Number(args[args.indexOf('--loop') + 1]) || 3 : 1;
const only = args.filter((arg, index) => arg !== '--loop' && args[index - 1] !== '--loop');
const device = process.env.QA_DEVICE ?? JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'booted', '-j'])).devices;
const udid = typeof device === 'string' ? device : Object.values(device).flat()[0]?.udid;
const flows = readdirSync(`${here}flows`).filter((file) => /^\d/.test(file) && (!only.length || only.some((name) => file.includes(name)))).sort();
const { PNG } = createRequire(import.meta.url)('pngjs');
/** 상태 표시줄과 화면 맨 아래가 그 화면의 바탕(왼쪽 가운데 여백)과 같은 색인지 실제 픽셀로 본다. 지도 화면은 제외한다. */
const MAP = /stop|station|-bus$|line|01-bus|03-direction|-map$|12-pick/;
const strips = (file) => {
  const image = PNG.sync.read(readFileSync(file));
  const at = (x, y) => {
    const index = (Math.floor(y * image.height) * image.width + Math.floor(x * image.width)) * 4;
    return [...image.data.subarray(index, index + 3)];
  };
  const base = at(0.02, 0.5);
  return [[0.3, 0.004, '위'], [0.3, 0.02, '위'], [0.04, 0.995, '아래'], [0.5, 0.998, '아래']].flatMap(([x, y, where]) => {
    const color = at(x, y);
    return color.every((value, index) => Math.abs(value - base[index]) <= 3) ? [] : [`${where} 띠 rgb(${color}), 바탕 rgb(${base})`];
  });
};
const report = async () => (await fetch('http://localhost:4010/__qa/report')).json();

const started = [];
const stop = () => started.forEach((child) => { try { process.kill(-child.pid); } catch { /* 이미 종료됨 */ } });
// .env.local의 운영 주소보다 앞서는 파일로 앱을 QA 서버에 연결하고 끝나면 지운다. 직접 만든 파일이 있으면 건드리지 않는다.
const envFile = join(here, '../.env.development.local');
let ownsEnv = false;
process.on('exit', () => { stop(); if (ownsEnv) rmSync(envFile, { force: true }); });
process.on('SIGTERM', () => process.exit(143));
process.on('SIGINT', () => process.exit(130));
/** 이미 켜져 있으면 그대로 쓰고, 이 실행기가 켠 것만 끝날 때 끈다. */
async function ensure(name, url, command, commandArgs, env = {}) {
  const alive = () => fetch(url).then((response) => response.ok, () => false);
  if (await alive()) return;
  console.log(`${name} 시작`);
  const child = spawn(command, commandArgs, { cwd: join(here, '..'), env: { ...process.env, ...env }, stdio: 'ignore', detached: true });
  started.push(child);
  for (let wait = 0; wait < 60; wait++) {
    if (await alive()) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.error(`${name}을 시작하지 못했습니다.`);
  process.exit(2);
}
if (!udid) { console.error('켜진 iOS 시뮬레이터가 없습니다.'); process.exit(2); }
await ensure('QA 서버', 'http://localhost:4010/__qa/saves', 'node', ['qa/server.mjs']);
if (!existsSync(envFile) && !(await fetch('http://localhost:8081/status').then(() => true, () => false))) {
  writeFileSync(envFile, 'EXPO_PUBLIC_API_BASE_URL=http://localhost:4010\n');
  ownsEnv = true;
}
await ensure('Metro', 'http://localhost:8081/status', 'npx', ['expo', 'start', '--dev-client', '--localhost', '--port', '8081'], {
  REACT_NATIVE_PACKAGER_HOSTNAME: 'localhost',
  NODE_OPTIONS: '--dns-result-order=ipv4first',
});
await report();
for (let round = 1; round <= loop; round++) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const results = [];
  for (const flow of flows) {
    const started = Date.now();
    const attempt = () => spawnSync('maestro', ['--device', udid, 'test', '--test-output-dir', join(out, 'raw'), `flows/${flow}`], { cwd: here, encoding: 'utf8', timeout: 300_000, env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1', MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true' } });
    let run = attempt();
    // 시험 장치가 뜨지 않아 한 단계도 실행하지 못한 경우만 다시 시도한다. 앱에서 난 실패는 그대로 보고한다.
    const blocked = run.status !== 0 && !run.stdout.includes('COMPLETED');
    if (blocked) { console.log(`  (${flow}: 시험 장치가 시작되지 않아 다시 시도)`); run = attempt(); }
    // Maestro가 실행마다 새로 만드는 폴더에서 화면만 꺼내 report에 모은다.
    for (const entry of existsSync(join(out, 'raw')) ? readdirSync(join(out, 'raw'), { recursive: true }) : [])
      if (/takeScreenshot.*\.png$/.test(entry)) cpSync(join(out, 'raw', entry), join(out, entry.split('/').pop()));
    const { audits, misses } = await report();
    for (const item of audits) if (!MAP.test(item.name) && !/custom|keyboard/.test(item.name) && existsSync(join(out, `${item.name}.png`))) item.issues.push(...strips(join(out, `${item.name}.png`)));
    const design = audits.flatMap(({ name, issues }) => issues.map((issue) => `${name}: ${issue}`));
    const failure = run.status === 0 ? null : run.stdout.split('\n').filter((line) => /FAILED|Error|not found|is not|false/.test(line)).slice(0, 4).join(' | ') || `원인 불명: ${(run.stderr || run.stdout || String(run.error)).trim().slice(-300)}`;
    if (failure) spawnSync('xcrun', ['simctl', 'io', udid, 'screenshot', join(out, `FAIL-${flow}.png`)]);
    results.push({ flow, failure, design, misses });
    console.log(`${failure ? '✗' : design.length ? '△' : '✓'} ${flow} ${Math.round((Date.now() - started) / 1000)}s${failure ? `\n    ${failure}` : ''}${design.map((line) => `\n    ${line}`).join('')}${misses.length ? `\n    (새로 녹화 ${misses.length})` : ''}`);
  }
  writeFileSync(join(out, 'result.json'), JSON.stringify(results, null, 2));
  const bad = results.filter((result) => result.failure || result.design.length);
  console.log(`화면: ${out}`);
  console.log(`[${round}/${loop}] ${results.length - bad.length}/${results.length} 통과`);
  if (bad.length) process.exit(1);
}
// 직접 켠 서버가 남아 있으면 스스로 끝나지 않으므로 명시적으로 끝낸다. 정리는 exit 처리에서 한다.
process.exit(0);
