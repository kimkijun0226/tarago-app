import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { round, space, tone, type } from '@/shared/ui/design';
import { palette } from '@/shared/ui/tds/tokens';

/**
 * 설정 중인 알림이 실제로 어떻게 오는지 보여주는 잠금 화면 알림 모양.
 * 제목·내용은 서버가 보내는 문구 형식을 따르고, 고르는 값에 따라 바로 바뀐다.
 */
export function NotificationPreview({ title, lines }: {
  title: string;
  lines: string[];
}) {
  return (
    <Animated.View layout={LinearTransition.duration(200)} style={s.wrap} accessible accessibilityLabel={`알림 미리보기. ${title}. ${lines.join(', ')}`}>
      <View style={s.banner}>
        <Image source={require('@/assets/brand/tarago-icon.png')} style={s.icon} accessible={false} />
        <View style={s.content}>
          <View style={s.top}>
            <Text style={[type.strong, s.title]} numberOfLines={1}>{title}</Text>
            <Text style={type.small}>지금</Text>
          </View>
          {lines.map((line) => (
            <Text key={line} style={[type.body, s.line]} numberOfLines={1}>{line}</Text>
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { marginHorizontal: space.m, marginBottom: space.s },
  // 잠금 화면 알림처럼 옅은 회색 판에 앱 아이콘·제목·내용 줄을 둔다.
  banner: { flexDirection: 'row', gap: space.s, padding: space.m, borderRadius: round.card, backgroundColor: tone.card },
  icon: { width: 32, height: 32, borderRadius: round.inner },
  content: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  title: { flex: 1, color: palette.grey900 },
  line: { color: palette.grey800 },
});
