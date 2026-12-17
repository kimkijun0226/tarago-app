import { StyleSheet, Text, View } from 'react-native';
import { round, space, type } from './design';
import { palette } from './tds/tokens';

/** 노란색·연회색 노선에서도 글자가 읽히도록 바탕 밝기에 따라 글자색을 고른다. */
function readableText(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? palette.grey900 : palette.white;
}

/** 노선 색으로 채운 번호·호선 이름표. 폭이 같아 목록에서 장소의 시작선이 맞는다. 버스는 각지고 지하철은 둥글다. */
export function RouteBadge({ transport, name, color, muted = false }: {
  transport: 'bus' | 'subway';
  name: string;
  color?: string;
  muted?: boolean;
}) {
  const fill = muted ? palette.grey300 : color && /^#[0-9a-f]{6}$/i.test(color) ? color : palette.grey600;
  // '수인분당선'처럼 긴 이름은 끝의 '선'을 빼도 구별된다. '7호선'은 그대로 둔다.
  const label = transport === 'subway' && !/\d/.test(name) && name.length > 4 ? name.replace(/선$/, '') : name;
  return (
    <View style={[s.badge, transport === 'subway' && s.subway, { backgroundColor: fill }]}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[type.strong, s.label, { color: muted ? palette.grey700 : readableText(fill) }]}
      >
        {label}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  badge: { width: 80, minHeight: 32, paddingHorizontal: space.s, alignItems: 'center', justifyContent: 'center', borderRadius: round.inner },
  subway: { borderRadius: round.control },
  label: { fontWeight: '700' },
});
