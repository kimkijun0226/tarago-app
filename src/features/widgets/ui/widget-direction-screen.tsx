import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { SetupHeader } from '@/shared/ui/setup-header';
import { tone, type } from '@/shared/ui/design';
import { SetupPage, SetupPager } from '@/shared/ui/setup-pager';
import { Button } from '@/shared/ui/tds';
import { useRecoveryStore } from '@/shared/model/recovery-store';
import { useSubwayStation, useSubwayTimetable } from '@/features/subway/model/use-subway-station';
import { useSubwayArrivals } from '@/features/subway/model/use-subway-arrivals';
import { hasSubwayExpress, subwayAlertOptions } from '@/features/subway/model/subway-direction';
import { SubwayDirectionChoices, SubwayTrainPage, type SubwayTarget } from '@/features/subway/ui/subway-destination-picker';
import { subwayLineColor } from '@/features/subway/model/subway-line-colors';
import { useWidgetSelection } from '../model/widget-selection';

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
  const [direction, setDirection] = useState<SubwayTarget>({ direction: '' })
  const [page, setPage] = useState<'direction' | 'train'>('direction');
  const { busy, hydrated } = useWidgetSelection();
  const operation = useRef(false);
  const choose = async (next: SubwayTarget) => {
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
        id: `subway:${stationName}:${line.lineId}:${next.direction}${next.destinations ? `:${encodeURIComponent(JSON.stringify([...next.destinations].sort()))}` : ''}${next.expressOnly ? ':express' : next.localOnly ? ':local' : ''}`,
        transport: 'subway',
        title: line.lineName,
        color: subwayLineColor(line.lineName, line.color),
        stationName,
        lineId: line.lineId,
        direction: next.direction,
        expressOnly: next.expressOnly,
        localOnly: next.localOnly,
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
  const loading = station.isLoading || (options.length <= 1 && (live.isLoading || timetable.isLoading));
  const status = loading ? (
    <ListSkeleton rows={3} />
  ) : station.isError || (options.length <= 1 && live.isError && timetable.isError) ? (
    <Button
      variant="weak"
      title="방면 다시 조회"
      onPress={() => {
        void station.refetch();
        void live.refetch();
        void timetable.refetch();
      }}
    />
  ) : !line ? (
    <Text style={type.body}>호선을 다시 선택해주세요.</Text>
  ) : null;
  const locked = busy || !hydrated;
  const back = () => (page === 'train' ? setPage('direction') : router.back());
  return (
    <SafeAreaView style={s.page}>
      <SetupHeader
        title={`${stationName.replace(/역$/, '')}역 · ${line?.lineName ?? params.lineName ?? ''}`}
        onBack={back}
        disabled={busy}
        steps={{ labels: ['교통수단', '역', '방면', '열차'], current: page === 'train' ? 3 : 2 }}
      />
      <SetupPager pageKey={page} index={page === 'train' ? 1 : 0} onBack={page === 'train' && !busy ? back : undefined}>
        {(key) => key === 'train' ? (
          <SubwayTrainPage
            options={options}
            direction={direction.direction}
            express={hasSubwayExpress(line, live.data?.arrivals ?? [], timetable.data?.directions, { direction: direction.direction })}
            disabled={locked}
            status={status}
            onSelect={(trains) => void choose({ ...direction, ...trains })}
          />
        ) : (
          <SetupPage title="어느 방면으로 가나요?">
            {loading ? null : (
              <SubwayDirectionChoices
                options={options}
                value={direction.direction}
                disabled={locked}
                onSelect={(next) => {
                  setDirection(next);
                  setPage('train');
                }}
              />
            )}
            {status}
          </SetupPage>
        )}
      </SetupPager>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: tone.page } });
