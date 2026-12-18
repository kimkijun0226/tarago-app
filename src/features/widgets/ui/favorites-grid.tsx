import { useArrivalTimeRefreshing } from '@/shared/ui/arrival-time-entrance';
import { useRef, useState } from 'react';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';
import { FadeOut, type AnimatedRef } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MenuLayer, type PressMenuAction } from '@/shared/ui/press-menu';
import { round, space, tone, type } from '@/shared/ui/design';
import { VehicleDot } from '@/shared/ui/vehicle-icon';
import { ArrivalTimes } from '@/shared/ui/arrival-times';
import { useWidgetArrival } from '../model/use-widget-arrival';
import type { WidgetTarget } from '../model/widget-configuration';

type Rect = { x: number; y: number; width: number; height: number };

function feedback(kind: 'move' | 'drop') {
  void (Platform.OS === 'android'
    ? Haptics.performAndroidHapticsAsync(kind === 'move' ? Haptics.AndroidHaptics.Segment_Frequent_Tick : Haptics.AndroidHaptics.Gesture_End)
    : kind === 'move' ? Haptics.selectionAsync() : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
  ).catch((error: unknown) => console.warn('즐겨찾기 진동 실패', error));
}

/**
 * 고른 폴더의 즐겨찾기 목록. 아이폰 홈 화면처럼 길게 누른 채 끌면 순서를 바꾸고,
 * 움직이지 않고 손을 떼면 다른 폴더로 옮기기·삭제 메뉴를 연다.
 */
export function FavoritesGrid({
  items,
  folders,
  onOpen,
  onReorder,
  onRemove,
  onMove,
  disabled,
  scrollableRef,
}: {
  items: WidgetTarget[];
  /** 옮길 수 있는 다른 폴더. */
  folders: { id: string; title: string }[];
  onOpen: (item: WidgetTarget) => void;
  onReorder: (ids: string[]) => Promise<boolean>;
  onRemove: (item: WidgetTarget) => void;
  onMove: (item: WidgetTarget, folderId: string) => void;
  disabled: boolean;
  scrollableRef: AnimatedRef<ScrollView>;
}) {
  const [pendingOrder, setPendingOrder] = useState<{ source: WidgetTarget[]; items: WidgetTarget[] } | null>(null);
  const ordered = pendingOrder?.source === items ? pendingOrder.items : items;
  const [menu, setMenu] = useState<{ item: WidgetTarget; rect: Rect } | null>(null);
  const views = useRef(new Map<string, View>());
  const dragging = useRef(false);
  const suppressTapUntil = useRef(0);
  const lastMoveFeedback = useRef(0);
  /** 끄는 동안 손가락이 처음 자리에서 얼마나 움직였는지. 거의 그대로면 놓을 때 메뉴를 연다. */
  const origin = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const openMenu = (id: string) => {
    const item = items.find((value) => value.id === id);
    const view = views.current.get(id);
    if (!item || !view) return;
    view.measureInWindow((x, y, width, height) => setMenu({ item, rect: { x, y, width, height } }));
  };
  const sections = (item: WidgetTarget): PressMenuAction[][] => [
    folders.map((folder) => ({
      label: `${folder.title}${hasBatchim(folder.title) ? '으로' : '로'} 옮기기`,
      icon: { ios: 'folder', android: 'folder' },
      onPress: () => onMove(item, folder.id),
    })),
    [{ label: '삭제', icon: { ios: 'trash', android: 'delete' }, destructive: true, onPress: () => onRemove(item) }],
  ];

  const renderItem: SortableGridRenderItem<WidgetTarget> = ({ item }) => (
    <View
      ref={(view) => { if (view) views.current.set(item.id, view); else views.current.delete(item.id); }}
      collapsable={false}
      onTouchStart={(event) => event.stopPropagation()}
    >
      <Sortable.Handle>
        <Sortable.Touchable
          gestureMode="simultaneous"
          onTap={() => {
            if (!disabled && !dragging.current && Date.now() > suppressTapUntil.current) onOpen(item);
          }}
          accessible
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          accessibilityActions={[
            { name: 'activate' },
            ...sections(item).flat().map((action) => ({ name: action.label, label: action.label })),
          ]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (disabled) return;
            if (nativeEvent.actionName === 'activate') onOpen(item);
            sections(item).flat().find((action) => action.label === nativeEvent.actionName)?.onPress();
          }}
          accessibilityLabel={`${item.title} ${item.stationName} 상세 보기`}
          accessibilityHint="길게 누른 채 끌면 순서를 바꾸고, 길게 눌렀다 떼면 옮기거나 삭제할 수 있어요"
        >
          <Arrival item={item} />
        </Sortable.Touchable>
      </Sortable.Handle>
    </View>
  );
  return (
    <View>
      <Sortable.Grid
        data={ordered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        columns={1}
        rowGap={space.m}
        customHandle
        strategy="insert"
        scrollableRef={scrollableRef}
        sortEnabled={!disabled}
        dragActivationDelay={300}
        dragActivationFailOffset={8}
        autoScrollEnabled
        autoScrollActivationOffset={88}
        autoScrollMaxOverscroll={0}
        enableActiveItemSnap={false}
        activationAnimationDuration={150}
        dropAnimationDuration={0}
        activeItemScale={1.02}
        activeItemShadowOpacity={0.12}
        inactiveItemOpacity={0.6}
        dimensionsAnimationType="worklet"
        itemsLayoutTransitionMode="all"
        itemExiting={FadeOut.duration(150)}
        onDragStart={() => {
          dragging.current = true;
          origin.current = null;
          moved.current = false;
          lastMoveFeedback.current = Date.now();
          void (Platform.OS === 'android'
            ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)
            : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          ).catch((error: unknown) => console.warn('즐겨찾기 진동 실패', error));
        }}
        onDragMove={({ touchData }) => {
          const point = { x: touchData.absoluteX, y: touchData.absoluteY };
          if (!origin.current) origin.current = point;
          else if (Math.hypot(point.x - origin.current.x, point.y - origin.current.y) > 10) moved.current = true;
        }}
        onOrderChange={() => {
          moved.current = true;
          const now = Date.now();
          if (now - lastMoveFeedback.current >= 80) {
            lastMoveFeedback.current = now;
            feedback('move');
          }
        }}
        onActiveItemDropped={() => {
          suppressTapUntil.current = Date.now() + 400;
          if (moved.current) feedback('drop');
        }}
        onDragEnd={({ data, key }) => {
          dragging.current = false;
          suppressTapUntil.current = Date.now() + 400;
          if (!moved.current) {
            openMenu(key);
            return;
          }
          if (data.some((item, index) => item.id !== items[index]?.id)) {
            setPendingOrder({ source: items, items: data });
            void onReorder(data.map((item) => item.id)).then((saved) => {
              if (!saved) setPendingOrder(null);
            });
          }
        }}
      />
      {menu && (
        <MenuLayer rect={menu.rect} groups={sections(menu.item).filter((group) => group.length)} onClose={() => setMenu(null)}>
          <Arrival item={menu.item} />
        </MenuLayer>
      )}
    </View>
  );
}

