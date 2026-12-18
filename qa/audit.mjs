/** 화면에 그려진 요소를 개발 연결로 직접 재서 디자인 기준(docs/design-system.md)과 비교한다. */
import { createRequire } from 'node:module';

const WebSocket = createRequire(import.meta.url)('ws');
const METRO = 'http://localhost:8081';

/** 앱 안에서 실행된다. 이름이 scope인 컴포넌트 아래만 검사해 뒤에 깔린 화면을 제외한다. */
function measure(scope) {
  const hook = globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  let root = null;
  const find = (node) => {
    for (; node; node = node.sibling) {
      const type = node.type;
      if (type && (type.displayName === scope || type.name === scope)) root = node;
      find(node.child);
    }
  };
  for (const renderer of hook.renderers.keys()) for (const r of hook.getFiberRoots(renderer)) find(r.current);
  if (!root) return { missing: true };
  const flat = (style) => Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : style && typeof style === 'object' ? style : {};
  const rect = (node) => {
    const instance = node.stateNode?.canonical?.publicInstance;
    try { const b = instance?.getBoundingClientRect?.(); return b && { x: b.x, y: b.y, w: b.width, h: b.height }; } catch { return null; }
  };
  const text = (node) => {
    let out = '';
    const walk = (n) => { for (; n; n = n.sibling) { if (n.tag === 6) out += n.memoizedProps; else if (!n.child && typeof n.memoizedProps?.children === 'string') out += n.memoizedProps.children; walk(n.child); } };
    if (typeof node.memoizedProps?.children === 'string') return node.memoizedProps.children;
    walk(node.child);
    return out;
  };
  const items = [];
  const walk = (node, parent, inText) => {
    for (; node; node = node.sibling) {
      const props = node.memoizedProps ?? {};
      if (props.accessibilityElementsHidden === true) continue;
      const component = node.type?.displayName ?? node.type?.name;
      // 시트 라이브러리의 손잡이·배경과 스위치 안쪽 부품은 간격 기준의 대상이 아니다.
      if (/^BottomSheetHandle|^SheetBackground/.test(component ?? '')) continue;
      let next = parent;
      let nested = inText;
      if (node.tag === 5) {
        const isText = /Text|Paragraph/.test(node.type) && !/Input/.test(node.type);
        const style = flat(props.style);
        items.push({ parent, type: node.type, isText: isText && !inText, box: rect(node), text: isText ? text(node) : '', label: props.accessibilityLabel, role: props.accessibilityRole ?? props.role, hit: props.hitSlop,
          style: { fontSize: style.fontSize, background: style.backgroundColor, color: style.color, radius: style.borderRadius, gap: style.gap, padding: style.padding, paddingHorizontal: style.paddingHorizontal, paddingVertical: style.paddingVertical, opacity: style.opacity } });
        next = items.length - 1;
        nested = nested || isText;
      }
      if (props.accessibilityRole !== 'switch' || node.tag !== 5) walk(node.child, next, nested);
    }
  };
  walk(root.child, -1, false);
  return { items, screen: [...__r.getModules().values()].map((m) => m.isInitialized && m.publicModule.exports?.default)
    // get만 보고 부르면 axios까지 호출돼 없는 주소로 요청이 나간다. Dimensions만 고른다.
    .find((m) => typeof m?.get === 'function' && typeof m.set === 'function' && typeof m.addEventListener === 'function' && !m.request)?.get('window') };
}

const FONT_SIZES = [13, 16, 20, 26, 28];
const SPACES = [0, 8, 16, 24];
const RADII = [0, 2, 8, 16, 24];

/** 앱 안에서 식을 실행하고 값을 돌려받는다. */
async function evaluate(expression) {
  const targets = await (await fetch(`${METRO}/json/list`)).json();
  const socket = new WebSocket(targets.at(-1).webSocketDebuggerUrl, { perMessageDeflate: false, headers: { Origin: METRO } });
  await new Promise((resolve, reject) => { socket.on('open', resolve); socket.on('error', reject); });
  const value = await new Promise((resolve) => {
    socket.on('message', (raw) => { const data = JSON.parse(raw); if (data.id === 1) resolve(data.result?.result?.value ?? JSON.stringify(data)); });
    socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, awaitPromise: true, expression } }));
  });
  socket.close();
  return value;
}

/** 이전 실행에서 추가한 항목 때문에 시험이 저절로 통과하지 않도록 첫 그룹을 비운다. */
export const clearFavorites = () => evaluate(`(() => {
  for (const [, module] of __r.getModules()) {
    const store = module.isInitialized && module.publicModule.exports?.useWidgetSelection;
    if (!store) continue;
    const [first] = store.getState().groups;
    store.getState().activateGroup(first.id);
    (async () => { for (const item of first.items) await store.getState().remove(item.id, first.id); })();
    return first.items.length;
  }
  return 'store not found';
})()`);

