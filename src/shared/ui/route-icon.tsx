import { StyleSheet, View } from 'react-native';
import { round } from './design';
import { palette } from './tds/tokens';
import { TransportIcon } from './transport-icon';

/** 노란색·연회색 노선에서도 그림이 보이도록 바탕 밝기에 따라 흰색과 검정 중에서 고른다. */
function readable(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? palette.grey900 : palette.white;
}

/** 노선 색은 이 아이콘에만 쓴다. 번호·호선명은 항상 옆에 글자로 적는다. */
export function RouteIcon({ transport, color, muted = false }: {
  transport: 'bus' | 'subway';
  color?: string;
  muted?: boolean;
}) {
  const fill = muted ? palette.grey300 : color && /^#[0-9a-f]{6}$/i.test(color) ? color : palette.grey600;
  return (
    <View style={[s.icon, { backgroundColor: fill }]}>
      <TransportIcon transport={transport} size={24} tintColor={muted ? palette.grey600 : readable(fill)} />
    </View>
  );
}

const s = StyleSheet.create({
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: round.control },
});
