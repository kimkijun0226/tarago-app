import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { space, type } from './design';

/** 탭 화면은 큰 제목, 하위 화면은 뒤로가기와 작은 제목을 쓴다. 좌우 여백은 화면 본문에 맞춘다. */
export function AppHeader({
  title,
  onBack,
  backLabel = '뒤로가기',
  disabled = false,
  large = false,
  right,
}: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  disabled?: boolean;
  large?: boolean;
  right?: ReactNode;
}) {
  return (
    <View style={[s.row, large && s.largeRow]}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          disabled={disabled}
          onPress={onBack}
          hitSlop={{ left: space.m, right: space.s }}
          style={s.back}
        >
          <SymbolView
            name={{ ios: 'chevron.left', android: 'arrow_back' }}
            size={20}
            weight="semibold"
            tintColor={type.display.color}
          />
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" numberOfLines={1} style={[large ? type.display : type.strong, s.title]}>
        {title}
      </Text>
      {right}
    </View>
  );
}
const s = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s },
  largeRow: { minHeight: 64 },
  back: { width: 24, height: 48, alignItems: 'flex-start', justifyContent: 'center' },
  title: { flex: 1, minWidth: 0 },
});
