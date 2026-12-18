import { ArrivalTimeRefresh } from '@/shared/ui/arrival-time-entrance';
import { isArrivalRefreshQuery, waitForForegroundRefresh } from '@/shared/api/foreground-refresh';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { useEffect, useState } from 'react';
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
import { space, tone, type } from '@/shared/ui/design';
import { Button, Result } from '@/shared/ui/tds';
import { useWidgetSelection } from '../model/widget-selection';
import { FavoriteGroupChips } from './favorite-group-chips';
import { openWidgetTarget } from '../model/open-widget-target';
import type { WidgetTarget } from '../model/widget-configuration';
import { FavoritesGrid } from './favorites-grid';


export function WidgetsScreen() {
  const { groups, activeGroupId, busy, hydrated, initialize, error, storageError } = useWidgetSelection();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refreshHeight = useSharedValue(0);
  const refreshSpace = useAnimatedStyle(() => ({ height: refreshHeight.get() }));
  const refresh = async () => {
    if (refreshing) return;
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
  const removeGroup = (id: string) => {
    const target = groups.find((value) => value.id === id);
    if (!target || disabled) return;
    Alert.alert(`'${target.title}' 폴더를 지울까요?`, '안에 담은 즐겨찾기도 함께 지워져요.', [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: () => { void useWidgetSelection.getState().removeGroup(id); } },
    ]);
  };
  const remove = (item: WidgetTarget) => {
    Alert.alert('즐겨찾기를 삭제할까요?', `${item.title} · ${item.stationName}\n${item.directionLabel}`, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => { void useWidgetSelection.getState().remove(item.id, group?.id); } },
    ]);
  };
  return (
    <SafeAreaView style={s.page} edges={{ top: true, left: true, right: true, bottom: true }}>
      {/* 큰 제목은 탭 이름과 겹쳐 두지 않는다. 폴더 줄은 목록을 내려도 위에 남는다. */}
      {hydrated && groups.length > 0 && (
        <View style={s.top}>
          <View style={s.flex}>
          <FavoriteGroupChips
            groups={groups}
            activeId={group?.id}
            disabled={disabled}
            onSelect={(id) => useWidgetSelection.getState().activateGroup(id)}
            onEdit={(id) => { if (!disabled) router.push({ pathname: '/favorite-group', params: { id } }); }}
            onRemove={removeGroup}
            onCreate={newGroup}
          />
          </View>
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
          // 폴더를 바꾸면 목록을 새로 그려, 이전 폴더 카드가 사라지고 새 카드가 커지며 튕기는 효과를 막는다.
          <FavoritesGrid
            key={group?.id}
            items={items}
            folders={groups.filter((value) => value.id !== group?.id)}
            scrollableRef={scrollRef}
            onRemove={remove}
            onMove={(item, folderId) => { if (group) void useWidgetSelection.getState().move(item.id, group.id, folderId); }}
            onReorder={(ids) => useWidgetSelection.getState().reorder(ids, group?.id)}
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
  top: { flexDirection: 'row', paddingTop: space.m },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: space.l, gap: space.m },
  error: { ...type.body, color: tone.danger },
});
