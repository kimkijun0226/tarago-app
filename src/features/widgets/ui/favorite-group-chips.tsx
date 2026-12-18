import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { PressMenu } from '@/shared/ui/press-menu';
import { round, space, tone, type } from '@/shared/ui/design';
import { placeIcon } from '@/features/places/model/place-icons';
import type { FavoriteGroup } from '../model/widget-selection';

/**
 * 즐겨찾기 폴더를 아이콘과 이름으로 고르는 가로 줄. 목록을 내려도 화면 위에 남는다.
 * 누르면 그 폴더를 보이고, 길게 누르면 고치기·지우기 메뉴가 열린다. 고른 칸은 배경·글자 색만 바뀐다.
 */
export function FavoriteGroupChips({ groups, activeId, disabled, onSelect, onEdit, onRemove, onCreate }: {
  groups: FavoriteGroup[];
  activeId?: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={s.bar}
      contentContainerStyle={s.content}
    >
      {groups.map((group) => {
        const on = group.id === activeId;
        return (
          <PressMenu
            key={group.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on, disabled }}
            accessibilityLabel={`${group.title} 폴더, ${group.items.length}개`}
            accessibilityHint="길게 누르면 고치거나 지울 수 있어요"
            disabled={disabled}
            onPress={() => onSelect(group.id)}
            sections={[[
              { label: '폴더 고치기', icon: { ios: 'pencil', android: 'edit' }, onPress: () => onEdit(group.id) },
              { label: '폴더 지우기', icon: { ios: 'trash', android: 'delete' }, destructive: true, onPress: () => onRemove(group.id) },
            ]]}
            style={({ pressed }) => [s.chip, on && s.on, pressed && !on && s.pressed]}
          >
            <SymbolView name={placeIcon(group.icon ?? 'pin').name} size={20} tintColor={on ? tone.onAccent : tone.accent} />
            <Text numberOfLines={1} style={[type.strong, s.text, on && s.onText]}>{group.title}</Text>
          </PressMenu>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="폴더 만들기"
        disabled={disabled}
        onPress={onCreate}
        style={({ pressed }) => [s.chip, pressed && s.pressed]}
      >
        <SymbolView name={{ ios: 'plus', android: 'add' }} size={20} weight="semibold" tintColor={tone.accent} />
        <Text style={[type.strong, { color: tone.accentText }]}>폴더</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  bar: { flexGrow: 0 },
  content: { paddingHorizontal: space.m, paddingBottom: space.s, gap: space.s },
  // 테두리 두께는 늘 같고 색만 바뀐다.
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: round.control, borderWidth: 2, borderColor: 'transparent', backgroundColor: tone.surface },
  on: { backgroundColor: tone.accent },
  pressed: { backgroundColor: tone.pressed },
  text: { maxWidth: 160 },
  onText: { color: tone.onAccent },
});
