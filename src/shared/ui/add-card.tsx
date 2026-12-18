import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { round, space, tone, type } from './design';

/** 목록 끝에 같은 크기의 흰 카드로 두는 추가 버튼. 헤더의 + 버튼을 대신한다. */
export function AddCard({ label, onPress, disabled = false, tile = false }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** 두 칸 타일 목록에서는 세로로 쌓는다. */
  tile?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.card, tile && s.tile, pressed && s.pressed, disabled && s.disabled]}
    >
      <View style={[s.icon, !tile && s.smallIcon]}>
        <SymbolView name={{ ios: 'plus', android: 'add' }} size={tile ? 24 : 20} tintColor={tone.accent} />
      </View>
      <Text style={[type.strong, s.label]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.m, borderRadius: round.card, backgroundColor: tone.surface },
  tile: { flexDirection: 'column', alignItems: 'flex-start' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: tone.accentWell },
  smallIcon: { width: 32, height: 32, borderRadius: 16 },
  label: { color: tone.accent },
});
