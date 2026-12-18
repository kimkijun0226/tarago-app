import { SymbolView } from 'expo-symbols';
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { round, space, tone, type } from '@/shared/ui/design';
import { placeIcon } from '@/features/places/model/place-icons';
import type { FavoriteGroup } from '../model/widget-selection';

export type ChipRect = { x: number; y: number; width: number; height: number };

/**
 * 즐겨찾기 폴더를 아이콘과 이름으로 고르는 가로 줄. 목록을 내려도 화면 위에 남는다.
 * 누르면 그 폴더를 보이고, 길게 누르면 이름·아이콘을 고친다. 고른 칸은 배경·글자 색만 바뀐다.
 * 즐겨찾기를 끌어 칸 위에 놓으면 그 폴더로 옮기므로, 칸의 화면 위치를 onRect로 알린다.
 */
export function FavoriteGroupChips({ groups, activeId, dropId, disabled, onSelect, onEdit, onCreate, onRect }: {
  groups: FavoriteGroup[];
  activeId?: string;
  /** 끌고 있는 즐겨찾기가 올라가 있는 폴더. */
  dropId?: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onCreate: () => void;
  onRect: (id: string, rect: ChipRect) => void;
}) {
  const refs = useRef(new Map<string, View>());
  const measure = () => refs.current.forEach((view, id) =>
    view.measureInWindow((x, y, width, height) => onRect(id, { x, y, width, height })));
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={s.bar}
      contentContainerStyle={s.content}
      onLayout={measure}
      onMomentumScrollEnd={measure}
      onScrollEndDrag={measure}
    >
      {groups.map((group) => {
        const on = group.id === activeId;
        const drop = group.id === dropId;
        return (
          <Pressable
            key={group.id}
            ref={(view) => { if (view) refs.current.set(group.id, view); else refs.current.delete(group.id); }}
            onLayout={measure}
            accessibilityRole="tab"
            accessibilityState={{ selected: on, disabled }}
            accessibilityLabel={`${group.title} 폴더, ${group.items.length}개`}
            accessibilityHint="길게 누르면 이름과 아이콘을 바꿀 수 있어요"
            accessibilityActions={[{ name: 'longpress', label: '폴더 고치기' }]}
            onAccessibilityAction={({ nativeEvent }) => { if (nativeEvent.actionName === 'longpress') onEdit(group.id); }}
            disabled={disabled}
            onPress={() => onSelect(group.id)}
            onLongPress={() => onEdit(group.id)}
            style={({ pressed }) => [s.chip, on && s.on, drop && s.drop, pressed && !on && s.pressed]}
          >
            <SymbolView name={placeIcon(group.icon ?? 'pin').name} size={20} tintColor={on ? tone.onAccent : tone.accent} />
            <Text numberOfLines={1} style={[type.strong, s.text, on && s.onText]}>{group.title}</Text>
          </Pressable>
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
  // 테두리 두께는 늘 같고 색만 바뀐다. 끌어 놓을 칸은 파란 테두리로 알린다.
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: round.control, borderWidth: 2, borderColor: 'transparent', backgroundColor: tone.surface },
  on: { backgroundColor: tone.accent },
  drop: { borderColor: tone.accent, backgroundColor: tone.accentWell },
  pressed: { backgroundColor: tone.pressed },
  text: { maxWidth: 160 },
  onText: { color: tone.onAccent },
});
