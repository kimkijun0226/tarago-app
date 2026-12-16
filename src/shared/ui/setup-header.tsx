import Animated from 'react-native-reanimated';
import { fadeIn } from './motion';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppHeader } from './app-header';
import { palette, typography } from './tds';

/** 탐색 헤더와 본문의 질문을 분리한다. 단계는 얇은 진행 막대로 보여준다. */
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
    <View style={s.container}>
      <AppHeader
        title={headerTitle}
        titleVisual={<Text style={s.navigationTitle}>{headerTitle}</Text>}
        onBack={onBack}
        disabled={disabled}
        right={right}
      />
      <Animated.View entering={fadeIn} style={s.track} accessibilityLabel={`${current + 1} / 3 단계, ${labels[current]}`}>
        {labels.map((label, index) => (
          <View key={label} style={[s.segment, index <= current && s.complete]} />
        ))}
      </Animated.View>
      <Animated.Text entering={fadeIn} style={s.step}>{labels[current]}</Animated.Text>
      <Animated.Text entering={fadeIn.delay(60)} accessibilityRole="header" style={s.title}>
        {title}
      </Animated.Text>
    </View>
  );
}
const s = StyleSheet.create({
  container: { paddingBottom: 4 },
  navigationTitle: { ...typography.t5, fontWeight: '600', color: palette.grey700 },
  track: { flexDirection: 'row', gap: 4, marginTop: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: palette.grey200 },
  complete: { backgroundColor: palette.blue500 },
  step: { ...typography.t7, fontWeight: '700', color: palette.blue500, marginTop: 20 },
  title: { ...typography.t2, fontWeight: '700', letterSpacing: -0.4, color: palette.grey900, marginTop: 4 },
});
