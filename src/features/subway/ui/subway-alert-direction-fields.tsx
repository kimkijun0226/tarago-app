import type { Dispatch, SetStateAction } from 'react';
import { Card } from '@/shared/ui/tds';
import { SubwayDestinationPicker } from './subway-destination-picker';
import { useSubwayStation, useSubwayTimetable } from '../model/use-subway-station';
import { hasSubwayExpress, subwayAlertOptions } from '../model/subway-direction';
import { useSubwayArrivals } from '../model/use-subway-arrivals';
import type { SubwayAlertDraft } from '../model/use-subway-alert-screen';

/** 호선 내 방면 필터는 선택 사항이며 모든 방면을 기본으로 지원한다. */
export function SubwayAlertDirectionFields({
  draft,
  setDraft,
  disabled,
}: {
  draft: SubwayAlertDraft;
  setDraft: Dispatch<SetStateAction<SubwayAlertDraft | null>>;
  disabled: boolean;
}) {
  const station = useSubwayStation(draft.stationName);
  const timetable = useSubwayTimetable(
    draft.stationName,
    draft.lineId,
    'today',
  );
  const line = station.data?.lines.find((item) => item.lineId === draft.lineId);
  const live = useSubwayArrivals(draft.stationName);
  const options = subwayAlertOptions(
    line,
    live.data?.arrivals ?? [],
    timetable.data?.directions,
    draft,
  );
  return (
    <Card>
      <SubwayDestinationPicker
        options={options}
        value={draft}
        disabled={disabled}
        supportsExpress={(target) => hasSubwayExpress(line, live.data?.arrivals ?? [], timetable.data?.directions, target)}
        onChange={(next) =>
          setDraft(
            (current) =>
              current && { ...current, destination: undefined, destinations: undefined, expressOnly: undefined, ...next },
          )
        }
      />
    </Card>
  );
}
