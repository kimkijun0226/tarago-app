import { Pressable, StyleSheet, Text } from 'react-native';
import { round, space, tone, type } from '@/shared/ui/design';
import { palette } from '@/shared/ui/tds';

/** 예약은 그대로 두고 오늘 받을 알림만 쉬거나 다시 켠다. 버튼에는 누르면 일어날 일을 적는다. */
export function AlertTodayChoice({ value, disabled, onChange, onLongPress }: {
  value: boolean; disabled: boolean; onChange: (value: boolean) => void; onLongPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`오늘 알림 ${value ? '켜짐, 눌러서 끄기' : '꺼짐, 눌러서 켜기'}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={space.s}
      onLongPress={onLongPress}
      delayLongPress={300}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: pressed ? tone.pressed : value ? tone.well : tone.accentWell, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <Text style={[type.strong, { color: value ? palette.grey700 : tone.accentText }]}>
        {value ? '오늘 끄기' : '오늘 켜기'}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: { minHeight: 32, paddingHorizontal: space.s, borderRadius: round.inner, alignItems: 'center', justifyContent: 'center' },
});
