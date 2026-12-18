import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressMenu } from '@/shared/ui/press-menu';
import { round, space, tone, type } from '@/shared/ui/design';
import { placeIcon } from '@/features/places/model/place-icons';
import type { FavoriteGroup } from '../model/widget-selection';

/**
 * 즐겨찾기 폴더를 아이콘과 이름으로 고르는 가로 줄. 목록을 내려도 화면 위에 남는다.
 * 누르면 그 폴더를 보이고, 길게 누르면 고치기·지우기 메뉴가 열린다. 고른 칸은 배경·글자 색만 바뀐다.
 * 넘치면 옆으로 밀어 보고, 가려진 칸이 남아 있는 동안 오른쪽 끝을 흐리게 하며, 고른 칸은 늘 화면 안으로 옮긴다.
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
  const scroll = useRef<ScrollView>(null);
  const spots = useRef<Record<string, { x: number; width: number }>>({});
  const view = useRef({ offset: 0, width: 0, content: 0 });
  const [more, setMore] = useState(false);
  const measure = (patch: Partial<typeof view.current>) => {
    Object.assign(view.current, patch);
    const { offset, width, content } = view.current;
    setMore(content - offset - width > 4);
  };
  /** 고른 칸이 가려져 있으면 흐린 끝에 걸리지 않을 만큼 안쪽으로 옮긴다. */
  const reveal = (id?: string) => {
    const spot = id ? spots.current[id] : undefined;
    const { offset, width } = view.current;
    if (!spot || !width) return;
    if (spot.x < offset) scroll.current?.scrollTo({ x: Math.max(0, spot.x - space.m), animated: true });
    else if (spot.x + spot.width > offset + width - FADE) scroll.current?.scrollTo({ x: spot.x + spot.width - width + FADE, animated: true });
  };
  useEffect(() => { reveal(activeId); }, [activeId]);
  return (
    <View style={s.bar}>
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.content}
      scrollEventThrottle={32}
      onScroll={(event) => measure({ offset: event.nativeEvent.contentOffset.x })}
      onLayout={(event) => measure({ width: event.nativeEvent.layout.width })}
      onContentSizeChange={(content) => measure({ content })}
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
            onLayout={(event) => {
              const first = !spots.current[group.id];
              spots.current[group.id] = event.nativeEvent.layout;
              if (first && on) reveal(group.id);
            }}
            onPress={() => onSelect(group.id)}
            sections={[[
              { label: '폴더 고치기', icon: { ios: 'pencil', android: 'edit' }, onPress: () => onEdit(group.id) },
              { label: '폴더 지우기', icon: { ios: 'trash', android: 'delete' }, destructive: true, onPress: () => onRemove(group.id) },
            ]]}
            style={({ pressed }) => [s.chip, on && s.on, pressed && !on && s.pressed]}
          >
            <SymbolView name={placeIcon(group.icon ?? 'pin').name} size={16} tintColor={on ? tone.onAccent : tone.accent} />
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
        <SymbolView name={{ ios: 'plus', android: 'add' }} size={16} weight="semibold" tintColor={tone.accent} />
        <Text style={[type.strong, { color: tone.accentText }]}>폴더</Text>
      </Pressable>
    </ScrollView>
      {more ? <View pointerEvents="none" style={s.fade} /> : null}
    </View>
  );
}

const FADE = 32;

const s = StyleSheet.create({
  bar: { flexGrow: 0 },
  // 가려진 폴더가 더 있다는 표시. 바탕색으로 서서히 덮는다.
  fade: { position: 'absolute', top: 0, right: 0, bottom: space.s, width: FADE, experimental_backgroundImage: `linear-gradient(to right, rgba(255,255,255,0), ${tone.page})` },
  content: { paddingHorizontal: space.m, paddingBottom: space.s, gap: space.s },
  // 테두리 두께는 늘 같고 색만 바뀐다.
  // 작은 칸으로 한 줄에 여러 폴더가 보이게 한다.
  chip: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.s, borderRadius: round.control, borderWidth: 2, borderColor: 'transparent', backgroundColor: tone.surface },
  on: { backgroundColor: tone.accent },
  pressed: { backgroundColor: tone.pressed },
  text: { maxWidth: 120 },
  onText: { color: tone.onAccent },
});
