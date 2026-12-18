import { ArrivalTimeRefresh } from '@/shared/ui/arrival-time-entrance';
import { isArrivalRefreshQuery, waitForForegroundRefresh } from '@/shared/api/foreground-refresh';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  ReduceMotion,
  withTiming,
} from 'react-native-reanimated';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-screens/experimental';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { AddCard } from '@/shared/ui/add-card';
import { round, space, tone, type } from '@/shared/ui/design';
import { Button, Result } from '@/shared/ui/tds';
import { useWidgetSelection } from '../model/widget-selection';
import { FavoriteGroupChips, type ChipRect } from './favorite-group-chips';
import { openWidgetTarget } from '../model/open-widget-target';
import type { WidgetTarget } from '../model/widget-configuration';
import { FavoritesGrid } from './favorites-grid';

/** 끌어 놓을 곳 중 삭제 칸의 표시용 id. 폴더 id와 겹치지 않는다. */
const TRASH = '__trash__';

export function WidgetsScreen() {
  const { groups, activeGroupId, busy, hydrated, initialize, error, storageError } = useWidgetSelection();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refreshHeight = useSharedValue(0);
  const refreshSpace = useAnimatedStyle(() => ({ height: refreshHeight.get() }));
  const refresh = async () => {
    if (refreshing || dragging) return;
    const startedAt = Date.now();
    setRefreshing(true);
    refreshHeight.set(44);
    try {
      await waitForForegroundRefresh(client.refetchQueries({ type: 'active', predicate: isArrivalRefreshQuery,
      }, { cancelRefetch: false }));
    } finally {
      await new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, 1000 - (Date.now() - startedAt))));
      await new Promise<void>((resolve) => setTimeout(resolve, 100));
      refreshHeight.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
      setRefreshing(false);
    }
  };
  const scrollRef = useAnimatedRef<ScrollView>();
  const [dragging, setDragging] = useState(false);
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    void initialize();
  }, [initialize]);
  const disabled = busy || opening || !hydrated;
  const open = async (item: WidgetTarget) => {
    if (disabled) return;
    setOpening(true);
    try {
      await openWidgetTarget(item);
      useWidgetSelection.getState().setError(null);
    } catch (error) {
      useWidgetSelection
        .getState()
        .setError(error instanceof Error ? error.message : '지도를 열지 못했어요.');
    } finally {
      setOpening(false);
    }
  };
  // 위의 폴더(집앞·회사 등) 중 고른 하나의 즐겨찾기만 보인다.
  const group = groups.find((item) => item.id === activeGroupId) ?? groups[0];
  const items = group?.items ?? [];
  const add = () => {
    if (disabled || !group || !useWidgetSelection.getState().activateGroup(group.id)) return;
    router.push({ pathname: '/widget-add', params: { groupId: group.id } });
  };
  const newGroup = () => { if (!disabled) router.push('/favorite-group'); };
  const chipRects = useRef(new Map<string, ChipRect>());
  const [dropId, setDropId] = useState<string | null>(null);
  const dropRef = useRef<string | null>(null);
  const trashView = useRef<View>(null);
  /** 끄는 손가락이 다른 폴더 칸이나 오른쪽 위 삭제 칸 위에 있으면 그곳을 놓을 곳으로 표시한다. */
  const dragOver = (x: number, y: number) => {
    let hit: string | null = null;
    chipRects.current.forEach((rect, id) => {
      if (id !== group?.id && x >= rect.x && x <= rect.x + rect.width && y >= rect.y - 8 && y <= rect.y + rect.height + 8) hit = id;
    });
    if (hit !== dropRef.current) {
      dropRef.current = hit;
      setDropId(hit);
    }
  };
  const remove = (item: WidgetTarget) => {
    Alert.alert('즐겨찾기를 삭제할까요?', `${item.title} · ${item.stationName}\n${item.directionLabel}`, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => { void useWidgetSelection.getState().remove(item.id, group?.id); } },
    ]);
  };
  /** 끌기를 쓰기 어려울 때 고를 수 있게 다른 폴더 목록을 띄운다. */
  const moveTo = (item: WidgetTarget) => {
    const others = groups.filter((value) => value.id !== group?.id);
    if (!group || !others.length) return;
    Alert.alert('어느 폴더로 옮길까요?', `${item.title} · ${item.stationName}`, [
      ...others.map((value) => ({ text: value.title, onPress: () => { void useWidgetSelection.getState().move(item.id, group.id, value.id); } })),
      { text: '취소', style: 'cancel' as const },
    ]);
  };
  const drop = (itemId: string) => {
    const target = dropRef.current;
    dropRef.current = null;
    setDropId(null);
    setDragging(false);
    if (!target || !group) return false;
    if (target === TRASH) {
      const item = items.find((value) => value.id === itemId);
      if (item) remove(item);
      return true;
    }
    void useWidgetSelection.getState().move(itemId, group.id, target);
    return true;
  };
  return (
    <SafeAreaView style={s.page} edges={{ top: true, left: true, right: true, bottom: true }}>
      {/* 큰 제목은 탭 이름과 겹쳐 두지 않는다. 폴더 줄은 목록을 내려도 위에 남아, 즐겨찾기를 끌어 다른 폴더에 놓을 수 있다. */}
      {hydrated && groups.length > 0 && (
        <View style={s.top}>
          <View style={s.chips}>
            <FavoriteGroupChips
              groups={groups}
              activeId={group?.id}
              disabled={disabled}
              onSelect={(id) => useWidgetSelection.getState().activateGroup(id)}
              onEdit={(id) => { if (!disabled) router.push({ pathname: '/favorite-group', params: { id } }); }}
              onCreate={newGroup}
              dropId={dropId}
              onRect={(id, rect) => { chipRects.current.set(id, rect); }}
            />
          </View>
          {dragging && (
            // 끄는 동안에만 폴더 줄 오른쪽에 삭제 칸이 나타난다. 여기에 놓으면 지울지 묻는다.
            <View
              ref={trashView}
              onLayout={() => trashView.current?.measureInWindow((x, y, width, height) => chipRects.current.set(TRASH, { x, y, width, height }))}
              style={[s.trash, dropId === TRASH && s.trashOn]}
              accessibilityLabel="여기에 놓으면 삭제"
            >
              <SymbolView name={{ ios: 'trash', android: 'delete_outline' }} size={20} tintColor={dropId === TRASH ? tone.onAccent : tone.danger} />
              <Text style={[type.strong, { color: dropId === TRASH ? tone.onAccent : tone.danger }]}>삭제</Text>
            </View>
          )}
        </View>
      )}
      {/* 기본 컨트롤은 제스처만 감지하고, 이 영역이 로딩 표시와 목록 위치를 유지한다. */}
      <Animated.View style={[s.refreshSpace, refreshSpace]}>
        {refreshing && <ActivityIndicator color={tone.accent} accessibilityLabel="새로고침 중" />}
      </Animated.View>
      <ArrivalTimeRefresh refreshing={refreshing}>
      <Animated.ScrollView
        ref={scrollRef}
        style={s.scroll}
        alwaysBounceVertical
        bounces
        scrollEnabled={!refreshing}
        refreshControl={
          <RefreshControl
            refreshing={false}
            enabled={!dragging}
            onRefresh={() => void refresh()}
            tintColor="transparent"
            colors={['transparent']}
            progressBackgroundColor="transparent"
          />
        }
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        {(error || storageError) && (
          <Text accessibilityRole="alert" style={s.error}>
            {storageError ?? error}
          </Text>
        )}
        {!hydrated && !storageError && <ListSkeleton rows={4} />}
        {!hydrated && storageError && (
          <Button variant="surface" title="다시 시도" disabled={busy} onPress={() => void initialize()} />
        )}
        {hydrated && !groups.length && (
          <Result
            image={<SymbolView name={{ ios: 'square.grid.2x2', android: 'grid_view' }} size={48} tintColor={tone.muted} />}
            title="자주 가는 곳마다 폴더를 만들어 보세요"
            description={'집앞·온수역·회사처럼 폴더를 만들고\n그 안에 버스와 지하철을 담아요'}
            action="폴더 만들기"
            onPress={newGroup}
          />
        )}
        {hydrated && group && !items.length && (
          <Result
            image={<SymbolView name={{ ios: 'star', android: 'star' }} size={48} tintColor={tone.muted} />}
            title={`${group.title}에 담을 버스·지하철을 골라보세요`}
            description={'담아 두면 도착 시간을\n한눈에 볼 수 있어요'}
            action="버스·지하철 추가"
            onPress={add}
          />
        )}
        {hydrated && items.length > 0 && (
          <FavoritesGrid
            items={items}
            scrollableRef={scrollRef}
            onRemove={remove}
            onMove={groups.length > 1 ? moveTo : undefined}
            onReorder={(ids) => useWidgetSelection.getState().reorder(ids, group?.id)}
            onDragStart={() => { chipRects.current.delete(TRASH); setDragging(true); }}
            onDragMove={dragOver}
            onDrop={drop}
            onOpen={(item) => {
              void open(item);
            }}
            disabled={disabled}
          />
        )}
        {hydrated && items.length > 0 && (
          <AddCard label="버스·지하철 추가" disabled={disabled} onPress={add} />
        )}
      </Animated.ScrollView>
      </ArrivalTimeRefresh>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  refreshSpace: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  page: { flex: 1, backgroundColor: tone.canvas },
  top: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.m },
  chips: { flex: 1 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: space.l, gap: space.m },
  trash: { minHeight: 48, marginRight: space.m, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: round.control, borderWidth: 2, borderColor: tone.danger, backgroundColor: tone.dangerWell },
  trashOn: { backgroundColor: tone.danger },
  error: { ...type.body, color: tone.danger },
});
