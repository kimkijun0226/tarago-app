import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { round, space, tone, type } from '@/shared/ui/design';
import { ChoiceGrid, ChoiceTile } from '@/shared/ui/choice';
import { SetupPage } from '@/shared/ui/setup-pager';
import { BottomBar, Button } from '@/shared/ui/tds';

const DAY = 24 * 60;
const STEP = 10;
const KNOB = 32;
const PRESETS = [
  { label: '출근', start: '07:00', end: '09:00' },
  { label: '퇴근', start: '18:00', end: '20:00' },
  { label: '하루 종일', start: '00:00', end: '23:59' },
];
const TICKS = [
  { minute: 0, label: '자정' },
  { minute: 360, label: '오전 6시' },
  { minute: 720, label: '정오' },
  { minute: 1080, label: '오후 6시' },
  { minute: DAY, label: '자정' },
];

const two = (value: number) => String(value).padStart(2, '0');
const toMinutes = (time: string) => (time === '23:59' ? DAY : Number(time.slice(0, 2)) * 60 + Number(time.slice(3)));
/** 24:00은 서버가 받는 하루 끝 23:59로 저장한다. */
const toTime = (minutes: number) => (minutes >= DAY ? '23:59' : `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`);

/** 13:05 → 오후 1:05, 하루 끝은 밤 12:00으로 읽는다. */
function spoken(minutes: number) {
  if (minutes >= DAY) return '밤 12:00';
  const hour = Math.floor(minutes / 60);
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${two(minutes % 60)}`;
}

/**
 * 알림을 받을 시간대를 하루 막대 위에서 고른다. 양 끝 손잡이를 끌면 시작·끝이, 파란 구간을 끌면 시간대 전체가 10분 단위로 움직인다.
 * 자주 쓰는 시간대는 위에서 바로 고르면 끝난다.
 */
export function AlertTimeRange({ eyebrow, start, end, answered, disabled, onSelect }: {
  eyebrow: string;
  start: string;
  end: string;
  /** 이미 답한 질문이면 고른 빠른 선택을 표시한다. */
  answered: boolean;
  disabled?: boolean;
  onSelect: (start: string, end: string) => void;
}) {
  const first = toMinutes(start);
  const last = toMinutes(end);
  const [range, setRange] = useState(last > first ? { start: first, end: last } : { start: first, end: DAY });
  const preset = answered ? PRESETS.find((item) => item.start === start && item.end === end) : undefined;
  return (
    <SetupPage
      eyebrow={eyebrow}
      title="몇 시부터 몇 시까지 받을까요?"
      footer={
        <BottomBar>
          <Button
            title="선택"
            disabled={disabled}
            onPress={() => onSelect(toTime(range.start), toTime(range.end))}
          />
        </BottomBar>
      }
    >
      <ChoiceGrid columns={PRESETS.length}>
        {PRESETS.map((item) => (
          <ChoiceTile
            small
            key={item.label}
            label={item.label}
            description={item.end === '23:59' ? undefined : `${item.start}~${item.end}`}
            selected={preset === item}
            disabled={disabled}
            onPress={() => onSelect(item.start, item.end)}
          />
        ))}
      </ChoiceGrid>
      <View style={s.panel}>
        <View style={s.reading} accessibilityLiveRegion="polite">
          <Text numberOfLines={1} adjustsFontSizeToFit style={[type.display, s.number]}>{spoken(range.start)} ~ {spoken(range.end)}</Text>
        </View>
        <DayRange value={range} disabled={disabled} onChange={setRange} />
      </View>
    </SetupPage>
  );
}

/** 하루를 가로 막대로 놓고 두 손잡이로 시간대를 고른다. */
function DayRange({ value, disabled, onChange }: {
  value: { start: number; end: number };
  disabled?: boolean;
  onChange: (value: { start: number; end: number }) => void;
}) {
  const [width, setWidth] = useState(0);
  const start = useSharedValue(value.start);
  const end = useSharedValue(value.end);
  const origin = useSharedValue({ start: value.start, end: value.end });
  const tick = () => { void Haptics.selectionAsync().catch(() => undefined); };
  const emit = (next: { start: number; end: number }) => {
    tick();
    onChange(next);
  };
  const snap = (minutes: number) => {
    'worklet';
    return Math.round(minutes / STEP) * STEP;
  };
  const perPixel = width > 0 ? DAY / width : 0;
  const update = (nextStart: number, nextEnd: number) => {
    'worklet';
    if (nextStart === start.value && nextEnd === end.value) return;
    start.value = nextStart;
    end.value = nextEnd;
    scheduleOnRN(emit, { start: nextStart, end: nextEnd });
  };
  const begin = () => {
    'worklet';
    origin.value = { start: start.value, end: end.value };
  };
  const startPan = Gesture.Pan().enabled(!disabled).minDistance(1).onBegin(begin).onUpdate(({ translationX }) => {
    update(Math.max(0, Math.min(end.value - STEP, snap(origin.value.start + translationX * perPixel))), end.value);
  });
  const endPan = Gesture.Pan().enabled(!disabled).minDistance(1).onBegin(begin).onUpdate(({ translationX }) => {
    update(start.value, Math.min(DAY, Math.max(start.value + STEP, snap(origin.value.end + translationX * perPixel))));
  });
  const movePan = Gesture.Pan().enabled(!disabled).minDistance(1).onBegin(begin).onUpdate(({ translationX }) => {
    const span = origin.value.end - origin.value.start;
    const nextStart = Math.max(0, Math.min(DAY - span, snap(origin.value.start + translationX * perPixel)));
    update(nextStart, nextStart + span);
  });
  const x = (minutes: number) => {
    'worklet';
    return (minutes / DAY) * width;
  };
  const bar = useAnimatedStyle(() => ({ left: x(start.value), width: x(end.value) - x(start.value) }));
  const startKnob = useAnimatedStyle(() => ({ transform: [{ translateX: x(start.value) - KNOB / 2 }] }));
  const endKnob = useAnimatedStyle(() => ({ transform: [{ translateX: x(end.value) - KNOB / 2 }] }));
  const step = (which: 'start' | 'end', delta: number) => {
    const next = which === 'start'
      ? { start: Math.max(0, Math.min(value.end - STEP, value.start + delta)), end: value.end }
      : { start: value.start, end: Math.min(DAY, Math.max(value.start + STEP, value.end + delta)) };
    start.set(next.start);
    end.set(next.end);
    onChange(next);
  };
  const knob = (which: 'start' | 'end') => ({
    accessible: true,
    accessibilityRole: 'adjustable' as const,
    accessibilityLabel: which === 'start' ? '시작 시간' : '끝 시간',
    accessibilityValue: { text: spoken(value[which]) },
    accessibilityActions: [{ name: 'increment' as const }, { name: 'decrement' as const }],
    onAccessibilityAction: ({ nativeEvent }: { nativeEvent: { actionName: string } }) =>
      step(which, nativeEvent.actionName === 'increment' ? STEP : -STEP),
  });
  return (
    <View style={s.slider}>
      <View style={s.area} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View style={s.track} />
        {width > 0 && (
          <>
            <GestureDetector gesture={movePan}>
              <Animated.View hitSlop={{ top: 16, bottom: 16 }} style={[s.bar, bar]} />
            </GestureDetector>
            <GestureDetector gesture={startPan}>
              <Animated.View hitSlop={8} style={[s.knob, startKnob]} {...knob('start')} />
            </GestureDetector>
            <GestureDetector gesture={endPan}>
              <Animated.View hitSlop={8} style={[s.knob, endKnob]} {...knob('end')} />
            </GestureDetector>
          </>
        )}
      </View>
      <View style={s.ticks}>
        {TICKS.map((item) => (
          <Text
            key={item.minute}
            style={[type.small, s.tick, width > 0 && { left: (item.minute / DAY) * width - 32 }]}
          >
            {item.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { gap: space.l, padding: space.m, paddingBottom: space.l, borderRadius: round.card, backgroundColor: tone.card },
  reading: { gap: space.s },
  number: { fontVariant: ['tabular-nums'] },
  slider: { gap: space.s, paddingHorizontal: KNOB / 2 },
  area: { height: KNOB, justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: tone.pressed },
  bar: { position: 'absolute', height: 8, borderRadius: 4, backgroundColor: tone.accent },
  knob: {
    position: 'absolute',
    left: 0,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    borderWidth: 2,
    borderColor: tone.accent,
    backgroundColor: tone.surface,
  },
  ticks: { height: 20 },
  tick: { position: 'absolute', width: 64, textAlign: 'center' },
});
