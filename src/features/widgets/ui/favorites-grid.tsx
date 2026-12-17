import { ArrivalTimeIndicator, useArrivalTimeRefreshing } from '@/shared/ui/arrival-time-entrance';
import { EditWiggle } from '@/shared/ui/edit-wiggle';
import { useCallback, useMemo, useRef, useState } from 'react';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';
import Animated, { FadeOut, useSharedValue, useAnimatedStyle, withTiming, withSpring, ReduceMotion, type AnimatedRef } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { round, space, tone, type } from '@/shared/ui/design';
import { IconButton } from '@/shared/ui/tds';
import { ArrivalTimes, nextLabel, splitArrivalTime } from '@/shared/ui/arrival-times';
import { RouteIcon } from '@/shared/ui/route-icon';
import { TransportIcon } from '@/shared/ui/transport-icon';
import { Image } from 'expo-image';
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
/** 저장한 노선 하나. 시간을 가장 크게, 노선 색은 아이콘과 원에만 쓴다. */
function Arrival({ item, layout, editing }: { item: WidgetTarget; layout: Layout; editing: boolean }) {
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
  const label = `${item.title} ${item.stationName} ${direction} ${showLoading ? '조회 중' : `${time}, ${nextLabel(second)}`}`;
  if (layout === 'cards') {
    const { lead, value } = splitArrivalTime(first ?? '정보 없음');
    // 원 안에서는 예전처럼 3:54로 써서 숫자를 크게 보여준다.
    const inside = remainingSeconds !== null && remainingSeconds > 60 && /초/.test(value)
      ? `${Math.floor(remainingSeconds / 60)}:${String(Math.floor(remainingSeconds % 60)).padStart(2, '0')}` : value;
    return (
      <View style={s.card} accessibilityLabel={label}>
        <View style={s.ring}>
          <Image source={{ uri: ringImage(color, remainingSeconds) }} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory" accessible={false} />
          <TransportIcon transport={item.transport} size={20} tintColor={color} />
          {showLoading ? <View style={s.ringLoading}><ArrivalTimeIndicator /></View> : (
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[first ? type.time : type.strong, s.ringTime, /^(곧|진입|도착)/.test(value) && { color: tone.danger }]}>{inside}</Text>
          )}
          {!showLoading && lead ? <Text style={type.body}>{lead}</Text> : null}
        </View>
        <Text style={[type.body, s.center]} numberOfLines={1}>{showLoading || first === '운행 종료' ? ' ' : nextLabel(second)}</Text>
        <View style={s.cardText}>
          <Text style={[type.title, s.center]} numberOfLines={1}>{name}</Text>
          <Text style={[type.strong, s.center]} numberOfLines={1}>{place}</Text>
          <Text style={[type.body, s.center]} numberOfLines={1}>{heading}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={s.listRow} accessibilityLabel={label}>
      <RouteIcon transport={item.transport} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={type.title} numberOfLines={1}>{name} <Text style={type.strong}>{place}</Text></Text>
        <Text style={type.body} numberOfLines={1}>{heading}</Text>
      </View>
      <View style={editing && { opacity: 0 }}>
        <ArrivalTimes first={first} next={second} loading={showLoading} />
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

/** 5분 이하부터 노선 색 원이 줄어들어 얼마나 가까운지 보여준다. */
function ringImage(color: string, seconds: number | null) {
  const tint = /^#[0-9a-f]{6}$/i.test(color) ? color : '#2869DB';
  const progress = seconds === null ? 0 : Math.min(1, Math.ceil(seconds / 60) / 5);
  const length = 2 * Math.PI * 46;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><g fill="none" stroke="${tint}" stroke-width="5" stroke-linecap="round" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="46" opacity="0.16"/>${progress > 0 ? `<circle cx="50" cy="50" r="46" stroke-dasharray="${length * progress} ${length}"/>` : ''}</g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const s = StyleSheet.create({
  listRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.s, borderRadius: round.control },
  card: { paddingVertical: space.m, paddingHorizontal: space.s, gap: space.s, alignItems: 'center' },
  cardText: { alignSelf: 'stretch' },
  ring: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  ringTime: { maxWidth: 88, textAlign: 'center' },
  ringLoading: { height: 32, justifyContent: 'center' },
  center: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  addRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, borderRadius: round.control, backgroundColor: tone.well },
  remove: { position: 'absolute', top: space.s, right: space.s, borderRadius: round.control, backgroundColor: tone.dangerWell },
});
