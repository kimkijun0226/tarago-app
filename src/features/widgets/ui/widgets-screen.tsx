import { EdgeBack } from '@/shared/ui/edge-back';
import { ArrivalTimeRefresh } from '@/shared/ui/arrival-time-entrance';
import { isArrivalRefreshQuery, waitForForegroundRefresh } from '@/shared/api/foreground-refresh';
import { MotionModal } from '@/shared/ui/motion';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  useWindowDimensions,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  LinearTransition,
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
import { AppHeader } from '@/shared/ui/app-header';
import { round, space, tone, type } from '@/shared/ui/design';
import { Button, IconButton, palette, Result, SegmentedControl } from '@/shared/ui/tds';
import { useWidgetSelection, type FavoriteGroup } from '../model/widget-selection';
import { openWidgetTarget } from '../model/open-widget-target';
import type { WidgetTarget } from '../model/widget-configuration';
import { FavoritesGrid } from './favorites-grid';

export function WidgetsScreen() {
  const { groups, busy, hydrated, initialize, error, storageError } = useWidgetSelection();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refreshHeight = useSharedValue(0);
  const refreshSpace = useAnimatedStyle(() => ({ height: refreshHeight.get() }));
  const refresh = async () => {
    if (refreshing || editingItems) return;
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
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [menu, setMenu] = useState<{ group: FavoriteGroup; x: number; y: number } | null>(null);
  const [editingItems, setEditingItems] = useState(false);
  const backgroundTouch = useRef<{ x: number; y: number; editing: boolean } | null>(null);
  const [opening, setOpening] = useState(false);
  const [editing, setEditing] = useState<{ id?: string; title: string } | null>(null);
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
  const add = (group: FavoriteGroup) => {
    if (disabled || !useWidgetSelection.getState().activateGroup(group.id)) return;
    router.push({ pathname: '/widget-add', params: { groupId: group.id } });
  };
  const saveTitle = async () => {
    if (!editing?.title.trim() || busy) return;
    const state = useWidgetSelection.getState();
    const saved = editing.id
      ? await state.renameGroup(editing.id, editing.title)
      : await state.createGroup(editing.title);
    if (saved) setEditing(null);
  };
  const deleteGroup = (group: FavoriteGroup) => {
    setMenu(null);
    Alert.alert('그룹을 삭제할까요?', '이 그룹의 즐겨찾기도 함께 삭제돼요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          void useWidgetSelection.getState().removeGroup(group.id);
        },
      },
    ]);
  };
  // 편집 중에는 모든 항목을 옮기거나 지울 수 있게 펼친다.
  const collapsed = (group: FavoriteGroup) => Boolean(group.collapsed) && group.items.length > 0 && !editingItems;
  return (
    <EdgeBack enabled={editingItems && !busy} onBack={() => setEditingItems(false)}>
    <SafeAreaView
      style={s.page}
      edges={{ top: true, left: true, right: true, bottom: true }}
      onTouchStart={(event) => {
        backgroundTouch.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, editing: editingItems };
      }}
      onTouchEnd={(event) => {
        const start = backgroundTouch.current;
        backgroundTouch.current = null;
        if (start?.editing && Math.hypot(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y) < 10)
          setEditingItems(false);
      }}
      onTouchMove={(event) => {
        const start = backgroundTouch.current;
        if (start && Math.hypot(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y) >= 10)
          backgroundTouch.current = null;
      }}
      onTouchCancel={() => { backgroundTouch.current = null; }}
    >
      <View style={s.header}>
        <AppHeader
          title="즐겨찾기"
          large
          right={groups.some((group) => group.items.length > 0) ? (
            <Button
              variant={editingItems ? 'weak' : 'neutral'}
              title={editingItems ? '완료' : '편집'}
              accessibilityLabel={editingItems ? '즐겨찾기 수정 완료' : '즐겨찾기 순서 변경 및 삭제'}
              disabled={disabled}
              onPress={() => setEditingItems((value) => !value)}
              style={s.headerAction}
            />
          ) : undefined}
        />
      </View>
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
            enabled={!editingItems}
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
            image={<SymbolView name={{ ios: 'star', android: 'star' }} size={48} tintColor={tone.muted} />}
            title="자주 타는 노선을 모아보세요"
            description={'그룹을 만들고 버스와 지하철을 담으면\n도착 시간을 한눈에 볼 수 있어요'}
            action="그룹 만들기"
            onPress={() => setEditing({ title: '' })}
          />
        )}
        {groups.map((group) => (
          <Animated.View key={group.id} layout={LinearTransition.duration(280)} style={s.group}>
            <View style={s.groupHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${group.title} 그룹${collapsed(group) ? ', 접힘' : ''}`}
                accessibilityState={{ expanded: !collapsed(group) }}
                disabled={disabled || editingItems}
                onPress={() => void useWidgetSelection.getState().setCollapsed(group.id, !group.collapsed)}
                style={s.groupTitle}
              >
                <Text numberOfLines={1} style={[type.title, { flexShrink: 1 }]}>{group.title}</Text>
                {collapsed(group) ? <Text style={type.body}>{group.items.length}개</Text> : null}
                {!editingItems && (
                  <SymbolView
                    name={collapsed(group) ? { ios: 'chevron.down', android: 'expand_more' } : { ios: 'chevron.up', android: 'expand_less' }}
                    size={16}
                    weight="semibold"
                    tintColor={palette.grey500}
                  />
                )}
              </Pressable>
              {!editingItems && !collapsed(group) && (
                <IconButton
                  name={{ ios: 'plus', android: 'add' }}
                  label={`${group.title}에 즐겨찾기 추가`}
                  color={tone.accent}
                  size={20}
                  disabled={disabled}
                  onPress={() => add(group)}
                />
              )}
              <Pressable
                disabled={disabled}
                onPress={(event) => {
                  if (editingItems) {
                    setEditingItems(false);
                    return;
                  }
                  event.currentTarget.measureInWindow((x, y, width, height) =>
                    setMenu({
                      group,
                      x: Math.max(16, Math.min(screenWidth - 256, x + width - 240)),
                      y: Math.max(16, Math.min(screenHeight - 300, y + height + 8)),
                    }),
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={`${group.title} 그룹 메뉴`}
                style={s.menu}
              >
                <SymbolView
                  name={{ ios: 'ellipsis', android: 'more_horiz' }}
                  size={22}
                  tintColor={palette.grey600}
                />
              </Pressable>
            </View>
            {collapsed(group) ? null : <FavoritesGrid
              items={group.items}
              layout={group.columns === 2 ? 'cards' : 'list'}
              editing={editingItems}
              onEdit={() => setEditingItems(true)}
              onCancelEdit={() => setEditingItems(false)}
              scrollableRef={scrollRef}
              onRemove={(item) => {
                Alert.alert(
                  '즐겨찾기를 삭제할까요?',
                  `${item.title} · ${item.stationName}\n${item.directionLabel}`,
                  [
                    { text: '취소', style: 'cancel' },
                    {
                      text: '삭제',
                      style: 'destructive',
                      onPress: () => {
                        void useWidgetSelection.getState().remove(item.id, group.id);
                      },
                    },
                  ],
                );
              }}
              onReorder={(ids) => useWidgetSelection.getState().reorder(ids, group.id)}
              onAdd={() => add(group)}
              onOpen={(item) => {
                void open(item);
              }}
              disabled={disabled}
            />}
          </Animated.View>
        ))}
        {hydrated && groups.length > 0 && !editingItems && (
          <Button
            variant="surface"
            icon={{ ios: 'plus', android: 'add' }}
            title="그룹 추가"
            disabled={disabled}
            onPress={() => setEditing({ title: '' })}
          />
        )}
      </Animated.ScrollView>
      </ArrivalTimeRefresh>
      <Modal
        transparent
        visible={menu !== null}
        animationType="fade"
        onRequestClose={() => setMenu(null)}
      >
        <View style={StyleSheet.absoluteFill}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="메뉴 닫기"
            onPress={() => setMenu(null)}
          />
          {menu && (
            <View style={[s.dropdown, { left: menu.x, top: menu.y }]}>
              <SegmentedControl
                value={menu.group.columns === 2 ? 2 : 4}
                onChange={(columns) => {
                  void useWidgetSelection.getState().setColumns(menu.group.id, columns);
                  setMenu(null);
                }}
                options={[{ value: 4, label: '목록' }, { value: 2, label: '카드' }] as const}
              />
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [s.menuItem, pressed && { backgroundColor: tone.pressed }]}
                onPress={() => {
                  setEditing({ id: menu.group.id, title: menu.group.title });
                  setMenu(null);
                }}
              >
                <SymbolView name={{ ios: 'pencil', android: 'edit' }} size={20} tintColor={palette.grey700} />
                <Text style={type.strong}>그룹 이름 변경</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={({ pressed }) => [s.menuItem, pressed && { backgroundColor: tone.pressed }]} onPress={() => deleteGroup(menu.group)}>
                <SymbolView name={{ ios: 'trash', android: 'delete' }} size={20} tintColor={tone.danger} />
                <Text style={[type.strong, { color: tone.danger }]}>그룹 삭제</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>
      <MotionModal
        edgeBack={false}
        visible={editing !== null}
        onRequestClose={() => {
          if (!busy) setEditing(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.scrim}
        >
          <View style={s.dialog}>
            <Text accessibilityRole="header" style={type.title}>
              {editing?.id ? '그룹 이름 변경' : '그룹 추가'}
            </Text>
            <TextInput
              autoFocus
              maxLength={40}
              placeholder="예: 집 근처"
              placeholderTextColor={palette.grey500}
              accessibilityLabel="즐겨찾기 그룹 이름"
              value={editing?.title ?? ''}
              onChangeText={(title) => setEditing((value) => (value ? { ...value, title } : value))}
              returnKeyType="done"
              onSubmitEditing={() => {
                void saveTitle();
              }}
              editable={!busy}
              style={s.input}
            />
            {storageError && (
              <Text accessibilityRole="alert" style={s.error}>
                {storageError}
              </Text>
            )}
            <View style={s.dialogActions}>
              <Button variant="neutral" title="취소" disabled={busy} onPress={() => setEditing(null)} style={{ flex: 1 }} />
              <Button title="저장" busy={busy} disabled={!editing?.title.trim()} onPress={() => void saveTitle()} style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </MotionModal>
    </SafeAreaView>
    </EdgeBack>
  );
}
const s = StyleSheet.create({
  refreshSpace: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  page: { flex: 1, backgroundColor: tone.page },
  header: { paddingHorizontal: space.m },
  headerAction: { minHeight: 48, backgroundColor: 'transparent' },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: space.l, gap: space.m },
  // 카드 24 - 안쪽 여백 8 = 행 16. 안팎의 모서리 중심이 일치한다.
  group: { padding: space.s, borderRadius: round.card, backgroundColor: tone.card },
  groupHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.s },
  groupTitle: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s },
  menu: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  error: { ...type.body, color: tone.danger },
  dropdown: {
    position: 'absolute',
    width: 240,
    padding: space.s,
    borderRadius: round.card,
    backgroundColor: tone.card,
    boxShadow: '0 8px 24px rgba(25, 31, 40, 0.16)',
  },
  menuItem: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: round.control },
  scrim: { flex: 1, justifyContent: 'center', paddingHorizontal: space.l },
  dialog: { padding: space.l, gap: space.m, borderRadius: round.card, backgroundColor: tone.card },
  input: { minHeight: 56, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.well, fontSize: 16, color: palette.grey900 },
  dialogActions: { flexDirection: 'row', gap: space.s },
});
