import { ArrivalTimeIndicator, useArrivalTimeRefreshing } from '@/shared/ui/arrival-time-entrance';
import { EditWiggle } from '@/shared/ui/edit-wiggle';
import { useCallback, useMemo, useRef, useState } from 'react';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';
import Animated, { FadeOut, useSharedValue, useAnimatedStyle, withTiming, withSpring, ReduceMotion, type AnimatedRef } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { round, space, tone, type } from '@/shared/ui/design';
import { ArrivalRing } from '@/shared/ui/vehicle-icon';
import { IconButton } from '@/shared/ui/tds';
import { nextLabel, splitArrivalTime, TimeText } from '@/shared/ui/arrival-times';
import { useWidgetArrival } from '../model/use-widget-arrival';
import type { WidgetTarget } from '../model/widget-configuration';

type Cell = { id: string; target?: WidgetTarget };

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
  const cells = useMemo<Cell[]>(
    () => [
      ...ordered.map((target) => ({ id: target.id, target })),
      // 추가는 그룹 제목 옆 버튼이 맡고, 빈 그룹에서만 자리를 안내한다.
      ...(ordered.length ? [] : [{ id: 'add' }]),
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
      <View style={{ width }}>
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
                <EditWiggle active={editing} index={index} amplitude={0.5}>
                  <Arrival item={item.target} editing={editing} />
                </EditWiggle>
              </Sortable.Touchable>
            </Sortable.Handle>
            {editing && (
              <View style={s.remove}>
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
              style={({ pressed }) => [s.addRow, pressed && { backgroundColor: tone.pressed }, { opacity: editing ? 0.4 : 1 }]}
            >
              <SymbolView name={{ ios: 'plus', android: 'add' }} size={20} weight="semibold" tintColor={tone.accent} />
              <Text style={[type.strong, { color: tone.accentText }]}>버스·지하철 추가</Text>
            </Pressable>
            </Animated.View>
          </Sortable.Handle>
        )}
      </View>
    ),
    [addMotion, addScale, beginEditing, width, disabled, editing, onOpen, onRemove, onAdd, onCancelEdit, onEdit],
  );
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Sortable.Grid
        data={cells}
        renderItem={renderItem}
        columns={1}
        customHandle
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
/** 저장한 노선 하나. 왼쪽에서 노선을 찾고 오른쪽 끝에서 이번 차와 다음 차의 시간을 읽는다. */
function Arrival({ item, editing }: { item: WidgetTarget; editing: boolean }) {
  const { direction, time, color, remainingSeconds, loading, next } = useWidgetArrival(item);
  const refreshing = useArrivalTimeRefreshing();
  const showLoading = (loading || refreshing) && remainingSeconds === null &&
    (time === '—' || /오류|갱신/.test(time));
  const rough = item.transport === 'bus';
  const first = arrivalText(time, remainingSeconds, rough);
  const second = arrivalText(next.time, next.remainingSeconds, rough);
  const goal = direction.split(' · ').at(-1)?.trim() ?? direction;
  const bound = !goal || /(행|방면|방향|선|순환)$/.test(goal) ? goal : `${goal} 방면`;
  const heading = item.transport === 'subway' && item.expressOnly ? `급행 · ${bound}` : bound;
  const place = item.transport === 'subway' ? `${item.stationName.replace(/역$/, '')}역` : item.stationName;
  const name = item.title.replace(/번$/, '');
  const { lead, value } = splitArrivalTime(first ?? '정보 없음');
  const label = `${item.title} ${item.stationName} ${direction} ${showLoading ? '조회 중' : `${time}, ${nextLabel(second)}`}`;
  return (
    <View style={s.row} accessibilityLabel={label}>
      <ArrivalRing transport={item.transport} color={color} seconds={/^(곧|진입|도착)/.test(value) ? 0 : remainingSeconds} />
      <View style={s.route}>
        <Text style={type.title} numberOfLines={1}>{name}<Text style={type.strong}>  {place}</Text></Text>
        <Text style={type.body} numberOfLines={1}>{heading}</Text>
      </View>
      <View style={[s.times, editing && s.hidden]}>
        {showLoading ? <ArrivalTimeIndicator alignRight /> : (
          <>
            <View style={s.first}>
              {lead ? <Text style={type.small}>{lead}</Text> : null}
              <TimeText>{value}</TimeText>
            </View>
            {first === '운행 종료' ? null : <Text style={s.next} numberOfLines={1}>{nextLabel(second)}</Text>}
          </>
        )}
      </View>
    </View>
  );
}

/** 지도와 같은 문구로 바꾼다. 분 단위로만 아는 버스에는 초를 붙이지 않는다. */
function arrivalText(time: string, seconds: number | null, bus: boolean) {
  if (time === '—') return undefined;
  if (seconds === null) {
    if (time.startsWith('첫차 출발 전')) return `첫차 ${time.match(/\b\d{2}:\d{2}\b/)?.[0] ?? ''}`.trim();
    return /오류|갱신/.test(time) ? '갱신 지연' : time.split('\n')[0];
  }
  const lead = /예상/.test(time) ? '예상 ' : /약/.test(time) ? '약 ' : '';
  if (seconds <= 60) return `${lead}곧 도착`;
  return lead && bus || seconds > 600
    ? `${lead}${Math.ceil(seconds / 60)}분`
    : `${lead}${Math.floor(seconds / 60)}분 ${Math.floor(seconds % 60)}초`;
}

const s = StyleSheet.create({
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.s, borderRadius: round.control },
  route: { flex: 1 },
  times: { minHeight: 56, alignItems: 'flex-end', justifyContent: 'center' },
  first: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  next: { ...type.body, fontVariant: ['tabular-nums'] },
  hidden: { opacity: 0 },
  addRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, borderRadius: round.control },
  remove: { position: 'absolute', top: 12, right: space.s, borderRadius: round.control, backgroundColor: tone.dangerWell },
});
