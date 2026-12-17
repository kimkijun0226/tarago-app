import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { SetupHeader } from '@/shared/ui/setup-header';
import { space, tone, type } from '@/shared/ui/design';
import { BottomBar, Button, Card } from '@/shared/ui/tds';
import { AlertTargetSummary } from '@/features/bus-alert/ui/alert-target-summary';
import { useRecoveryStore } from '@/shared/model/recovery-store';
import { useSubwayStation, useSubwayTimetable } from '@/features/subway/model/use-subway-station';
import { useSubwayArrivals } from '@/features/subway/model/use-subway-arrivals';
import { hasSubwayExpress, subwayAlertOptions } from '@/features/subway/model/subway-direction';
import { SubwayDestinationPicker } from '@/features/subway/ui/subway-destination-picker';
import { LINE_COLORS } from '@/features/subway/model/subway-line-colors';
import { useWidgetSelection } from '../model/widget-selection';

type Direction = Parameters<typeof SubwayDestinationPicker>[0]['value'];

/** 지도에서 고른 호선의 방면과 행선지를 선택한 뒤 즐겨찾기만 저장한다. 뒤로가기는 지도 선택을 유지한다. */
export function WidgetDirectionScreen() {
  const params = useLocalSearchParams<{
    stationName?: string;
    lineId?: string;
    lineName?: string;
  }>();
  const stationName = typeof params.stationName === 'string' ? params.stationName : '';
  const lineId = typeof params.lineId === 'string' ? params.lineId : '';
  const station = useSubwayStation(stationName);
  const line = station.data?.lines.find((item) => item.lineId === lineId);
  const live = useSubwayArrivals(stationName);
  const timetable = useSubwayTimetable(
    stationName,
    lineId,
    'today',
  );
  const options = subwayAlertOptions(line, live.data?.arrivals ?? [], timetable.data?.directions);
  const [direction, setDirection] = useState<Direction>({ direction: '' });
  const { busy, hydrated } = useWidgetSelection();
  const operation = useRef(false);
  const choose = async () => {
    const next = direction;
    if (
      !line ||
      !next.direction ||
      next.destinations?.length === 0 ||
      operation.current ||
      busy ||
      !hydrated
    )
      return;
    operation.current = true;
    try {
      const saved = await useWidgetSelection.getState().add({
        id: `subway:${stationName}:${line.lineId}:${next.direction}${next.destinations ? `:${encodeURIComponent(JSON.stringify([...next.destinations].sort()))}` : ''}${next.expressOnly ? ':express' : ''}`,
        transport: 'subway',
        title: line.lineName,
        color: LINE_COLORS[line.lineName] ?? line.color,
        stationName,
        lineId: line.lineId,
        direction: next.direction,
        expressOnly: next.expressOnly,
        destination: next.destination,
        destinations: next.destinations,
        directionLabel: next.nextStationName
          ? `${next.nextStationName.replace(/역$/, '')}역 방면`
          : `${next.direction} 방면`,
      });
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
    } finally {
      operation.current = false;
    }
  };
  return (
    <SafeAreaView style={s.page}>
      <View style={s.header}>
        <SetupHeader
          current={2}
          labels={['교통수단', '지도 선택', '방면·행선지']}
          headerTitle={'즐겨찾기 추가'}
          title={direction.direction ? '어디행 열차를 볼까요?' : '어느 방면을 추가할까요?'}
          onBack={() => router.back()}
          disabled={busy}
        />
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <AlertTargetSummary
          transport="subway"
          title={`${stationName.replace(/역$/, '')}역`}
          subtitle={line?.lineName ?? params.lineName ?? ''}
        />
        {station.isLoading || (options.length <= 1 && (live.isLoading || timetable.isLoading)) ? (
          <Card><ListSkeleton rows={3} /></Card>
        ) : null}
        {line && !(options.length <= 1 && (live.isLoading || timetable.isLoading)) && (
          <Card><SubwayDestinationPicker
            options={options}
            value={direction}
            onChange={setDirection}
            supportsExpress={(target) => hasSubwayExpress(line, live.data?.arrivals ?? [], timetable.data?.directions, target)}
            disabled={busy || !hydrated}
          /></Card>
        )}
        {(station.isError || (options.length <= 1 && live.isError && timetable.isError)) && (
          <Button
            variant="surface"
            title="방면 다시 조회"
            onPress={() => {
              void station.refetch();
              void live.refetch();
              void timetable.refetch();
            }}
          />
        )}
        {!station.isPending && !station.isError && !line && (
          <Text style={type.body}>호선을 다시 선택해주세요.</Text>
        )}
      </ScrollView>
      <BottomBar>
        <Button
          title="즐겨찾기 추가"
          accessibilityLabel="선택한 행선지 즐겨찾기 추가"
          busy={busy}
          disabled={!line || !direction.direction || direction.destinations?.length === 0 || !hydrated}
          onPress={() => void choose()}
        />
      </BottomBar>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: tone.page },
  header: { paddingHorizontal: space.m },
  content: { paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: space.l, gap: space.m },
});
