import { ArrivalTimeIndicator, useArrivalTimeRefreshing } from '@/shared/ui/arrival-time-entrance';
import { EditWiggle } from '@/shared/ui/edit-wiggle';
import { useCallback, useMemo, useRef, useState } from 'react';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';
import Animated, { FadeOut, useSharedValue, useAnimatedStyle, withTiming, withSpring, ReduceMotion, type AnimatedRef } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { round, space, tone, type } from '@/shared/ui/design';
import { IconBadge, IconButton, palette } from '@/shared/ui/tds';
import { TransportIcon } from '@/shared/ui/transport-icon';
import { useWidgetArrival } from '../model/use-widget-arrival';
import type { WidgetTarget } from '../model/widget-configuration';

type Cell = { id: string; target?: WidgetTarget };

/** 목록은 한 줄에 하나, 카드는 두 개씩 보여준다. */
type Layout = 'list' | 'cards';

function feedback(kind: 'lift' | 'move' | 'drop') {
  const task =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(
          kind === 'lift'
            ? Haptics.AndroidHaptics.Long_Press
            : kind === 'move'
              ? Haptics.AndroidHaptics.Segment_Frequent_Tick
              : Haptics.AndroidHaptics.Gesture_End,
        )
      : kind === 'move'
        ? Haptics.selectionAsync()
        : Haptics.impactAsync(
            kind === 'lift'
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light,
          );
  void task.catch((error: unknown) => console.warn('즐겨찾기 진동 실패', error));
}

