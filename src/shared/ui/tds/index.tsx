/** @fileoverview TDS 규칙을 따르는 앱 공용 컴포넌트. 상태 저장이나 데이터 조회는 하지 않는다. */
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useEffect, useState } from 'react';
import { palette as p, typography as type } from './tokens';

export { palette, typography } from './tokens';

const timing = { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };

/** 아이콘을 담는 둥근 배경. 목록의 왼쪽 자리에 둔다. */
export function IconBadge({ children }: { children: ReactNode }) {
  return (
    <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: p.blue50, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}

/** 왼쪽 아이콘, 두 줄 설명, 오른쪽 값·화살표를 갖는 TDS ListRow. */
export function ListRow({ left, title, description, right, arrow, onPress, disabled, accessibilityLabel, style }: {
  left?: ReactNode;
  title: string;
  description?: string;
  right?: ReactNode;
  arrow?: boolean;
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
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 16, borderRadius: 16,
          backgroundColor: pressed ? p.grey100 : 'transparent', opacity: disabled ? 0.4 : 1 },
        style,
      ]}
    >
      {left}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[type.t5, { color: p.grey800, fontWeight: '700' }]}>{title}</Text>
        {description ? <Text style={[type.t7, { color: p.grey600 }]}>{description}</Text> : null}
      </View>
      {right}
      {arrow ? <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} weight="semibold" tintColor={p.grey400} /> : null}
    </Pressable>
  );
}

/** 여러 값 중 하나를 고르는 TDS SegmentedControl. 선택 배경이 미끄러져 이동한다. */
export function SegmentedControl<T extends string | number>({ options, value, onChange, disabled, inverted = false }: {
  options: readonly { value: T; label: string; icon?: (color: string) => ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** 회색 화면 위에서는 흰 카드와 구분되도록 트랙을 한 단계 진하게 쓴다. */
  inverted?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const index = Math.max(0, selectedIndex);
  const item = width ? (width - 8) / options.length : 0;
  const x = useSharedValue(0);
  useEffect(() => { x.set(withTiming(index * item, timing)); }, [index, item, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: inverted ? p.grey200 : p.grey100, opacity: disabled ? 0.5 : 1 }}
    >
      {item > 0 && selectedIndex >= 0 && (
        <Animated.View style={[{ position: 'absolute', top: 4, bottom: 4, left: 4, width: item, borderRadius: 12, backgroundColor: p.white,
          boxShadow: '0px 1px 4px rgba(25, 31, 40, 0.08)' }, thumb]} />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        const color = selected ? p.grey900 : p.grey600;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={{ flex: 1, minHeight: 40, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}
          >
            {option.icon?.(selected ? p.blue500 : p.grey500)}
            <Text style={[type.t6, { color, fontWeight: '700' }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** TDS Switch. */
export function Switch({ value, onChange, disabled, label, color = p.blue500, compact = false, onLongPress }: {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
  color?: string;
  compact?: boolean;
  onLongPress?: () => void;
}) {
  const width = compact ? 44 : 52;
  const height = compact ? 26 : 32;
  const knob = height - 6;
  const progress = useSharedValue(value ? 1 : 0);
  useEffect(() => { progress.set(withTiming(value ? 1 : 0, timing)); }, [value, progress]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * (width - knob - 6) }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onLongPress={onLongPress}
      delayLongPress={300}
      onPress={() => onChange(!value)}
      hitSlop={10}
      style={{ width, height, borderRadius: height / 2, padding: 3, backgroundColor: value ? color : p.grey300, opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View style={[{ width: knob, height: knob, borderRadius: knob / 2, backgroundColor: p.white,
        boxShadow: '0px 2px 4px rgba(25, 31, 40, 0.16)' }, thumb]} />
    </Pressable>
  );
}

/** 결과가 없는 화면의 그림·설명·다음 행동. */
export function Result({ image, title, description, action, onPress, accessibilityLabel }: {
  image: ReactNode;
  title: string;
  description: string;
  action: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingTop: 56, paddingBottom: 24 }}>
      {image}
      <Text style={[type.t4, { color: p.grey900, fontWeight: '700', textAlign: 'center', marginTop: 16 }]}>{title}</Text>
      <Text style={[type.t6, { color: p.grey600, textAlign: 'center' }]}>{description}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => ({ marginTop: 16, minHeight: 48, paddingHorizontal: 24, borderRadius: 14, justifyContent: 'center',
          backgroundColor: pressed ? p.blue100 : p.blue50 })}
      >
        <Text style={[type.t5, { color: p.blue600, fontWeight: '700' }]}>{action}</Text>
      </Pressable>
    </View>
  );
}
