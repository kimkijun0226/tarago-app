import { normalizeSubwayLineName } from '@/features/subway/model/subway-symbol-caption';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { useMapSelection, type MapSelectionMode } from '@/features/map/model/map-selection';
import { SetupSteps } from '@/shared/ui/setup-header';
import { SetupPage, SetupPager } from '@/shared/ui/setup-pager';
import { useWidgetSelection } from '@/features/widgets/model/widget-selection';
import type { WidgetTarget } from '@/features/widgets/model/widget-configuration';
import { useRecoveryStore } from '@/shared/model/recovery-store';
import { appShadows } from '@/shared/ui/theme';
import type { SharedValue } from 'react-native-reanimated';
import { MapBottomSheet, type MapSheetSnap } from '@/shared/ui/map-bottom-sheet';
/** @fileoverview 알림과 즐겨찾기에 넣을 정류소·버스 또는 역·호선·방면을 지도와 목록에서 하나씩 고르는 시트. */
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import type { BusStop } from '@/features/bus-stop/api/get-nearby-bus-stops';
import { useBusArrivals } from '@/features/bus-stop/model/use-bus-arrivals';
import { formatEta, getBusRouteBadge, groupBusArrivals } from '@/features/bus-stop/model/bus-arrival';
import { normalizeBusStopNumber } from '@/features/bus-stop/model/bus-stop-number';
import { useSubwayArrivals } from '@/features/subway/model/use-subway-arrivals';
import {
  useSubwayMapStations,
  useSubwayStation,
  useSubwayTimetable,
} from '@/features/subway/model/use-subway-station';
import { SubwayDirectionChoices, type SubwayTarget } from '@/features/subway/ui/subway-destination-picker';
import { subwayLineColor } from '@/features/subway/model/subway-line-colors';
import { subwayAlertOptions } from '@/features/subway/model/subway-direction';
import { ChoiceCard } from '@/shared/ui/choice';
import { space, tone, type } from '@/shared/ui/design';
import { Button } from '@/shared/ui/tds';
import { VehicleDot } from '@/shared/ui/vehicle-icon';
import type { Point } from '@/features/mobility/api/mobility';

