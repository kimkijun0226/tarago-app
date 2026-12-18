import { Image } from 'expo-image';
import { tone } from './design';
import { lineColor, onLine } from './line-color';
import { palette } from './tds/tokens';

type Transport = 'bus' | 'subway';
type Kind = 'time' | 'location';

/** Material Symbols(Apache 2.0)의 24 크기 그림. 버스는 창 하나, 지하철은 창 둘로 구분된다. */
const SHAPE = {
  bus: 'M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z',
  subway: 'M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6h-5V6h5v5z',
  location: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
} as const;

const shape = (name: keyof typeof SHAPE, x: number, y: number, size: number, color: string) =>
  `<path transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" fill="${color}" d="${SHAPE[name]}"/>`;

function Drawing({ width, height, children }: { width: number; height: number; children: string }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${children}</svg>`;
  return <Image accessible={false} source={{ uri: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` }} style={{ width, height }} contentFit="contain" cachePolicy="memory" />;
}

/** 지도 밖 화면에서 쓰는 버스·지하철 그림. 지도는 기존 TransportIcon을 그대로 쓴다. */
export function VehicleIcon({ transport, size = 24, color }: { transport: Transport; size?: number; color: string }) {
  return <Drawing width={size} height={size}>{shape(transport, size / 2, size / 2, size, color)}</Drawing>;
}

/** 노선 색 원 안의 버스·지하철. 고르는 목록의 앞에 둔다. */
export function VehicleDot({ transport, color, size = 48 }: { transport: Transport; color?: string; size?: number }) {
  const fill = lineColor(color);
  return (
    <Drawing width={size} height={size}>
      {`<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${fill}"/>${shape(transport, size / 2, size / 2 - 0.5, size * 0.52, onLine(fill))}`}
    </Drawing>
  );
}

/** 노선 색 원 안의 버스·지하철과, 오른쪽 아래에 붙는 시계·위치 핀. 두 조건을 모두 쓰면 하나는 위에 둔다. */
export function AlertIcon({ transport, kinds, color, muted = false }: {
  transport: Transport;
  kinds: Kind[];
  color?: string;
  muted?: boolean;
}) {
  const fill = muted ? palette.grey200 : lineColor(color);
  const ink = muted ? palette.grey500 : onLine(fill);
  const mark = muted ? palette.grey500 : palette.grey900;
  const badge = kinds.map((kind, index) => {
    const y = index ? 11 : 41;
    const sign = kind === 'location'
      ? shape('location', 41, y, 14, mark)
      : `<circle cx="41" cy="${y}" r="5.2" fill="none" stroke="${mark}" stroke-width="1.8"/><path d="M41 ${y - 2.6}V${y + 0.2}L42.8 ${y + 1.3}" fill="none" stroke="${mark}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<circle cx="41" cy="${y}" r="11" fill="${tone.card}"/><circle cx="41" cy="${y}" r="9.5" fill="${palette.white}"/>${sign}`;
  }).join('');
  return (
    <Drawing width={52} height={52}>
      {`<circle cx="24" cy="26" r="24" fill="${fill}"/>${shape(transport, 23, 25.5, 25, ink)}${badge}`}
    </Drawing>
  );
}

/** 버스·지하철을 감싼 작은 원. 도착 5분 전부터 노선 색 선이 시계 방향으로 줄어든다. 10초 단위로만 다시 그린다. */
export function ArrivalRing({ transport, color, seconds }: { transport: Transport; color: string; seconds: number | null }) {
  const left = seconds === null ? 0 : Math.min(1, Math.max(0.04, Math.ceil(seconds / 10) / 30));
  const length = 2 * Math.PI * 22.5;
  const tint = lineColor(color);
  return (
    <Drawing width={48} height={48}>
      {`<g fill="none" stroke-width="3" stroke-linecap="round" transform="rotate(-90 24 24)"><circle cx="24" cy="24" r="22.5" stroke="${palette.grey200}"/>${left ? `<circle cx="24" cy="24" r="22.5" stroke="${tint}" stroke-dasharray="${length * left} ${length}" stroke-dashoffset="${-length * (1 - left)}"/>` : ''}</g>${shape(transport, 24, 23.5, 24, tint)}`}
    </Drawing>
  );
}
