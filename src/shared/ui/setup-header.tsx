import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppHeader } from './app-header';
import { space, tone, type } from './design';
import { motionIn } from './motion';
import { palette } from './tds';

function Step({ label, fill, current }: { label: string; fill: number; current: boolean }) {
  const progress = useSharedValue(fill);
  useEffect(() => { progress.set(withTiming(fill, motionIn)); }, [fill, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View style={s.step}>
      <View style={s.track}><Animated.View style={[s.fill, bar]} /></View>
      <Text numberOfLines={1} style={[type.small, { color: current ? tone.accent : fill ? palette.grey800 : palette.grey500 }]}>
        {label}
      </Text>
    </View>
  );
}

/** 전체 순서와 지금 단계를 이름으로 보여준다. 한 단계 안에서도 질문에 답할 때마다 막대가 찬다. */
export function SetupSteps({ labels, current, progress = 1 }: {
  labels: readonly string[];
  current: number;
  /** 지금 단계에서 진행한 비율. */
  progress?: number;
}) {
  return (
    <View
      style={s.steps}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${labels.length}단계 중 ${current + 1}단계, ${labels[current]}`}
      accessibilityValue={{ min: 1, max: labels.length, now: current + 1 }}
    >
      {labels.map((label, index) => (
        <Step key={index} label={label} current={index === current} fill={index < current ? 1 : index === current ? progress : 0} />
      ))}
    </View>
  );
}

/** 뒤로가기·지금 설정하는 대상·진행 단계. 질문은 아래에서 넘어가는 화면이 보여준다. */
export function SetupHeader({ title, steps, onBack, disabled, right }: {
  title: string;
  /** 이미 저장한 설정을 고칠 때는 순서가 없으므로 생략한다. */
  steps?: Parameters<typeof SetupSteps>[0];
  onBack: () => void;
  disabled?: boolean;
  right?: ReactNode;
}) {
  return (
    <View style={s.header}>
      <AppHeader title={title} onBack={onBack} disabled={disabled} right={right} />
      {steps ? <SetupSteps {...steps} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: space.m, paddingBottom: space.s },
  steps: { flexDirection: 'row', gap: space.s },
  step: { flex: 1, gap: space.s },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: palette.grey200 },
  fill: { height: 4, borderRadius: 2, backgroundColor: tone.accent },
});
