import type { Dispatch, SetStateAction } from 'react';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { SetupPage } from '@/shared/ui/setup-pager';
import { Button } from '@/shared/ui/tds';
import { AlertSetupFlow, type AlertFlowProps, type AlertQuestion } from '@/features/bus-alert/ui/alert-setup-flow';
import { destinationLabel, hasSubwayExpress, stationLabel, subwayAlertOptions, trainTypeLabel } from '../model/subway-direction';
import { useSubwayAlertPresentation } from '../model/use-subway-alert-presentation';
import type { SubwayAlertDraft } from '../model/use-subway-alert-screen';
import { useSubwayArrivals } from '../model/use-subway-arrivals';
import { useSubwayStation, useSubwayTimetable } from '../model/use-subway-station';
import { SubwayDirectionChoices, SubwayTrainPage, type SubwayTarget } from './subway-destination-picker';

/** 지하철 알림의 입력 UI. 방면은 지도에서 고르고, 어떤 열차를 볼지부터 묻는다. */
export function SubwayAlertEditor({ draft, setDraft, threshold, setThreshold, ...flow }: AlertFlowProps & {
  draft: SubwayAlertDraft;
  setDraft: Dispatch<SetStateAction<SubwayAlertDraft | null>>;
  threshold: string;
  setThreshold: (value: string) => void;
}) {
  const presentation = useSubwayAlertPresentation(draft);
  const station = useSubwayStation(draft.stationName);
  const timetable = useSubwayTimetable(draft.stationName, draft.lineId, 'today');
  const live = useSubwayArrivals(draft.stationName);
  const line = station.data?.lines.find((item) => item.lineId === draft.lineId);
  const arrivals = live.data?.arrivals ?? [];
  const options = subwayAlertOptions(line, arrivals, timetable.data?.directions, draft);
  const loading = options.length <= 1 && (station.isLoading || timetable.isLoading || live.isLoading);
  const status = loading ? (
    <ListSkeleton rows={3} />
  ) : options.length <= 1 ? (
    <Button
      variant="weak"
      title="열차 정보 다시 조회"
      onPress={() => {
        void station.refetch();
        void timetable.refetch();
        void live.refetch();
      }}
    />
  ) : null;
  const change = (patch: Partial<SubwayTarget>) =>
    setDraft((current) => current && ({ ...current, destination: undefined, ...patch }));
  const names = draft.destinations ?? (draft.destination ? [draft.destination] : []);
  const trains = names.length
    ? `${destinationLabel(names[0])}${names.length > 1 ? ` 외 ${names.length - 1}곳` : ''}`
    : '모든 열차';
  const extra: AlertQuestion[] = [
    {
      key: 'direction',
      label: '방면',
      cardOnly: true,
      value: draft.direction === 'all'
        ? '모든 방면'
        : presentation.nextStationName ? stationLabel(presentation.nextStationName) : draft.direction,
      icon: { ios: 'signpost.right', android: 'signpost' },
      page: ({ eyebrow, answer }) => (
        <SetupPage eyebrow={eyebrow} title="어느 방면으로 가나요?">
          <SubwayDirectionChoices
            options={options}
            value={draft.direction}
            disabled={flow.busy}
            onSelect={(target) => {
              change({ expressOnly: undefined, localOnly: undefined, destinations: undefined, ...target });
              answer();
            }}
          />
          {status}
        </SetupPage>
      ),
    },
    ...(draft.direction === 'all' ? [] : [{
      key: 'train',
      label: '열차',
      value: [trainTypeLabel(draft), trains].filter(Boolean).join(' · ').replace('만 · 모든 열차', '만'),
      icon: { ios: 'tram', android: 'train' },
      page: ({ eyebrow, answered, answer }) => (
        <SubwayTrainPage
          eyebrow={eyebrow}
          options={options}
          direction={draft.direction}
          value={answered ? draft : undefined}
          express={hasSubwayExpress(line, arrivals, timetable.data?.directions, { direction: draft.direction })}
          disabled={flow.busy}
          status={status}
          onSelect={(next) => {
            change(next);
            answer();
          }}
        />
      ),
    } satisfies AlertQuestion]),
  ];
  const name = `${draft.stationName.replace(/역$/, '')}역`;
  return (
    <AlertSetupFlow
      {...flow}
      transport="subway"
      heading={draft.destinationNames?.[0] ? draft.destinationNames[0].replace(/행?$/, '행') : draft.direction}
      target={`${name} · ${draft.lineName ?? draft.lineId}`}
      place={name}
      defaultName={`${draft.lineName ?? draft.lineId} ${name}`}
      settings={draft}
      scheduled={draft.scheduledEnabled !== false}
      proximity={Boolean(draft.proximityEnabled)}
      threshold={threshold}
      onThresholdChange={setThreshold}
      onChange={(patch) => setDraft((current) => current && ({ ...current, ...patch } as SubwayAlertDraft))}
      extra={extra}
    />
  );
}
