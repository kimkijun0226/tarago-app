/** @fileoverview 지도 밖 화면이 공유하는 컴포넌트. 상태 저장이나 데이터 조회는 하지 않는다. */
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { round, space, tone, type } from '../design';
import { palette as p } from './tokens';

export { palette, typography } from './tokens';

const timing = { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };
type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** 화면의 내용을 묶는 카드. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** 아이콘을 담는 배경. 카드 안의 요소이므로 카드보다 덜 둥글다. */
export function IconBadge({ children, color = tone.accentWell }: { children: ReactNode; color?: string }) {
  return <View style={[s.badge, { backgroundColor: color }]}>{children}</View>;
}

const buttonTones = {
  primary: { background: tone.accent, pressed: tone.accentPressed, text: tone.onAccent },
  weak: { background: tone.accentWell, pressed: p.blue100, text: tone.accentText },
  neutral: { background: tone.well, pressed: tone.pressed, text: p.grey800 },
  surface: { background: tone.card, pressed: tone.pressed, text: tone.accentText },
  danger: { background: tone.dangerWell, pressed: '#FFD4D6', text: tone.danger },
} as const;

/** 화면당 하나의 주요 행동은 primary, 나머지는 옅은 색을 쓴다. 로딩 중에도 크기를 유지한다. */
export function Button({ title, onPress, variant = 'primary', icon, busy = false, disabled = false, accessibilityLabel, onLongPress, style }: {
  title: string;
  onPress: () => void;
  variant?: keyof typeof buttonTones;
  icon?: SymbolName;
  busy?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const color = buttonTones[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: pressed ? color.pressed : color.background, opacity: disabled ? 0.4 : 1 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color.text} style={s.buttonLoader} />
      ) : (
        <>
          {icon ? <SymbolView name={icon} size={20} weight="semibold" tintColor={color.text} /> : null}
          <Text numberOfLines={1} style={[type.strong, { color: color.text, flexShrink: 1 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** 주요 행동을 엄지가 닿는 화면 아래에 고정한다. */
export function BottomBar({ children }: { children: ReactNode }) {
  return <View style={s.bottomBar}>{children}</View>;
}

/** 배경 없는 아이콘 버튼. 터치 영역은 48을 유지한다. */
export function IconButton({ name, label, onPress, disabled, color = p.grey800, size = 24 }: {
  name: SymbolName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.iconButton, { backgroundColor: pressed ? tone.pressed : 'transparent', opacity: disabled ? 0.4 : 1 }]}
    >
      <SymbolView name={name} size={size} tintColor={color} />
    </Pressable>
  );
}

/** 왼쪽 아이콘, 제목과 설명, 오른쪽 값·화살표를 갖는 행. */
export function ListRow({ left, title, description, right, arrow, large = false, onPress, disabled, accessibilityLabel, style }: {
  left?: ReactNode;
  title: string;
  description?: string;
  right?: ReactNode;
  arrow?: boolean;
  /** 화면의 주된 선택지일 때 제목을 한 단계 키운다. */
  large?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [s.row, { opacity: disabled ? 0.4 : 1 }, style, pressed && { backgroundColor: tone.pressed }]}
    >
      {left}
      <View style={{ flex: 1 }}>
        <Text style={large ? type.title : type.strong}>{title}</Text>
        {description ? <Text style={type.body}>{description}</Text> : null}
      </View>
      {right}
      {arrow ? <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} weight="semibold" tintColor={tone.muted} /> : null}
    </Pressable>
  );
}

/** 여러 값 중 하나를 고르는 조작부. 트랙 16, 안쪽 여백 8, 선택 표시 8로 모서리 중심이 일치한다. */
export function SegmentedControl<T extends string | number>({ options, value, onChange, disabled }: {
  options: readonly { value: T; label: string; icon?: (color: string) => ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const index = Math.max(0, selectedIndex);
  const item = width ? (width - space.m) / options.length : 0;
  const x = useSharedValue(0);
  useEffect(() => { x.set(withTiming(index * item, timing)); }, [index, item, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[s.track, { backgroundColor: p.grey200, opacity: disabled ? 0.5 : 1 }]}
    >
      {item > 0 && selectedIndex >= 0 && <Animated.View style={[s.thumb, { width: item }, thumb]} />}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            hitSlop={{ top: space.s, bottom: space.s }}
            style={s.segment}
          >
            {option.icon?.(selected ? tone.accent : p.grey500)}
            <Text numberOfLines={1} style={[type.strong, { color: selected ? p.grey900 : p.grey600 }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Switch({ value, onChange, disabled, label, color = tone.accent, onLongPress }: {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
  color?: string;
  onLongPress?: () => void;
}) {
  const progress = useSharedValue(value ? 1 : 0);
  useEffect(() => { progress.set(withTiming(value ? 1 : 0, timing)); }, [value, progress]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * 20 }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onLongPress={onLongPress}
      delayLongPress={300}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => undefined);
        onChange(!value);
      }}
      hitSlop={space.s}
      style={[s.switch, { backgroundColor: value ? color : p.grey300, opacity: disabled ? 0.5 : 1 }]}
    >
      <Animated.View style={[s.knob, thumb]} />
    </Pressable>
  );
}

/** 결과가 없는 화면의 그림·설명·다음 행동. */
export function Result({ image, title, description, action, onPress, accessibilityLabel }: {
  image: ReactNode;
  title: string;
  description: string;
  action?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <View style={s.result}>
      {image}
      <View style={s.resultText}>
        <Text style={[type.title, s.center]}>{title}</Text>
        <Text style={[type.body, s.center]}>{description}</Text>
      </View>
      {action && onPress ? (
        <Button title={action} onPress={onPress} accessibilityLabel={accessibilityLabel} style={s.resultAction} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: tone.card, borderRadius: round.card, padding: space.l, gap: space.m },
  badge: { width: 48, height: 48, borderRadius: round.control, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 56, paddingHorizontal: space.m, borderRadius: round.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  buttonLoader: { height: 24 },
  bottomBar: { paddingHorizontal: space.m, paddingVertical: space.s, backgroundColor: tone.page },
  iconButton: { width: 48, height: 48, borderRadius: round.control, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, borderRadius: round.control },
  track: { flexDirection: 'row', padding: space.s, borderRadius: round.control },
  thumb: { position: 'absolute', top: space.s, bottom: space.s, left: space.s, borderRadius: round.inner, backgroundColor: p.white },
  segment: { flex: 1, minHeight: 40, flexDirection: 'row', gap: space.s, alignItems: 'center', justifyContent: 'center' },
  switch: { width: 52, height: 32, borderRadius: 16, padding: 3 },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: p.white },
  result: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.l, paddingHorizontal: space.m, paddingVertical: space.l },
  resultText: { gap: space.s },
  resultAction: { alignSelf: 'stretch' },
  center: { textAlign: 'center' },
});