/** 추가 칸은 고정하고 저장된 시간표만 그룹 안에서 정렬한다. */
export function FavoritesGrid({
  items,
  layout,
  editing,
  onEdit,
  onCancelEdit,
  onAdd,
  onOpen,
  onRemove,
  onReorder,
  disabled,
  scrollableRef,
}: {
  items: WidgetTarget[];
  layout: Layout;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onAdd: () => void;
  onOpen: (item: WidgetTarget) => void;
  onRemove: (item: WidgetTarget) => void;
  onReorder: (ids: string[]) => Promise<boolean>;
  disabled: boolean;
  scrollableRef: AnimatedRef<ScrollView>;
}) {
  const [width, setWidth] = useState(320);
  const [pendingOrder, setPendingOrder] = useState<{
    source: WidgetTarget[];
    items: WidgetTarget[];
  } | null>(null);
  const ordered = pendingOrder?.source === items ? pendingOrder.items : items;
  const dragging = useRef(false);
  const lastLift = useRef(0);
  const suppressTapUntil = useRef(0);
  const lastMoveFeedback = useRef(0);
  const columns = layout === 'cards' ? 2 : 1;
  const columnGap = columns === 2 ? space.s : 0;
  const cellWidth = Math.max(1, (width - columnGap) / columns);
  const cells = useMemo<Cell[]>(
    () => [
      ...ordered.map((target) => ({ id: target.id, target })),
      { id: 'add' },
    ],
    [ordered],
  );
  const addScale = useSharedValue(1);
  const addMotion = useAnimatedStyle(() => ({ transform: [{ scale: addScale.get() }] }));

  const beginEditing = useCallback(() => {
    if (!disabled && !editing && Date.now() - lastLift.current >= 700) {
      lastLift.current = Date.now();
      feedback('lift');
      onEdit();
    }
  }, [disabled, editing, onEdit]);

  const renderItem = useCallback<SortableGridRenderItem<Cell>>(
    ({ item, index }) => (
      <View style={{ width: cellWidth }}>
        {item.target ? (
          <View onTouchStart={(event) => event.stopPropagation()}>
            <Sortable.Handle>
              <Sortable.Touchable
                gestureMode="simultaneous"
                onLongPress={beginEditing}
                onTap={() => {
                  if (!disabled && !editing && !dragging.current && Date.now() > suppressTapUntil.current && item.target)
                    onOpen(item.target);
                }}
                accessible
                accessibilityRole="button"
                accessibilityState={{ disabled }}
                accessibilityActions={editing ? [] : [{ name: 'activate' }, { name: 'edit', label: '즐겨찾기 편집' }]}
                onAccessibilityAction={({ nativeEvent }) => {
                  if (disabled || editing || !item.target) return;
                  if (nativeEvent.actionName === 'activate') onOpen(item.target);
                  if (nativeEvent.actionName === 'edit') onEdit();
                }}
                accessibilityLabel={`${item.target.title} ${item.target.stationName}${editing ? ' 순서 변경' : ' 상세 보기'}`}
                accessibilityHint="길게 누른 채 움직이면 순서를 바꿀 수 있어요"
              >
                <EditWiggle active={editing} index={index} amplitude={layout === 'cards' ? 1 : 0.5}>
                  <Arrival item={item.target} layout={layout} editing={editing} />
                </EditWiggle>
              </Sortable.Touchable>
            </Sortable.Handle>
            {editing && (
              <View style={[s.remove, layout === 'cards' && s.removeCard]}>
                <IconButton
                  name={{ ios: 'trash.fill', android: 'delete' }}
                  label={`${item.target.title} 즐겨찾기 삭제`}
                  color={tone.danger}
                  disabled={disabled}
                  onPress={() => {
                    if (item.target) {
                      feedback('drop');
                      onRemove(item.target);
                    }
                  }}
                />
              </View>
            )}
          </View>
        ) : (
          <Sortable.Handle mode="fixed-order">
            <Animated.View style={addMotion}>
            <Pressable
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={editing ? '즐겨찾기 수정 취소' : '즐겨찾기 추가'}
              onTouchStart={(event) => event.stopPropagation()}
              onPressIn={() => addScale.set(withTiming(0.98, { duration: 200, reduceMotion: ReduceMotion.System }))}
              onPressOut={() => addScale.set(withSpring(1, { damping: 12, stiffness: 320, reduceMotion: ReduceMotion.System }))}
              onPress={editing ? onCancelEdit : onAdd}
              style={({ pressed }) => [layout === 'cards' ? s.addCard : s.listRow, pressed && { backgroundColor: tone.pressed }, { opacity: editing ? 0.4 : 1 }]}
            >
              <IconBadge>
                <SymbolView name={{ ios: 'plus', android: 'add' }} size={20} weight="semibold" tintColor={tone.accent} />
              </IconBadge>
              <Text style={[type.strong, { color: tone.accentText }]}>추가하기</Text>
            </Pressable>
            </Animated.View>
          </Sortable.Handle>
        )}
      </View>
    ),
    [addMotion, addScale, beginEditing, cellWidth, disabled, editing, onOpen, onRemove, onAdd, onCancelEdit, onEdit, layout],
  );
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Sortable.Grid
        data={cells}
        renderItem={renderItem}
        columns={columns}
        customHandle
        rowGap={columns === 2 ? space.s : 0}
        columnGap={columnGap}
        strategy="insert"
        scrollableRef={scrollableRef}
        sortEnabled={!disabled}
        dragActivationDelay={editing ? 0 : 400}
        dragActivationFailOffset={editing ? 24 : 5}
        autoScrollEnabled
        autoScrollActivationOffset={88}
        autoScrollMaxOverscroll={0}
        enableActiveItemSnap={false}
        activationAnimationDuration={100}
        dropAnimationDuration={0}
        activeItemScale={1}
        inactiveItemOpacity={0.85}
        dimensionsAnimationType="worklet"
        itemsLayoutTransitionMode="all"
        itemExiting={FadeOut.duration(150)}
        onDragStart={() => {
          dragging.current = true;
          lastMoveFeedback.current = Date.now();
          beginEditing();
        }}
        onOrderChange={() => {
          const now = Date.now();
          if (now - lastMoveFeedback.current >= 80) {
            lastMoveFeedback.current = now;
            feedback('move');
          }
        }}
        onActiveItemDropped={() => {
          suppressTapUntil.current = Date.now() + 400;
          feedback('drop');
        }}
        onDragEnd={({ data }) => {
          dragging.current = false;
          suppressTapUntil.current = Date.now() + 400;
          const next = data.flatMap((cell) => (cell.target ? [cell.target] : []));
          if (next.some((item, index) => item.id !== items[index]?.id)) {
            setPendingOrder({ source: items, items: next });
            void onReorder(next.map((item) => item.id)).then((saved) => {
              if (!saved) setPendingOrder(null);
            });
          }
        }}
      />
    </View>
  );
}
/** 저장한 노선 하나의 이름·장소·방면과 남은 시간. 시간은 지도와 같은 분·초 형식으로 쓴다. */
function Arrival({ item, layout, editing }: { item: WidgetTarget; layout: Layout; editing: boolean }) {
  const { direction, time, color, remainingSeconds, loading } = useWidgetArrival(item);
  const refreshing = useArrivalTimeRefreshing();
  const showLoading = (loading || refreshing) && remainingSeconds === null &&
    (time === '—' || /오류|갱신/.test(time));
  const title = item.transport === 'subway' && item.expressOnly ? `${item.title} · 급행` : item.title;
  const firstDeparture = time.startsWith('첫차 출발 전') ? time.match(/\b\d{2}:\d{2}\b/)?.[0] : undefined;
  const value = remainingSeconds !== null ? remainingTime(remainingSeconds) :
    firstDeparture ?? (time === '—' ? '정보 없음' : /오류|갱신/.test(time) ? '갱신 지연' : time.split('\n')[0]);
  const caption = remainingSeconds === null ? (firstDeparture ? '첫차' : '') :
    time.includes('배차') ? '배차 예상' : /예상|약/.test(time) ? '예상' : '';
  const goal = direction.split(' · ').at(-1)?.trim() ?? direction;
  const heading = !goal || /(행|방면|방향|선|순환)$/.test(goal) ? goal : `${goal} 방면`;
  const place = item.transport === 'subway' ? `${item.stationName.replace(/역$/, '')}역` : item.stationName;
  const imminent = remainingSeconds === null ? /^곧|^(도착|진입)/.test(value) : remainingSeconds <= 60;
  const known = remainingSeconds !== null || Boolean(firstDeparture) || imminent;
  const timeColor = !known ? palette.grey500 : caption ? palette.grey800 :
    imminent ? tone.danger : tone.accent;
  const arrival = showLoading ? (
    <View pointerEvents="none" style={s.timeLoader}><ArrivalTimeIndicator /></View>
  ) : (
    <>
      <Text style={[known ? type.number : type.strong, { color: timeColor }]} numberOfLines={1}>{value}</Text>
      {caption ? <Text style={type.body} numberOfLines={1}>{caption}</Text> : null}
    </>
  );
  const icon = (
    <IconBadge color={tint(color)}>
      <TransportIcon transport={item.transport} size={24} tintColor={color} />
    </IconBadge>
  );
  const label = `${title} ${item.stationName} ${direction} ${showLoading ? '조회 중' : time}`;
  if (layout === 'cards') return (
    <View style={s.card} accessibilityLabel={label}>
      {icon}
      <View>
        <Text style={type.title} numberOfLines={1}>{title}</Text>
        <Text style={type.body} numberOfLines={1}>{place}</Text>
        <Text style={type.body} numberOfLines={1}>{heading}</Text>
      </View>
      <View style={s.cardTime}>{arrival}</View>
    </View>
  );
  return (
    <View style={s.listRow} accessibilityLabel={label}>
      {icon}
      <View style={{ flex: 1 }}>
        <Text style={type.title} numberOfLines={1}>{title}</Text>
        <Text style={type.body} numberOfLines={2}>{place}</Text>
        <Text style={type.body} numberOfLines={2}>{heading}</Text>
      </View>
      <View style={[s.listTime, editing && { opacity: 0 }]}>{arrival}</View>
    </View>
  );
}

function remainingTime(seconds: number) {
  if (seconds <= 60) return '곧 도착';
  return seconds <= 600 ? `${Math.floor(seconds / 60)}분 ${Math.floor(seconds % 60)}초` : `${Math.ceil(seconds / 60)}분`;
}

/** 노선 색은 유지하고 바탕만 옅게 쓴다. */
function tint(color: string) {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}1F` : tone.accentWell;
}

const s = StyleSheet.create({
  listRow: { minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.s, borderRadius: round.control },
  listTime: { alignItems: 'flex-end' },
  card: { minHeight: 240, padding: space.m, gap: space.m, borderRadius: round.control, backgroundColor: tone.well },
  cardTime: { minHeight: 52 },
  addCard: { minHeight: 240, gap: space.s, alignItems: 'center', justifyContent: 'center', borderRadius: round.control, backgroundColor: tone.well },
  timeLoader: { height: 28, justifyContent: 'center' },
  remove: { position: 'absolute', top: 24, right: space.s, borderRadius: round.control, backgroundColor: tone.dangerWell },
  removeCard: { top: space.m, right: space.m },
});
