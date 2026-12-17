import { EditableAlertList } from '@/features/bus-alert/ui/editable-alert-list';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { AlertArrivalTimes, AlertTodayControl } from '@/features/bus-alert/ui/alert-arrival-times';
import {
  AlertNotice,
  SavedAlertCard,
  EmptyAlertCard,
} from '@/features/bus-alert/ui/alert-components';
import { alertConditions } from '@/features/bus-alert/model/alert-conditions';
import type { ComponentProps } from 'react';
import { useMinute } from '@/features/bus-alert/model/use-minute';
import { notificationPause } from '@/features/bus-alert/model/notification-actions';
import { LINE_COLORS } from '../model/subway-line-colors';
import { useSubwayStation } from '../model/use-subway-station';
import { useSubwayAlertPresentation } from '../model/use-subway-alert-presentation';
import { subwayAlertSubtitle } from '../model/subway-direction';
import type { SubwayAlert } from '../model/subway-alert';
import type { useSubwayAlertScreen } from '../model/use-subway-alert-screen';
import { SubwayAlertEditor } from './subway-alert-editor';

/** 공통 알림 페이지 안에서 지하철 목록·편집 내용만 렌더한다. */
export function SubwayAlertsPanel({
  state,
  all = false,
  scrollableRef,
  onDragActive,
  dismissVersion,
  onScheduleReady,
}: {
  onScheduleReady?: () => void;
  state: ReturnType<typeof useSubwayAlertScreen>;
  all?: boolean;
  scrollableRef?: import('react-native-reanimated').AnimatedRef<import('react-native').ScrollView>;
  onDragActive?: (active: boolean) => void;
  dismissVersion?: number;
}) {
  const { draft, busy, list, kind: selectedKind } = state;
  const kind = selectedKind;
  const visibleAlerts = all ? (list.data ?? []) : state.visibleAlerts;
  const hasActiveAlerts = list.data?.some(
    (a) => a.enabled && (a.scheduledEnabled !== false || a.proximityEnabled),
  );
  const warning = hasActiveAlerts
    ? (state.warning ??
      (state.pushStatus?.ready === false ? '알림을 받으려면 알림 연결을 확인해주세요.' : null))
    : null;
  return (
    <>
      {(all || draft) && (
        <AlertNotice
          source="subway-push"
          action="알림 다시 연결"
          disabled={busy}
          onAction={() => state.reconnect()}
        >
          {warning}
        </AlertNotice>
      )}
      {draft ? (
        <>
          <SubwayAlertEditor
            draft={draft}
            setDraft={state.setDraft}
            threshold={state.threshold}
            setThreshold={state.setThreshold}
            disabled={busy}
            onScheduleReady={onScheduleReady}
          />
        </>
      ) : !all ? (
        <EmptyAlertCard transport="subway" kind={kind} disabled={busy} />
      ) : list.isPending ? (
        <ListSkeleton variant="alert" />
      ) : (
        <>
          {visibleAlerts.length > 0 && (
            <EditableAlertList transport="subway" scrollableRef={scrollableRef} onDragActive={onDragActive} dismissVersion={dismissVersion} items={visibleAlerts} disabled={busy} render={(alert, editing, beginEditing) => {
              const kind = all
                ? alert.scheduledEnabled !== false
                  ? 'time'
                  : 'location'
                : selectedKind;
              return (
                <SubwaySavedCard
                  editing={editing}
                  onLongPress={beginEditing}
                  alert={alert}
                  kind={kind}
                  conditions={alertConditions(alert)}
                  notice={alert.enabled && state.pushStatus?.ready === false ? '알림 연결이 필요해요' : undefined}
                  enabled={alert.enabled}
                  busy={busy}
                  onToggle={(enabled) => void state.persist({ ...alert, enabled })}
                  onEdit={() => state.edit(alert)}
                  onDelete={() => state.deleteAlert(alert)}
                />
              );
            }} />
          )}
        </>
      )}
    </>
  );
}

function SubwaySavedCard({
  alert,
  kind,
  ...props
}: { alert: SubwayAlert; kind: 'time' | 'location' } & Omit<
  ComponentProps<typeof SavedAlertCard>,
  'routeName' | 'color' | 'place' | 'heading' | 'arrivalTime' | 'arrivalDetails' | 'pausedToday' | 'transport' | 'todayControl'
>) {
  const presentation = useSubwayAlertPresentation(alert);
  const lineName = alert.lineName ?? alert.lineId;
  // 앱에 색이 없는 노선만 서버 색을 조회한다.
  const station = useSubwayStation(LINE_COLORS[lineName] ? '' : alert.stationName);
  const now = useMinute();
  return (
    <SavedAlertCard
      {...props}
      transport="subway"
      todayControl={
        <AlertTodayControl transport="subway" alert={alert} kind={kind} busy={props.busy} editing={props.editing} />
      }
      routeName={lineName}
      color={LINE_COLORS[lineName] ?? station.data?.lines.find((line) => line.lineId === alert.lineId)?.color}
      place={`${alert.stationName.replace(/역$/, '')}역`}
      // 노선은 이름표가 보여주므로 방면과 행선지만 남긴다.
      heading={subwayAlertSubtitle(presentation).split(' · ').slice(1).join(' · ').replace(' · 모든 행선지', '')}
      pausedToday={Boolean(notificationPause(alert.notificationControl, kind, now))}
      arrivalTime={<AlertArrivalTimes transport="subway" alert={alert} kind={kind} />}
      arrivalDetails={<AlertArrivalTimes detail transport="subway" alert={alert} kind={kind} />}
    />
  );
}
