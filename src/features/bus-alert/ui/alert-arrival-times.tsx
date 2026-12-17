import { ArrivalTimeIndicator, useArrivalTimeRefreshing } from '@/shared/ui/arrival-time-entrance';
import { space, tone, type } from '@/shared/ui/design';
import { palette } from '@/shared/ui/tds';
import { useAppStore } from '@/shared/model/app-store';
import { AlertTodayChoice } from './alert-today-choice';
import { notificationPause } from '../model/notification-actions';
/** @fileoverview 저장된 알림의 노선·방향에 해당하는 첫 두 차량을 기존 도착 Query로 표시한다. */
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { setNotificationPause } from '../api/alerts';
import { useBusArrivals } from '@/features/bus-stop/model/use-bus-arrivals';
import { formatEta, formatRemainingStops, groupBusArrivals } from '@/features/bus-stop/model/bus-arrival';
import { useSubwayArrivals } from '@/features/subway/model/use-subway-arrivals';
import { useSubwayStation, useSubwayTimetable } from '@/features/subway/model/use-subway-station';
import { getScheduledArrivals, getScheduledDepartureAt, isUsableSubwayArrival, preferredSubwayArrivals } from '@/features/subway/model/subway-arrival-display';
import {
  isExpressTrain,
  matchesSubwayDestination,
  normalizeSubwayDirections,
  normalizeSubwayDirection,
} from '@/features/subway/model/subway-direction';
import type { SubwayAlert } from '@/features/subway/model/subway-alert';
import type { BusAlert } from '../model/bus-alert';

type Props = (
  { transport: 'bus'; alert: BusAlert } | { transport: 'subway'; alert: SubwayAlert }
) & { kind: 'time' | 'location' };

export function AlertArrivalTimes(props: Props) {
  const { alert } = props;
  return <ActiveAlertArrivalTimes {...props} active={alert.enabled} />;
}

