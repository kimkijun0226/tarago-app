/**
 * QA용 서버. 저장은 메모리에만 하고, 조회는 운영 응답을 한 번만 녹화해 계속 재생한다.
 * 반복 실행해도 공공 API 한도를 쓰지 않으며 운영에 알림을 만들지 않는다.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { apiTarget, audit, clearFavorites, clearLocal } from './audit.mjs';

const UPSTREAM = 'https://api.tarago.cloud';
const PORT = 4010;
const stop = { id: '97838bd5-a084-4e19-9369-d507e0af8550', name: '판교역남편', arsId: '7478', latitude: 37.39385, longitude: 127.1115 };
const base = { stationId: stop.id, days: [1, 2, 3, 4, 5], startTime: '07:00', endTime: '23:30', thresholdMinutes: 10, notificationStages: [10, 5], scheduledEnabled: true, proximityEnabled: false, radius: 200, enabled: true, stop, repeatMinutes: 5 };
const id = (n) => `11111111-1111-4111-8111-11111111111${n}`;
const seed = () => ({
  bus: [
    { ...base, id: id(1), routeId: 'GGB204000051', stationSeq: 91, busNumber: '390' },
    { ...base, id: id(2), routeId: 'GGB241215005', stationSeq: 23, busNumber: '73', days: [0, 1, 2, 3, 4, 5, 6], scheduledEnabled: false, proximityEnabled: true },
    // 예전에 저장한 자정을 넘는 알림도 열고 고칠 수 있어야 한다.
    { ...base, id: id(3), routeId: 'GGB204000181', stationSeq: 15, busNumber: '375', days: [1, 3, 5], startTime: '23:00', endTime: '02:00', enabled: false },
  ],
  subway: [{ id: id(4), stationName: '온수', lineId: '1007', lineName: '7호선', direction: '상행', nextStationName: '천왕', days: [1, 2, 3, 4, 5], startTime: '08:00', endTime: '20:00', thresholdMinutes: 10, notificationStages: [10, 5, 3, 2, 1, 0], enabled: true, scheduledEnabled: true, proximityEnabled: true, radius: 200, latitude: 37.492, longitude: 126.8235 },
    // 급행이 다니는 노선. 일반·급행을 함께 또는 하나만 고르는 시험에 쓴다.
    { id: id(5), stationName: '서울', lineId: '1001', lineName: '1호선', direction: '하행', days: [1, 2, 3, 4, 5], startTime: '07:00', endTime: '09:00', thresholdMinutes: 10, notificationStages: [10, 5], enabled: false, scheduledEnabled: true, proximityEnabled: false }],
});
let state = seed();
let saves = [];
let audits = [];
let misses = [];

/** 녹화 뒤 흐른 시간만큼 응답 안의 시각을 밀어 항상 방금 받은 응답처럼 보이게 한다. */
const shift = (text, recordedAt) => text.replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))"/g, (_, at) => `"${new Date(Date.parse(at) + Date.now() - recordedAt).toISOString()}"`);

async function replay(url) {
  const file = new URL(`./fixtures/${createHash('sha1').update(url).digest('hex').slice(0, 16)}.json`, import.meta.url);
  if (!existsSync(file)) {
    const response = await fetch(UPSTREAM + url);
    const body = await response.text();
    misses.push(url);
    if (!response.ok) return { status: response.status, body };
    writeFileSync(file, JSON.stringify({ url, recordedAt: Date.now(), body }));
  }
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  return { status: 200, body: shift(saved.body, saved.recordedAt) };
}

http.createServer(async (request, response) => {
  let text = '';
  for await (const chunk of request) text += chunk;
  const url = new URL(request.url, 'http://qa');
  const path = url.pathname;
  const send = (body, status = 200) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  const input = text.startsWith('{') ? JSON.parse(text) : {};
  try {
    if (path === '/__qa/reset') { state = url.searchParams.has('empty') ? { bus: [], subway: [] } : seed(); saves = []; return send({}); }
    if (path === '/__qa/target') return send({ target: await apiTarget() });
    if (path === '/__qa/clear-favorites') return send({ removed: await clearFavorites() });
    if (path === '/__qa/clear-local') return send({ result: await clearLocal() });
    if (path === '/__qa/saves') return send({ count: saves.length, last: saves.at(-1) ?? null });
    if (path === '/__qa/report') { const out = { audits, misses }; audits = []; misses = []; return send(out); }
    if (path === '/__qa/audit') {
      const result = { name: url.searchParams.get('name'), issues: await audit(url.searchParams.get('scope')) };
      audits.push(result);
      return send(result);
    }
    if (path === '/alerts/devices') return send({ credential: 'qa' });
    if (path === '/alerts/devices/status') return send({ ready: true, error: null });
    if (path === '/alerts/history') return send({ items: [{ id: '1', transport: 'bus', alertId: id(1), title: '390번 버스 · 판교역남편', body: '9분 후(6개 전)\n21분 후', kind: 'time', sentAt: new Date().toISOString() }], nextCursor: null });
    if (path.startsWith('/alerts/control/')) {
      const alert = [...state.bus, ...state.subway].find((item) => path.endsWith(item.id));
      const until = new Date(Date.now() + 6 * 3600_000).toISOString();
      const pause = input.paused ? { state: 'paused', until, pausedUntil: until } : null;
      alert.notificationControl = pause ? { time: pause, location: pause } : {};
      return send({ alertId: alert.id, notificationControl: alert.notificationControl, pausedToday: Boolean(input.paused) });
    }
    for (const [prefix, key] of [['/subway/alerts', 'subway'], ['/alerts', 'bus']]) {
      if (path === prefix && request.method === 'GET') return send(state[key]);
      if (path === prefix && request.method === 'POST') {
        const alert = { stop, busNumber: '390', ...input, id: crypto.randomUUID() };
        state[key].push(alert); saves.push({ method: 'POST', transport: key, ...input });
        return send(alert);
      }
      const target = path.startsWith(`${prefix}/`) && state[key].find((item) => path === `${prefix}/${item.id}`);
      if (target && request.method === 'PUT') { saves.push({ method: 'PUT', transport: key, ...input }); return send(Object.assign(target, input)); }
      if (target && request.method === 'DELETE') { state[key] = state[key].filter((item) => item !== target); return send({}); }
    }
    if (request.method !== 'GET') return send({});
    const recorded = await replay(request.url);
    return send(recorded.body, recorded.status);
  } catch (error) {
    return send({ message: String(error) }, 502);
  }
}).listen(PORT, () => console.log(`qa server ${PORT}`));