/** 마지막 글자에 받침이 있으면 '으로', 없거나 ㄹ 받침이면 '로'를 붙인다. */
function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return false;
  const last = code % 28;
  return last !== 0 && last !== 8;
}
/** 저장한 노선 하나. 알림 카드처럼 위에 노선·정류장, 아래에 이번 차와 다음 차를 '방면 · 시간' 한 줄씩 둔다. */
function Arrival({ item }: { item: WidgetTarget }) {
  const { direction, time, color, remainingSeconds, loading, next } = useWidgetArrival(item);
  const refreshing = useArrivalTimeRefreshing();
  const showLoading = (loading || refreshing) && remainingSeconds === null &&
    (time === '—' || /오류|갱신/.test(time));
  const rough = item.transport === 'bus';
  const first = arrivalText(time, remainingSeconds, rough);
  const second = arrivalText(next.time, next.remainingSeconds, rough);
  const bound = item.transport === 'subway' ? item.directionLabel.replace(/역 방면$/, ' 방면') : busBound(direction);
  // 지하철은 차마다 행선지가 달라 줄마다 그 차의 행선지를, 버스는 같은 방면을 붙인다.
  const label = (value: string) => item.transport === 'subway'
    ? value.split(' · ').map((part) => part.trim()).find((part) => /행$/.test(part)) ?? bound
    : bound;
  const kind = item.transport !== 'subway' ? '' : item.expressOnly ? '급행만' : item.localOnly ? '일반만' : '';
  const place = item.transport === 'subway' ? `${item.stationName.replace(/역$/, '')}역` : item.stationName;
  // 버스 방면은 아래 도착 줄마다 붙으므로 지하철만 방면을 부제로 둔다.
  const sub = item.transport === 'subway' ? [bound, kind].filter(Boolean).join(' · ') : '';
  const name = item.title.replace(/번$/, '');
  return (
    <View style={s.card} accessibilityLabel={`${item.title} ${place} ${sub}`}>
      <View style={s.head}>
        <VehicleDot transport={item.transport} color={color} />
        <View style={s.route}>
          <Text style={type.title} numberOfLines={1}>{name}<Text style={type.strong}>  {place}</Text></Text>
          {sub ? <Text style={type.body} numberOfLines={1}>{sub}</Text> : null}
        </View>
      </View>
      <View>
        <ArrivalTimes
          loading={showLoading}
          rows={[
            { time: first, label: label(direction) },
            { time: second, label: label(next.direction) },
          ]}
        />
      </View>
    </View>
  );
}

/** 버스 방면 문구를 '…방면'으로 맞춘다. */
function busBound(direction: string) {
  const goal = direction.split(' · ').at(-1)?.trim() ?? direction;
  return !goal || /(행|방면|방향|선|순환)$/.test(goal) ? goal : `${goal} 방면`;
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
  // 알림 카드와 같은 흰 카드(모서리 24, 안쪽 16)를 쓴다.
  card: { gap: space.m, padding: space.m, borderRadius: round.card, backgroundColor: tone.surface },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.m },
  route: { flex: 1 },
});