/** 이전 실행이 이 기기에 남긴 알림 이름과 내 장소를 지운다. 이름이 남으면 다른 시나리오의 버튼 이름이 바뀐다. */
export async function clearLocal() {
  // 앱의 Promise는 개발 연결의 awaitPromise로 기다릴 수 없어, 결과를 전역에 남기고 확인한다.
  const started = await evaluate(`(() => {
    let names, places;
    for (const [, module] of __r.getModules()) {
      if (!module.isInitialized) continue;
      names = names || module.publicModule.exports?.useAlertNames;
      places = places || module.publicModule.exports?.useSavedPlaces;
    }
    if (!names || !places) return 'store not found';
    globalThis.__qaLocal = 'pending';
    (async () => {
      await names.getState().initialize();
      await places.getState().initialize();
      for (const key of Object.keys(names.getState().names)) {
        const [transport, id] = key.split(':');
        await names.getState().setName(transport, id, undefined);
      }
      for (const place of places.getState().places) await places.getState().remove(place.id);
    })().then(() => { globalThis.__qaLocal = 'ok'; }, (error) => { globalThis.__qaLocal = String(error); });
    return 'started';
  })()`);
  if (started !== 'started') return started;
  for (let wait = 0; wait < 50; wait++) {
    const state = await evaluate('globalThis.__qaLocal');
    if (state !== 'pending') return state;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return 'timeout';
}

/** 앱이 실제로 쓰는 서버 주소. 운영이면 시나리오가 저장하기 전에 멈춘다. */
export const apiTarget = () => evaluate(`(() => {
  for (const [, module] of __r.getModules()) {
    const client = module.isInitialized && module.publicModule.exports?.apiClient;
    if (client) return String(client.defaults.baseURL);
  }
  return 'unknown';
})()`);

export async function audit(scope) {
  const value = await evaluate(`JSON.stringify((${measure})(${JSON.stringify(scope)}))`);
  const result = JSON.parse(value);
  if (result.missing || !result.items?.length) return [`화면 ${scope}를 찾지 못함`];
  const { items } = result;
  const screen = { w: result.screen?.width ?? 402 };
  const issues = new Set();
  const name = (item) => `"${(item.label || item.text || item.type).slice(0, 30)}"`;
  for (const item of items) {
    const { box, style } = item;
    if (item.role === 'switch') style.padding = undefined;
    if (item.isText && style.fontSize && !FONT_SIZES.includes(style.fontSize)) issues.add(`글자 크기 ${style.fontSize}: ${name(item)}`);
    for (const key of ['gap', 'padding', 'paddingHorizontal', 'paddingVertical'])
      if (typeof style[key] === 'number' && !SPACES.includes(style[key])) issues.add(`${key} ${style[key]}: ${name(item)}`);
    // 완전한 원(지름의 절반)은 디자인 기준에서 원형을 유지하는 요소라 제외한다.
    const circle = item.box && Math.abs(style.radius - Math.min(item.box.w, item.box.h) / 2) < 1;
    if (typeof style.radius === 'number' && !RADII.includes(style.radius) && style.radius < 100 && item.role !== 'switch' && !circle) issues.add(`모서리 ${style.radius}: ${name(item)}`);
    if (!box || !box.w || !box.h) continue;
    if (box.x < -1 || box.x + box.w > screen.w + 1) issues.add(`화면 밖으로 나감 x=${Math.round(box.x)} w=${Math.round(box.w)}: ${name(item)}`);
    if (['button', 'checkbox', 'switch', 'radio'].includes(item.role)) {
      const slop = typeof item.hit === 'number' ? { top: item.hit, bottom: item.hit, left: item.hit, right: item.hit } : (item.hit ?? {});
      const w = box.w + (slop.left ?? 0) + (slop.right ?? 0);
      const h = box.h + (slop.top ?? 0) + (slop.bottom ?? 0);
      if (w < 44 || h < 44) issues.add(`터치 영역 ${Math.round(w)}x${Math.round(h)}: ${name(item)}`);
      const own = item.label || items.some((child, index) => child.text && ancestors(items, index).includes(items.indexOf(item)));
      if (!own) issues.add(`읽어줄 이름이 없는 버튼 (${Math.round(box.x)},${Math.round(box.y)})`);
    }
    if (item.isText && item.parent >= 0) {
      const outer = items[item.parent].box;
      if (outer?.w && (box.x < outer.x - 1 || box.x + box.w > outer.x + outer.w + 1)) issues.add(`글자가 칸보다 넓음: ${name(item)}`);
    }
  }
  // 같은 칸 안의 글자끼리 겹치는지 본다.
  const texts = items.filter((item) => item.isText && item.box?.w);
  for (let a = 0; a < texts.length; a++)
    for (let b = a + 1; b < texts.length; b++) {
      if (texts[a].parent !== texts[b].parent) continue;
      const [p, q] = [texts[a].box, texts[b].box];
      if (Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 1 && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > 1) issues.add(`글자 겹침: ${name(texts[a])} / ${name(texts[b])}`);
    }
  return [...issues];
}

function ancestors(items, index) {
  const out = [];
  for (let at = items[index].parent; at >= 0; at = items[at].parent) out.push(at);
  return out;
}
