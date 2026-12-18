import * as Haptics from 'expo-haptics';
import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { round, space, tone, type } from './design';

type ChoiceProps = {
  label: string;
  description?: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  /** 하나만 고르면 button, 여러 개를 고르면 checkbox. */
  role?: 'button' | 'checkbox';
};

const touch = (onPress: () => void) => () => {
  void Haptics.selectionAsync().catch(() => undefined);
  onPress();
};

/** 답 하나를 담은 넓은 카드. 선택 전후에 크기와 굵기는 그대로 두고 색만 바꾼다. */
export function ChoiceCard({ label, description, selected = false, disabled, onPress, left, right, accessibilityLabel, role = 'button' }: ChoiceProps & {
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={role === 'checkbox' ? { checked: selected, disabled } : { selected, disabled }}
      disabled={disabled}
      onPress={touch(onPress)}
      style={({ pressed }) => [s.card, pressed && s.pressed, selected && s.selected, disabled && s.disabled]}
    >
      {left}
      <View style={s.text}>
        <Text style={[type.title, selected && s.selectedText]}>{label}</Text>
        {description ? <Text lineBreakStrategyIOS="hangul-word" style={[type.body, selected && s.selectedText]}>{description}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

/** 짧은 값을 여러 개 늘어놓을 때 쓰는 칸. small은 시·분처럼 개수가 많은 값에 쓴다. */
export function ChoiceTile({ label, description, selected = false, disabled, onPress, small = false, accessibilityLabel, role = 'button' }: ChoiceProps & { small?: boolean }) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={role === 'checkbox' ? { checked: selected, disabled } : { selected, disabled }}
      disabled={disabled}
      onPress={touch(onPress)}
      // 작은 화면에서 요일 일곱 칸도 44 이상으로 눌리도록 칸 사이의 절반까지 받는다.
      hitSlop={space.s / 2}
      style={({ pressed }) => [s.tile, small && s.small, pressed && s.pressed, selected && s.selected, disabled && s.disabled]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit style={[small ? type.strong : type.title, s.number, selected && s.selectedText]}>{label}</Text>
      {description ? <Text numberOfLines={1} style={[type.small, selected && s.selectedText]}>{description}</Text> : null}
    </Pressable>
  );
}

/** 칸을 같은 너비로 줄 맞춘다. 마지막 줄이 비어도 너비를 유지한다. */
export function ChoiceGrid({ columns, children }: { columns: number; children: ReactNode }) {
  const items = Children.toArray(children);
  return (
    <View style={s.grid}>
      {Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => (
        <View key={row} style={s.row}>
          {Array.from({ length: columns }, (_, column) => (
            <View key={column} style={s.cell}>{items[row * columns + column]}</View>
          ))}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  card: { minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, borderRadius: round.card, backgroundColor: tone.card },
  text: { flex: 1, minWidth: 0 },
  tile: { minHeight: 72, paddingHorizontal: space.s, alignItems: 'center', justifyContent: 'center', borderRadius: round.control, backgroundColor: tone.card },
  small: { minHeight: 48, paddingHorizontal: 0 },
  number: { fontVariant: ['tabular-nums'] },
  pressed: { backgroundColor: tone.pressed },
  selected: { backgroundColor: tone.accent },
  selectedText: { color: tone.onAccent },
  disabled: { opacity: 0.3 },
  grid: { gap: space.s },
  row: { flexDirection: 'row', gap: space.s },
  cell: { flex: 1 },
});