/** 비활성화 시 구독을 해제해 다른 활성 카드의 공유 Query는 유지한다. */
function ActiveAlertArrivalTimes(props: Props & { active: boolean }) {
  const refreshing = useArrivalTimeRefreshing();
  const [focused, setFocused] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!focused) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [focused]);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const stationId = props.transport === 'bus' ? props.alert.stationId : '';
  const bus = useBusArrivals(stationId, props.active && focused, props.transport === 'bus' ? props.alert.routeId : undefined);
  const subway = useSubwayArrivals(
    props.transport === 'subway' ? props.alert.stationName : '',
    props.transport === 'subway' ? props.alert : undefined,
    props.active,
  );
  const subwayStationName =
    props.transport === 'subway' && props.active && focused ? props.alert.stationName : '';
  const station = useSubwayStation(subwayStationName);
  const timetable = useSubwayTimetable(
    subwayStationName,
    props.transport === 'subway' ? props.alert.lineId : '',
    'today',
    props.active && focused,
  );
  const query = props.transport === 'bus' ? bus : subway;
  let times: string[] = [];
  /** 시간 왼쪽에 붙는 남은 정류장 또는 행선지다. */
  let notes: (string | undefined)[] = [];
  if (props.transport === 'bus') {
    const { alert } = props;
    const seen = new Set<string>();
    const data = bus.data;
    const observedAt = bus.dataUpdatedAt;
    const selected = (data ?? []).filter((arrival) => {
      if (
        arrival.routeId !== alert.routeId ||
        (alert.stationSeq !== undefined && arrival.stationSeq !== alert.stationSeq)
      )
        return false;
      if (!arrival.vehicleId) return true;
      if (seen.has(arrival.vehicleId)) return false;
      seen.add(arrival.vehicleId);
      return true;
    });
    const group =
      now - observedAt < 90_000
        ? groupBusArrivals(
            selected.filter(
              (arrival) =>
                arrival.etaSeconds === null ||
                arrival.etaSeconds - Math.max(0, now - observedAt) / 1000 >= -15,
            ),
          )[0]
        : undefined;
    times = [group?.first, group?.second]
      .filter((arrival) => !!arrival)
      .map((arrival) =>
        formatEta(
          arrival.etaSeconds === null
            ? null
            : Math.max(0, arrival.etaSeconds - Math.max(0, now - observedAt) / 1000),
          arrival.serviceStatus,
          arrival.etaPrecision,
          arrival.etaSource,
          arrival,
        ),
      );
    notes = [group?.first, group?.second].map((arrival) =>
      arrival && arrival.etaSeconds !== null && arrival.remainingStops
        ? formatRemainingStops(arrival.remainingStops)
        : undefined);
    const hasUpcomingBus = selected.some(
      (arrival) =>
        arrival.etaSeconds !== null &&
        arrival.etaSeconds - Math.max(0, now - observedAt) / 1000 >= -15,
    );
    if (
      times.includes('운행 종료') &&
      !hasUpcomingBus &&
      !selected.some((arrival) => arrival.realtimeError)
    ) {
      times = ['운행 종료', '운행 종료'];
    }
  } else {
    const { alert } = props;
    const line = station.data?.lines.find((line) => line.lineId === alert.lineId) ?? {
      lineId: alert.lineId,
      stationNumber: '',
    };
    const source = subway.data?.arrivals ?? [];
    const normalized = normalizeSubwayDirections(line, source, timetable.data?.directions);
    const direction = normalizeSubwayDirection(line, alert.direction, source);
    const fetched = Date.parse(subway.data?.fetchedAt ?? '');
    const matches = (train: (typeof source)[number]) =>
      train.lineId === alert.lineId &&
      (direction === 'all' || train.direction === direction) &&
      matchesSubwayDestination(alert, train.destination) &&
      (!alert.expressOnly || isExpressTrain(train));
    const live = normalized.arrivals.filter((train) => matches(train) && isUsableSubwayArrival(train, fetched, now));
    const scheduled = getScheduledArrivals(normalized.scheduled, alert.lineId, alert.lineName ?? alert.lineId, now, alert.stationName)
      .filter(matches);
    const candidates = preferredSubwayArrivals(live, scheduled);
    const next = [...candidates]
      .sort((a, b) => (a.etaSeconds ?? 0) - (b.etaSeconds ?? 0))
      .filter((train, index, rows) => !train.trainId || rows.findIndex((row) => row.trainId === train.trainId) === index)
      .slice(0, 2);
    notes = next.map((train) => train.destination ? `${train.destination.replace(/행$/, '')}행` : undefined);
    times = next.map((train) => {
        const elapsed = scheduled.includes(train) ? 0 : Math.max(0, now - fetched) / 1000;
        const prefix = train.etaSource === 'estimated' ? '예상 ' : '';
        const time = train.arrivalMessage === '곧 출발' ? '곧 출발' : train.etaSeconds === null ? '곧 도착' : formatEta(Math.max(0, train.etaSeconds - elapsed));
        return `${prefix}${time}`;
      });
    if (!times.length && timetable.data && !timetable.data.stale) {
      const lastTrains = normalized.scheduled
        .filter((entry) => direction === 'all' || entry.direction === direction)
        .flatMap((entry) => entry.trains.filter((train) =>
          matchesSubwayDestination(alert, train.destination) && (!alert.expressOnly || train.isExpress),
        ).slice(-1));
      if (lastTrains.length && lastTrains.every((train) => now > getScheduledDepartureAt(train.departureTime, now))) {
        times = ['운행 종료'];
      }
    }
  }
  const vehicle = props.transport === 'bus' ? '버스' : '열차';
  const ended = times[0] === '운행 종료';
  const pending = !times[0] && (refreshing || query.isFetching);
  if (ended) return <Text style={type.strong}>오늘 운행이 끝났어요</Text>;
  return (
    <View style={s.rows}>
      {(times.length > 1 ? [0, 1] : [0]).map((index) => {
        const time = times[index] && times[index] !== '—' ? times[index] : undefined;
        const live = time && /분|초|곧/.test(time) && !/예상|배차|약/.test(time);
        return (
          <View key={index} style={s.row}>
            <Text numberOfLines={2} style={[type.body, s.label]}>
              {[`${index ? '다음' : '이번'} ${vehicle}`, notes[index]].filter(Boolean).join(' · ')}
            </Text>
            {pending ? (
              <View style={s.pending}><ArrivalTimeIndicator alignRight /></View>
            ) : (
              <Text
                numberOfLines={1}
                style={[index ? type.strong : type.number, s.time, live && !index && { color: /곧/.test(time) ? tone.danger : tone.accent }]}
              >
                {time ?? '정보 없음'}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** 예약 자체를 유지한 채 오늘 받을 알림만 제어한다. */
export function AlertTodayControl(props: Props & { busy: boolean; editing?: boolean; onLongPress?: () => void }) {
  const { alert } = props;
  const client = useQueryClient();
  const setError = useAppStore((state) => state.setAlertRuntimeError);
  const control = useMutation({
    mutationFn: (paused: boolean) => setNotificationPause(props.transport, alert.id, paused),
    onSuccess: (result) => {
      const key = props.transport === 'bus' ? ['alerts', 'list'] : ['subway-alerts'];
      client.setQueryData<(BusAlert | SubwayAlert)[]>(key, (items) =>
        items?.map((item) =>
          item.id === alert.id
            ? { ...item, notificationControl: result.notificationControl }
            : item,
        ),
      );
      setError(null);
      void client.invalidateQueries({ queryKey: key });
    },
    onError: () => setError('알림 설정을 변경하지 못했어요. 연결을 확인해주세요.'),
  });
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      const refresh = () => setNow(Date.now());
      refresh();
      const timer = setInterval(refresh, 60_000);
      const subscription = AppState.addEventListener('change', refresh);
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, []),
  );
  // 알림 자체가 꺼져 있으면 오늘만 제어할 대상이 없다.
  if (!alert.enabled) return null;
  const paused = Boolean(notificationPause(alert.notificationControl, props.kind, now));
  return (
    <AlertTodayChoice
      disabled={props.busy || props.editing || control.isPending}
      value={!paused}
      onChange={(active) => control.mutate(!active)}
      onLongPress={props.onLongPress}
    />
  );
}

const s = StyleSheet.create({
  rows: { gap: space.s },
  row: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: space.s },
  label: { flex: 1 },
  time: { flexShrink: 0, color: palette.grey800, fontVariant: ['tabular-nums'] },
  pending: { height: 28, justifyContent: 'center' },
});
