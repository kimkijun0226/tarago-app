import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { space, tone, type } from './design';
import { motionIn } from './motion';

type Page = { key: string; index: number; from: number; to: number };

/** 들어올 때의 위치는 마운트할 때 정하고, 나갈 때는 to만 바꿔 같은 화면이 이어서 움직인다. */
function Slide({ page, onGone, children }: { page: Page; onGone: (key: string) => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const { key, from, to } = page;
  const x = useSharedValue(from);
  useEffect(() => {
    x.set(withTiming(to, motionIn, (finished) => {
      if (finished && to !== 0) scheduleOnRN(onGone, key);
    }));
  }, [key, onGone, to, x]);
  const position = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * width }] }));
  return (
    <Animated.View
      pointerEvents={to === 0 ? 'auto' : 'none'}
      accessibilityElementsHidden={to !== 0}
      importantForAccessibility={to === 0 ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, position]}
    >
      {children}
    </Animated.View>
  );
}

/** 질문을 한 화면에 하나씩 보여주고 옆으로 넘긴다. index가 커지면 앞으로, 작아지면 뒤로 움직인다. */
export function SetupPager({ pageKey, index, onBack, children }: {
  pageKey: string;
  index: number;
  /** 오른쪽으로 밀어 이전 질문으로 돌아간다. 첫 화면에서는 넘기지 않는다. */
  onBack?: () => void;
  children: (pageKey: string) => ReactNode;
}) {
  const [pages, setPages] = useState<Page[]>([{ key: pageKey, index, from: 0, to: 0 }]);
  const active = pages[pages.length - 1];
  if (active.key !== pageKey) {
    const direction = index >= active.index ? 1 : -1;
    setPages([{ ...active, to: -direction }, { key: pageKey, index, from: direction, to: 0 }]);
  }
  const [onGone] = useState(() => (key: string) =>
    setPages((current) => current.filter((page) => page.key !== key || page.to === 0)));
  const swipe = useMemo(() => Gesture.Pan()
    .enabled(Boolean(onBack))
    .maxPointers(1)
    .activeOffsetX(24)
    .failOffsetX(-12)
    .failOffsetY([-16, 16])
    .onEnd(({ translationX }, success) => {
      if (success && translationX > 56 && onBack) scheduleOnRN(onBack);
    }), [onBack]);
  return (
    <GestureDetector gesture={swipe}>
      <View collapsable={false} style={s.pager}>
        {pages.map((page) => (
          <Slide key={page.key} page={page} onGone={onGone}>{children(page.key)}</Slide>
        ))}
      </View>
    </GestureDetector>
  );
}

/** 질문 하나와 답. 여러 개를 고르는 질문만 footer에 완료 버튼을 둔다. */
export function SetupPage({ eyebrow, title, description, footer, compact = false, children }: {
  eyebrow?: string;
  title: string;
  description?: string;
  footer?: ReactNode;
  /** 지도 시트처럼 낮은 자리에서는 제목을 한 단계 줄인다. */
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={s.page}>
      <ScrollView
        style={s.page}
        contentContainerStyle={s.content}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.question, compact && s.compact]}>
          {eyebrow ? <Text style={[type.strong, { color: tone.accent }]}>{eyebrow}</Text> : null}
          <Text accessibilityRole="header" lineBreakStrategyIOS="hangul-word" style={compact ? type.title : type.display}>{title}</Text>
          {description ? <Text lineBreakStrategyIOS="hangul-word" style={type.body}>{description}</Text> : null}
        </View>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

const s = StyleSheet.create({
  pager: { flex: 1, minHeight: 0, overflow: 'hidden' },
  page: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: space.m, paddingBottom: space.l, gap: space.s },
  question: { paddingTop: space.m, paddingBottom: space.m },
  compact: { paddingTop: space.s, paddingBottom: space.s },
});
