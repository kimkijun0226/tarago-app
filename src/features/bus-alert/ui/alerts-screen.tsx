import { space, tone } from '@/shared/ui/design';
import { BottomBar, Button, IconButton, Result } from '@/shared/ui/tds';
import { EdgeBack } from '@/shared/ui/edge-back';
import { ArrivalTimeRefresh } from '@/shared/ui/arrival-time-entrance';
import { useBusArrivals } from '@/features/bus-stop/model/use-bus-arrivals';
import { getBusRouteBadge } from '@/features/bus-stop/model/bus-arrival';
import { notificationPause } from '../model/notification-actions';
import { useMinute } from '../model/use-minute';
import { normalizeBusStopNumber } from '@/features/bus-stop/model/bus-stop-number';
import type { BusAlert } from '../model/bus-alert';
import { EditableAlertList } from '@/features/bus-alert/ui/editable-alert-list';
import { isArrivalRefreshQuery, waitForForegroundRefresh } from '@/shared/api/foreground-refresh';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { TransportSelector } from '@/shared/ui/transport-selector';
import { AlertKindSelector } from './alert-kind-selector';
import { AppHeader } from '@/shared/ui/app-header';
import Animated, { Easing, ReduceMotion, useAnimatedRef, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/shared/model/app-store';
import { ActivityIndicator, BackHandler, Image, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SubwayAlertsPanel } from '@/features/subway/ui/subway-alert-panel';
import {
  useSubwayAlertScreen,
  type SubwayAlertDraft,
} from '@/features/subway/model/use-subway-alert-screen';
import { SafeAreaView } from 'react-native-screens/experimental';
import type { AlertDraft, AlertKind } from '../model/alert-form';
import { alertConditions } from '../model/alert-conditions';
import { AlertArrivalTimes, AlertTodayControl } from './alert-arrival-times';
import { useAlertScreen } from '../model/use-alert-screen';
import { AlertEditorForm } from './alert-editor-form';
import { AlertHistoryBell } from './alert-history-bell';
import {
  AlertNotice,
  AlertPageHeader,
  SavedAlertCard,
  EmptyAlertCard,
} from './alert-components';

/** 교통수단은 로컬 선택으로 전환하고 헤더·스크롤 컨테이너를 유지한다. */
export function AlertsScreenContent({
  initialDraft,
  initialTransport,
  initialKind,
  initialSubwayDraft = null,
  returnToMap = false,
  returnToSubwaySelection = false,
  stackEditor = false,
}: {
  initialDraft: AlertDraft | null;
  returnToMap?: boolean;
  returnToSubwaySelection?: boolean;
  stackEditor?: boolean;
  initialTransport?: 'bus' | 'subway';
  initialKind?: AlertKind;
  initialSubwayDraft?: SubwayAlertDraft | null;
}) {
  const [adding, setAdding] = useState(false);
  /** 새 예약은 질문에 모두 답한 뒤에만 저장 버튼을 보여준다. */
  const [scheduleReady, setScheduleReady] = useState(false);
  const onScheduleReady = useCallback(() => setScheduleReady(true), []);
  const editorScroll = useRef<ScrollView>(null);
  const editorContent = useRef({ editing: false, height: 0 });
  const menu = useAppStore((s) => s.alertMenu);
  const setMenu = useAppStore((s) => s.setAlertMenu);
  const [transport, setTransport] = useState(initialTransport ?? menu.transport);
  const finishSetup = useCallback(() => {
    useAppStore.getState().finishAlertSelection();
    useAppStore.getState().setAlertReturnSelection(null);
    router.dismissTo({
      pathname: '/alerts',
      params: {
        requestId: String(Date.now()),
        returnTo: '',
        alertId: '',
        stationId: '',
        routeId: '',
        stationName: '',
        lineId: '',
      },
    });
  }, []);
  const bus = useAlertScreen(
    initialDraft,
    initialKind ?? menu.kind,
    stackEditor ? finishSetup : undefined,
  );
  const subway = useSubwayAlertScreen(
    initialSubwayDraft,
    initialKind ?? menu.kind,
    stackEditor ? finishSetup : undefined,
  );
  const kind = transport === 'bus' ? bus.kind : subway.kind;
  useEffect(() => setMenu({ transport, kind }), [transport, kind, setMenu]);
  const setBusDraft = bus.setDraft,
    setSubwayDraft = subway.setDraft;
  const closeEditor = useCallback(() => {
    setScheduleReady(false);
    if (stackEditor) {
      if (router.canGoBack()) router.back();
      else router.replace('/');
      return;
    }
    setAdding(false);
    if (transport === 'bus') setBusDraft(null);
    else setSubwayDraft(null);
    if (returnToSubwaySelection && transport === 'subway' && !subway.draft?.id) {
      const { alertReturnSelection, startAlertSelection, setAlertReturnSelection } =
        useAppStore.getState();
      if (alertReturnSelection?.resume) {
        setAlertReturnSelection(null);
        startAlertSelection({ ...alertReturnSelection, requestId: String(Date.now()) });
        router.setParams({ returnTo: '', requestId: '', stationName: '', lineId: '' });
        router.navigate('/');
        return;
      }
    }
    if (returnToMap) {
      router.setParams({
        returnTo: '',
        requestId: '',
        stationId: '',
        routeId: '',
        stationName: '',
        lineId: '',
      });
      router.navigate('/');
    }
  }, [
    transport,
    setBusDraft,
    setSubwayDraft,
    returnToMap,
    returnToSubwaySelection,
    stackEditor,
    subway.draft?.id,
  ]);
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (bus.busy || subway.busy) return true;
        if (!(transport === 'bus' ? bus.draft : subway.draft)) {
          if (adding) {
            setAdding(false);
            return true;
          }
          return false;
        }
        closeEditor();
        return true;
      });
      return () => listener.remove();
    }, [transport, bus.draft, subway.draft, bus.busy, subway.busy, closeEditor, adding]),
  );
  const editing = transport === 'bus' ? !!bus.draft : !!subway.draft;
  const busy = bus.busy || subway.busy;
  const hasAlerts =
    transport === 'bus'
      ? bus.alerts.some((alert) => !alert.monitoringSourceId)
      : (subway.list.data?.length ?? 0) > 0;
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refreshHeight = useSharedValue(0);
  const refreshSpace = useAnimatedStyle(() => ({ height: refreshHeight.get() }));
  const scrollRef = useAnimatedRef<ScrollView>();
  const [dismissVersion, setDismissVersion] = useState(0);
  const alertDragActive = useRef(false);
  const onDragActive = useCallback((active: boolean) => { alertDragActive.current = active; }, []);
  const refresh = async () => {
    if (refreshing || alertDragActive.current) return;
    const startedAt = Date.now();
    setRefreshing(true);
    refreshHeight.set(44);
    try {
      await waitForForegroundRefresh(Promise.allSettled([
        bus.refetch({ cancelRefetch: false }),
        subway.list.refetch({ cancelRefetch: false }),
        client.refetchQueries({
          type: 'active',
          predicate: isArrivalRefreshQuery,
      }, { cancelRefetch: false }),
      ]));
    } finally {
      await new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, 1000 - (Date.now() - startedAt))));
      await new Promise<void>((resolve) => setTimeout(resolve, 100));
      refreshHeight.set(withTiming(0, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }));
      setRefreshing(false);
    }
  };
  const startAdding = () => {
    setDismissVersion((version) => version + 1);
    setAdding(true);
  };
  const listPending = transport === 'bus' ? bus.isPending : subway.list.isPending;
  const listError = transport === 'bus' ? bus.isError : subway.list.isError;
  const editorVisible = adding || editing;
  const draft = transport === 'bus' ? bus.draft : subway.draft;
  const scheduled = draft?.scheduledEnabled ?? kind === 'time';
  const canSave = editing && (!scheduled || Boolean(draft?.id) || scheduleReady);
  const list = (
    <View
      style={styles.flex}
      pointerEvents={editorVisible ? 'none' : 'auto'}
      accessibilityElementsHidden={editorVisible}
      importantForAccessibility={editorVisible ? 'no-hide-descendants' : 'auto'}
    >
      <SafeAreaView
        style={styles.page}
        onTouchStart={() => {
          if (!alertDragActive.current) setDismissVersion((version) => version + 1);
        }}
        edges={{ top: true, left: true, right: true, bottom: true }}
      >
        <View style={styles.header}>
          <AppHeader
            title="알림"
            large
            right={
              <View style={styles.actions}>
                <AlertHistoryBell disabled={busy} />
                {hasAlerts && (
                  <IconButton
                    name={{ ios: 'plus', android: 'add' }}
                    label={`${transport === 'bus' ? '버스' : '지하철'} 알림 생성`}
                    disabled={busy}
                    onPress={startAdding}
                  />
                )}
              </View>
            }
          />
        </View>
        <Animated.View style={[{ overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, refreshSpace]}>
          {refreshing && <ActivityIndicator color={tone.accent} accessibilityLabel="새로고침 중" />}
        </Animated.View>
        <ArrivalTimeRefresh refreshing={refreshing}>
      <Animated.ScrollView
          ref={scrollRef}
          style={styles.flex}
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
          contentContainerStyle={[styles.content, { flexGrow: 1 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <TransportSelector value={transport} onChange={setTransport} disabled={busy} />
          {listError && !hasAlerts && (
            <Result
              image={null}
              title="알림을 불러오지 못했어요"
              description="연결을 확인하고 다시 시도해주세요."
              action="다시 시도"
              onPress={() => void (transport === 'bus' ? bus.refetch() : subway.list.refetch())}
            />
          )}
          {!hasAlerts && !listPending && !listError && (
            <Result
              image={
                <Image
                  source={require('@/assets/brand/tarago-mark.png')}
                  accessible={false}
                  style={{ width: 96, height: 96 }}
                  resizeMode="contain"
                />
              }
              title={`아직 ${transport === 'bus' ? '버스' : '지하철'} 알림이 없어요`}
              description={'만들어 두면 앱을 열지 않아도\n도착 시간을 알려드려요'}
              action="알림 만들기"
              accessibilityLabel={`${transport === 'bus' ? '버스' : '지하철'} 알림 생성`}
              onPress={startAdding}
            />
          )}
          {transport === 'bus' ? (
            <BusAlertsPanel
              state={{
                ...bus,
                draft: null,
                edit: (alert) => {
                  setTransport('bus');
                  bus.edit(alert);
                },
              }}
              all
              scrollableRef={scrollRef}
              onDragActive={onDragActive}
              dismissVersion={dismissVersion}
            />
          ) : (
            <SubwayAlertsPanel
              state={{
                ...subway,
                draft: null,
                edit: (alert) => {
                  setTransport('subway');
                  subway.edit(alert);
                },
              }}
              all
              scrollableRef={scrollRef}
              onDragActive={onDragActive}
              dismissVersion={dismissVersion}
            />
          )}
        </Animated.ScrollView>
      </ArrivalTimeRefresh>
      </SafeAreaView>
    </View>
  );
  const editor = (
    <EdgeBack enabled={!stackEditor && !busy} onBack={closeEditor} revealBehind={!stackEditor}>
    <SafeAreaView style={styles.page} edges={{ top: true, left: true, right: true, bottom: true }}>
      <View style={styles.header}>
        <AlertPageHeader
          transport={transport}
          kind={kind}
          editing={editing}
          saved={Boolean(transport === 'bus' ? bus.draft?.id : subway.draft?.id)}
          busy={busy}
          onBack={closeEditor}
          onDelete={
            transport === 'bus'
              ? bus.draft?.id
                ? () => {
                    const alert = bus.alerts.find((item) => item.id === bus.draft?.id);
                    if (alert) bus.removeAlert(alert);
                  }
                : undefined
              : subway.draft?.id
                ? () => {
                    const alert = subway.list.data?.find((item) => item.id === subway.draft?.id);
                    if (alert) subway.deleteAlert(alert);
                  }
                : undefined
          }
        />
      </View>
      <ScrollView
        ref={editorScroll}
        onContentSizeChange={(_, height) => {
          const previous = editorContent.current;
          editorContent.current = { editing, height };
          // 새 질문이 추가될 때만 이동하고 입력·선택 스타일 변경은 스크롤을 건드리지 않는다.
          if (editing && previous.editing && height > previous.height + 48) {
            requestAnimationFrame(() => editorScroll.current?.scrollToEnd({ animated: true }));
          }
        }}
        style={styles.flex}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.content}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {!editing ? (
          <AlertKindSelector
            transport={transport}
            disabled={busy}
            onChange={(value) => {
              if (transport === 'bus') bus.selectKind(value);
              else subway.selectKind(value);
            }}
          />
        ) : transport === 'bus' ? (
          <BusAlertsPanel state={bus} onScheduleReady={onScheduleReady} />
        ) : (
          <SubwayAlertsPanel state={subway} onScheduleReady={onScheduleReady} />
        )}
      </ScrollView>
      {canSave && (
        <BottomBar>
          <Button
            title={draft?.id ? '변경 사항 저장' : '알림 저장'}
            busy={busy}
            onPress={() => void (transport === 'bus' ? bus.submit() : subway.submit())}
          />
        </BottomBar>
      )}
    </SafeAreaView>
    </EdgeBack>
  );
  if (stackEditor) return editorVisible ? editor : list;
  return (
    <View style={styles.flex}>
      {list}
      {editorVisible && <View style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>{editor}</View>}
    </View>
  );
}

function BusAlertsPanel({
  state,
  all = false,
  scrollableRef,
  onDragActive,
  dismissVersion,
  onScheduleReady,
}: {
  onScheduleReady?: () => void;
  state: ReturnType<typeof useAlertScreen>;
  all?: boolean;
  scrollableRef?: import('react-native-reanimated').AnimatedRef<ScrollView>;
  onDragActive?: (active: boolean) => void;
  dismissVersion?: number;
}) {
  const { draft, kind: selectedKind, busy } = state;
  const kind = selectedKind;
  const publicAlerts = useMemo(
    () => state.alerts.filter((alert) => !alert.monitoringSourceId),
    [state.alerts],
  );
  const visibleAlerts = all ? publicAlerts : state.visibleAlerts;
  const hasActiveAlerts = state.alerts.some(
    (a) => a.enabled && (a.scheduledEnabled || a.proximityEnabled),
  );
  const warning = hasActiveAlerts
    ? (state.pushWarning ??
      (state.pushStatus?.ready === false ? '알림을 받으려면 알림 연결을 확인해주세요.' : null))
    : null;
  return (
    <>
      {(all || draft) && (
        <AlertNotice
          source="bus-push"
          action="알림 다시 연결"
          disabled={busy}
          onAction={() => state.reconnect()}
        >
          {warning}
        </AlertNotice>
      )}
      {draft ? (
        <>
          <AlertEditorForm
            draft={draft}
            setDraft={state.setDraft}
            kind={kind}
            threshold={state.threshold}
            setThreshold={state.setThreshold}
            disabled={busy}
            onScheduleReady={onScheduleReady}
          />
        </>
      ) : !all ? (
        <EmptyAlertCard transport="bus" kind={kind} disabled={busy} />
      ) : state.isPending ? (
        <ListSkeleton variant="alert" />
      ) : (
        <>
          {visibleAlerts.length > 0 && (
            <EditableAlertList transport="bus" scrollableRef={scrollableRef} onDragActive={onDragActive} dismissVersion={dismissVersion} items={visibleAlerts} disabled={busy} render={(alert, editing, beginEditing) => {
              const kind = all ? (alert.scheduledEnabled ? 'time' : 'location') : selectedKind;
              return (
                <BusSavedCard
                  editing={editing}
                  onLongPress={beginEditing}
                  alert={alert}
                  kind={kind}
                  notice={alert.enabled && state.pushStatus?.ready === false ? '알림 연결이 필요해요' : undefined}
                  busy={busy}
                  onToggle={(value) => void state.toggle(alert, value)}
                  onEdit={() => state.edit(alert)}
                  onDelete={() => state.removeAlert(alert)}
                />
              );
            }} />
          )}
        </>
      )}
    </>
  );
}

/** 이미 받아 둔 도착 목록에서 노선 색과 방면을 찾아 쓴다. 추가로 조회하지 않는다. */
function BusSavedCard({ alert, kind, ...props }: { alert: BusAlert; kind: 'time' | 'location' } & Pick<
  ComponentProps<typeof SavedAlertCard>,
  'editing' | 'onLongPress' | 'notice' | 'busy' | 'onToggle' | 'onEdit' | 'onDelete'
>) {
  const { data } = useBusArrivals(alert.stationId, false, alert.routeId);
  const rows = data?.filter((arrival) => arrival.routeId === alert.routeId &&
    (alert.stationSeq === undefined || arrival.stationSeq === alert.stationSeq));
  const route = rows?.find((arrival) => arrival.direction || arrival.nextStopName);
  const direction = (route?.direction || route?.nextStopName)?.replace(/\s*방면$/, '').trim();
  const stopNumber = normalizeBusStopNumber(alert.stop.arsId);
  const now = useMinute();
  return (
    <SavedAlertCard
      {...props}
      transport="bus"
      routeName={alert.busNumber}
      color={getBusRouteBadge(rows?.[0]?.routeType ?? '')?.color}
      place={alert.stop.name}
      // 방면을 모를 때만 정류소 번호로 반대편 정류소와 구분한다.
      heading={direction ? `${direction} 방면` : stopNumber ? `정류소 ${stopNumber}` : undefined}
      conditions={alertConditions(alert)}
      enabled={alert.enabled}
      pausedToday={Boolean(notificationPause(alert.notificationControl, kind, now))}
      arrivalTime={<AlertArrivalTimes transport="bus" alert={alert} kind={kind} />}
      arrivalDetails={<AlertArrivalTimes detail transport="bus" alert={alert} kind={kind} />}
      todayControl={<AlertTodayControl transport="bus" alert={alert} kind={kind} busy={props.busy} editing={props.editing} />}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: tone.page },
  header: { paddingHorizontal: space.m },
  actions: { flexDirection: 'row' },
  content: { flexGrow: 1, paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: space.l, gap: space.m },
});