const distanceBetween = (from: Point, to: Point) => Math.round(Math.hypot(
  (to.latitude - from.latitude) * 111_320,
  (to.longitude - from.longitude) * 111_320 * Math.cos((from.latitude * Math.PI) / 180),
));
const distanceText = (meters: number) => meters < 10 ? '바로 앞' : meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)}km`;
const nearest = <T extends Point>(items: T[], position: Point, count: number) =>
  items
    .map((item) => ({ item, distance: distanceBetween(position, item) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count);
const plain = (name: string) => name.replace(/역$/, '');

/** 서버가 확인한 대상만 알림 초안에 전달한다. 좌표가 없는 위치 알림은 선택하지 않는다. */
export function AlertMapPicker({
  busStop,
  stationName,
  initialLineName,
  stationPoint,
  position,
  nearbyStops,
  onSelectStop,
  onSelectStation,
  onHeightChange,
  animatedPosition,
  mode = 'map',
}: {
  mode?: MapSelectionMode;
  busStop: BusStop | null;
  stationName: string | null;
  initialLineName?: string;
  stationPoint: Point | null;
  /** 목록을 가까운 순서로 놓을 기준 위치. */
  position: Point;
  /** 지금 지도에 보이는 정류소. */
  nearbyStops: BusStop[];
  onSelectStop: (stop: BusStop) => void;
  onSelectStation: (name: string, lineName: string, point?: Point) => void;
  onHeightChange: (height: number) => void;
  animatedPosition: SharedValue<number>;
}) {
  const selection = useMapSelection(mode);
  const isWidget = mode === 'widget';
  const [opening, setOpening] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setOpening(false);
    }, []),
  );
  const bus = useBusArrivals(busStop?.id ?? '', selection?.transport === 'bus');
  const station = useSubwayStation(stationName ?? '');
  const live = useSubwayArrivals(stationName ?? '', undefined, !isWidget);
  const mapStations = useSubwayMapStations();
  const [changingLine, setChangingLine] = useState(false);
  const [snap, setSnap] = useState<MapSheetSnap>('half');
  const lines = station.data?.lines ?? [];
  const line =
    lines.find((item) => item.lineName === normalizeSubwayLineName(initialLineName ?? '')) ??
    (!initialLineName && lines.length === 1 ? lines[0] : undefined);
  const timetable = useSubwayTimetable(
    stationName ?? '',
    line?.lineId ?? '',
    'today',
    !isWidget,
  );
  const options = subwayAlertOptions(
    line,
    live.data?.arrivals ?? [],
    timetable.data?.directions,
    { direction: selection?.resume?.direction ?? '' },
  );
  const point =
    mapStations.data?.find(
      (item) =>
        item.name.replace(/역$/, '') === stationName?.replace(/역$/, '') &&
        item.lineName === line?.lineName,
    ) ?? stationPoint;
  /** 같은 이름의 역은 하나로 묶고 지나는 호선을 함께 보여준다. */
  const nearbyStations = nearest(selection?.transport === 'subway' ? (mapStations.data ?? []) : [], position, 40)
    .reduce<{ name: string; point: Point; distance: number; lineNames: string[] }[]>((list, { item, distance }) => {
      const same = list.find((entry) => plain(entry.name) === plain(item.name));
      if (!same) list.push({ name: plain(item.name), point: { latitude: item.latitude, longitude: item.longitude }, distance, lineNames: [item.lineName] });
      else if (!same.lineNames.includes(item.lineName)) same.lineNames.push(item.lineName);
      return list;
    }, [])
    .slice(0, 12);
  const complete = useCallback(
    (params: Record<string, string>) => {
      if (!selection || opening || isWidget) return;
      setOpening(true);
      router.push({
        pathname: '/alert-setup',
        params: {
          destination: '',
          destinations: '',
          nextStationName: '',
          destinationNames: '',
          ...params,
          alertKind: selection.kind,
          alertTransport: selection.transport,
          requestId: String(Date.now()),
          alertId: '',
          returnTo: 'map-stack',
        },
      });
    },
    [selection, opening, isWidget],
  );
  const addWidget = async (item: WidgetTarget) => {
    if (opening || useWidgetSelection.getState().busy) return;
    setOpening(true);
    const saved = await useWidgetSelection.getState().add(item);
    setOpening(false);
    if (!saved) {
      useRecoveryStore.getState().show({
        source: 'widget-save',
        message:
          useWidgetSelection.getState().storageError ??
          '즐겨찾기를 저장하지 못했어요. 다시 시도해주세요.',
      });
      return;
    }
    useRecoveryStore.getState().clear('widget-save');
    useWidgetSelection.getState().finishMapSelection();
    router.dismissTo('/widgets');
  };
  const chooseDirection = (next: SubwayTarget) => {
    if (opening || !selection || !line || !stationName || (selection.kind === 'location' && !point))
      return;
    complete({
      stationName,
      lineId: line.lineId,
      lineName: line.lineName,
      direction: next.direction,
      ...(next.nextStationName ? { nextStationName: next.nextStationName } : {}),
      ...(next.destinationNames?.length
        ? { destinationNames: JSON.stringify(next.destinationNames) }
        : {}),
      ...(point ? { latitude: String(point.latitude), longitude: String(point.longitude) } : {}),
    });
  };
  if (!selection) return null;
  const isBus = selection.transport === 'bus';
  const step = isBus
    ? (busStop ? 'bus' : 'place')
    : !stationName ? 'place' : isWidget || changingLine || (station.data && !line) ? 'line' : 'direction';
  const order = isBus ? ['place', 'bus'] : ['place', 'line', 'direction'];
  const pageKey = `${selection.transport}:${step}`;
  const stopLabel = isBus ? '정류소' : '역';
  const labels = isWidget
    ? ['교통수단', stopLabel, isBus ? '버스' : '방면', ...(isBus ? [] : ['열차'])]
    : ['교통수단', '종류', stopLabel, isBus ? '버스' : '방면', '조건', '확인'];

  return (
    <MapBottomSheet
      compactHeight={160}
      snap={snap}
      onChangeSnap={setSnap}
      onHeightChange={onHeightChange}
      animatedPosition={animatedPosition}
      surfaceStyle={s.surface}
      toolbar={
        <View style={s.toolbar}>
          <SetupSteps labels={labels} current={(step === 'place' ? 1 : 2) + (isWidget ? 0 : 1)} progress={step === 'line' && !isWidget ? 0.5 : 1} />
        </View>
      }
    >
      <SetupPager pageKey={pageKey} index={order.indexOf(step)}>
        {(key) => {
          const page = key.split(':')[1];
          if (page === 'bus')
            return (
              <BusPage
                stop={busStop}
                disabled={opening}
                query={bus}
                onSelect={(group, stop) => {
                  if (isWidget) {
                    void addWidget({
                      id: `bus:${stop.id}:${group.routeId}:${group.stationSeq ?? ''}`,
                      transport: 'bus',
                      title: `${group.busNumber}번`,
                      color: getBusRouteBadge(group.routeType)?.color,
                      stationName: stop.name,
                      latitude: stop.latitude,
                      longitude: stop.longitude,
                      stationId: stop.id,
                      routeId: group.routeId,
                      stationSeq: group.stationSeq,
                      directionLabel: busDirection(group) ?? '방면 정보 없음',
                    });
                    return;
                  }
                  complete({
                    stationId: stop.id,
                    stationName: stop.name,
                    latitude: String(stop.latitude),
                    longitude: String(stop.longitude),
                    routeId: group.routeId,
                    busNumber: group.busNumber,
                    ...(group.stationSeq === undefined ? {} : { stationSeq: String(group.stationSeq) }),
                  });
                }}
              />
            );
          if (page === 'line')
            return (
              <SetupPage compact eyebrow={stationName ? `${plain(stationName)}역` : undefined} title="몇 호선을 타나요?">
                {lines.map((item) => (
                  <ChoiceCard
                    key={item.lineId}
                    label={item.lineName}
                    disabled={opening}
                    left={<VehicleDot transport="subway" size={40} color={subwayLineColor(item.lineName, item.color)} />}
                    onPress={() => {
                      setChangingLine(false);
                      if (stationName) onSelectStation(stationName, item.lineName);
                      if (isWidget && stationName) {
                        setOpening(true);
                        router.push({
                          pathname: '/widget-direction',
                          params: { stationName, lineId: item.lineId, lineName: item.lineName },
                        });
                      }
                    }}
                  />
                ))}
                {station.isPending ? <ListSkeleton rows={3} /> : station.isError ? (
                  <Button variant="weak" title="호선 다시 조회" onPress={() => void station.refetch()} />
                ) : null}
              </SetupPage>
            );
          if (page === 'direction') {
            const loading = options.length <= 1 && (station.isLoading || timetable.isLoading || live.isLoading);
            const unlocated = selection.kind === 'location' && !point;
            return (
              <SetupPage
                compact
                eyebrow={stationName ? `${plain(stationName)}역${line ? ` · ${line.lineName}` : ''}` : undefined}
                title="어느 방면으로 가나요?"
              >
                {loading ? <ListSkeleton rows={2} /> : (
                  <SubwayDirectionChoices
                    options={options}
                    value={selection.resume?.direction}
                    disabled={opening || unlocated}
                    onSelect={chooseDirection}
                  />
                )}
                {!loading && options.length <= 1 ? <Text style={type.body}>고를 수 있는 방면 정보가 없어요.</Text> : null}
                {unlocated && !loading ? <Text style={type.body}>역 위치를 확인한 뒤 고를 수 있어요.</Text> : null}
                {station.isError || timetable.isError || live.isError ? (
                  <Button
                    variant="weak"
                    title="방면 다시 조회"
                    onPress={() => {
                      void station.refetch();
                      void timetable.refetch();
                      void live.refetch();
                    }}
                  />
                ) : null}
                {lines.length > 1 ? (
                  <Button variant="neutral" title="다른 호선 고르기" disabled={opening} onPress={() => setChangingLine(true)} />
                ) : null}
              </SetupPage>
            );
          }
          return key.startsWith('bus') ? (
            <SetupPage compact title="어느 정류소에서 타나요?" description="지도에서 누르거나 아래에서 골라주세요.">
              {nearest(nearbyStops, position, 12).map(({ item, distance }) => {
                const number = normalizeBusStopNumber(item.arsId);
                return (
                  <ChoiceCard
                    key={item.id}
                    label={item.name}
                    description={number ?? undefined}
                    left={<VehicleDot transport="bus" size={40} color={tone.accent} />}
                    right={<Text style={type.strong}>{distanceText(distance)}</Text>}
                    onPress={() => onSelectStop(item)}
                  />
                );
              })}
              {!nearbyStops.length ? <Text style={type.body}>보이는 정류소가 없어요. 지도를 옮기거나 위에서 검색해주세요.</Text> : null}
            </SetupPage>
          ) : (
            <SetupPage compact title="어느 역에서 타나요?" description="지도에서 누르거나 아래에서 골라주세요.">
              {nearbyStations.map(({ name, point: at, distance, lineNames }) => (
                <ChoiceCard
                  key={name}
                  label={`${plain(name)}역`}
                  description={lineNames.join(' · ')}
                  left={<VehicleDot transport="subway" size={40} color={subwayLineColor(lineNames[0])} />}
                  right={<Text style={type.strong}>{distanceText(distance)}</Text>}
                  onPress={() => onSelectStation(name, lineNames.length === 1 ? lineNames[0] : '', at)}
                />
              ))}
              {mapStations.isPending ? <ListSkeleton rows={3} /> : null}
            </SetupPage>
          );
        }}
      </SetupPager>
    </MapBottomSheet>
  );
}

type BusGroup = ReturnType<typeof groupBusArrivals>[number];
const busDirection = ({ first }: BusGroup) => {
  const name = (first.direction || first.nextStopName)?.replace(/\s*방면$/, '').trim();
  return name ? `${name} 방면` : undefined;
};

/** 정류소를 지나는 버스. 뒤로 넘어가는 동안에도 마지막 정류소 내용을 유지한다. */
function BusPage({ stop, query, disabled, onSelect }: {
  stop: BusStop | null;
  query: ReturnType<typeof useBusArrivals>;
  disabled: boolean;
  onSelect: (group: BusGroup, stop: BusStop) => void;
}) {
  const groups = groupBusArrivals(query.data ?? []);
  const [shown, setShown] = useState({ stop, groups });
  if (stop && (shown.stop !== stop || shown.groups.length !== groups.length)) setShown({ stop, groups });
  const items = stop ? groups : shown.groups;
  return (
    <SetupPage compact eyebrow={(stop ?? shown.stop)?.name} title="어떤 버스를 타나요?">
      {items.map((group) => {
        const { first } = group;
        const time = formatEta(first.etaSeconds, first.serviceStatus, first.etaPrecision, first.etaSource, first).replace('배차 기준 ', '');
        return (
          <ChoiceCard
            key={`${group.routeId}:${group.stationSeq ?? ''}`}
            label={`${group.busNumber}번`}
            description={busDirection(group) ?? group.routeType}
            disabled={disabled}
            left={<VehicleDot transport="bus" size={40} color={getBusRouteBadge(group.routeType)?.color} />}
            right={time === '—' ? undefined : <Text style={type.strong}>{time}</Text>}
            onPress={() => { if (stop) onSelect(group, stop); }}
          />
        );
      })}
      {query.isPending && stop ? (
        <ListSkeleton rows={3} />
      ) : query.isError ? (
        <Button variant="weak" title="버스 정보 다시 조회" onPress={() => void query.refetch()} />
      ) : !items.length ? (
        <Text style={type.body}>고를 수 있는 버스가 없어요.</Text>
      ) : null}
    </SetupPage>
  );
}

const s = StyleSheet.create({
  surface: {
    borderWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    boxShadow: appShadows.floating,
  },
  toolbar: { paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: space.s },
});
