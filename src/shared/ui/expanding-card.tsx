import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useCommonValuesContext, useItemContext } from 'react-native-sortables';
import { round, tone } from './design';

/**
 * 정렬 목록 안에서 높이가 바뀌는 카드. 목록에는 최종 높이를 바로 알려주고, 보이는 카드만 조금씩 늘리거나 줄인다.
 * 목록은 새 높이를 알게 된 순간 아래 카드를 withTiming 기본값으로 옮긴다. 여기서도 같은 순간에 같은 값을 써야 간격이 유지된다.
 * 높이를 조금씩 알려주면 목록이 변화가 멈출 때까지 기다려 아래 카드가 늦게 따라온다.
 */
export function ExpandingCard({ open, details, children }: { open: boolean; details: ReactNode; children: ReactNode }) {
  const [header, setHeader] = useState(0);
  const [extra, setExtra] = useState(0);
  const height = useSharedValue(0);
  const shown = useSharedValue(0);
  const target = header + (open ? extra : 0);
  const shell = useAnimatedStyle(() => (height.get() ? { height: height.get() } : {}));
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const { itemKey } = useItemContext();
  const { containerHeight, itemHeights } = useCommonValuesContext();
  const last = useSharedValue(0);
  useAnimatedReaction(
    // 목록 전체 높이는 아래 카드의 새 위치와 같은 프레임에 정해진다. 카드 높이만 보면 한 프레임 먼저 움직인다.
    () => containerHeight.get(),
    () => {
      const sizes = itemHeights.get();
      const next = typeof sizes === 'object' ? sizes?.[itemKey] : undefined;
      if (!next || next === last.get()) return;
      last.set(next);
      // 목록은 새 위치를 다음 프레임에 그리기 시작한다.
      height.set(height.get() ? withDelay(1, withTiming(next)) : next);
      shown.set(withTiming(open ? 1 : 0));
    },
    [itemKey, open],
  );
  return (
    <View style={header ? { height: target } : undefined}>
      <Animated.View style={[s.card, header ? s.shell : null, shell]}>
        <View onLayout={(event) => setHeader(event.nativeEvent.layout.height)}>{children}</View>
        <Animated.View
          style={[s.details, { top: header }, fade]}
          onLayout={(event) => setExtra(event.nativeEvent.layout.height)}
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        >
          {details}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: round.card, backgroundColor: tone.surface, overflow: 'hidden' },
  shell: { position: 'absolute', top: 0, left: 0, right: 0 },
  details: { position: 'absolute', left: 0, right: 0 },
});
