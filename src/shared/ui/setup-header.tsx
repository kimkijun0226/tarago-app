import Animated from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppHeader } from './app-header';
import { space, type } from './design';
import { fadeIn } from './motion';
import { palette } from './tds';

/** 탐색 헤더, 진행 막대, 화면의 질문 순서로 지금 할 일을 보여준다. */
export function SetupHeader({
  title,
  current,
  labels,
  headerTitle,
  onBack,
  disabled,
  right,
}: {
  title: string;
  current: 0 | 1 | 2;
  labels: readonly [string, string, string];
  headerTitle: string;
  onBack: () => void;
  disabled?: boolean;
  right?: ReactNode;
}) {
  return (
    <View>
      <AppHeader title={headerTitle} onBack={onBack} disabled={disabled} right={right} />
      <View
        style={s.track}
        accessibilityRole="progressbar"
        accessibilityLabel={`${current + 1} / 3 단계, ${labels[current]}`}
        accessibilityValue={{ min: 1, max: 3, now: current + 1 }}
      >
        {labels.map((label, index) => (
          <View key={label} style={[s.segment, index <= current && s.complete]} />
        ))}
      </View>
      <Animated.Text entering={fadeIn} accessibilityRole="header" style={s.title}>
        {title}
      </Animated.Text>
    </View>
  );
}
const s = StyleSheet.create({
  track: { flexDirection: 'row', gap: space.s },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: palette.grey200 },
  complete: { backgroundColor: palette.blue500 },
  title: { ...type.display, marginTop: space.l, marginBottom: space.s },
});
