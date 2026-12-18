import type { Dispatch, SetStateAction } from 'react';
import type { AlertDraft, AlertKind } from '../model/alert-form';
import { AlertSetupFlow, type AlertFlowProps } from './alert-setup-flow';

/** 버스 알림의 입력 UI. 서버 저장과 권한 확인은 컨트롤러 훅이 담당한다. */
export function AlertEditorForm({ draft, setDraft, kind, threshold, setThreshold, ...flow }: AlertFlowProps & {
  draft: AlertDraft;
  setDraft: Dispatch<SetStateAction<AlertDraft | null>>;
  kind: AlertKind;
  threshold: string;
  setThreshold: Dispatch<SetStateAction<string>>;
}) {
  return (
    <AlertSetupFlow
      {...flow}
      transport="bus"
      target={`${draft.busNumber}번 · ${draft.stop.name}`}
      place={`${draft.stop.name} 정류장`}
      defaultName={`${draft.busNumber} ${draft.stop.name}`}
      settings={draft}
      scheduled={draft.scheduledEnabled ?? kind === 'time'}
      proximity={draft.proximityEnabled ?? kind === 'location'}
      threshold={threshold}
      onThresholdChange={setThreshold}
      onChange={(patch) => setDraft((current) => current && ({ ...current, ...patch } as AlertDraft))}
    />
  );
}
