import { space, type } from '@/shared/ui/design';
import { Card, Switch } from '@/shared/ui/tds';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { AlertSetupNote } from '@/features/bus-alert/ui/alert-components';
import { RevealSection } from '@/shared/ui/reveal-section';
import { AlertVoiceField } from '@/features/bus-alert/ui/alert-voice-field';
import { AlertTargetSummary } from '@/features/bus-alert/ui/alert-target-summary';
import { Text, View } from 'react-native';
import type { AlertDraft, AlertKind } from '../model/alert-form';
import { AlertLocationFields } from './alert-location-fields';
import { AlertScheduleFields } from './alert-schedule-fields';

/** 버스 알림의 입력 UI. 서버 저장과 권한 확인은 컨트롤러 훅이 담당한다. */
export function AlertEditorForm({
  draft,
  setDraft,
  kind,
  threshold,
  setThreshold,
  disabled = false,
  onScheduleReady,
}: {
  draft: AlertDraft;
  setDraft: Dispatch<SetStateAction<AlertDraft | null>>;
  kind: AlertKind;
  threshold: string;
  setThreshold: Dispatch<SetStateAction<string>>;
  disabled?: boolean;
  onScheduleReady?: () => void;
}) {
  const [scheduleComplete, setScheduleComplete] = useState(Boolean(draft.id));
  const showSchedule = draft.scheduledEnabled ?? kind === 'time';
  const showLocation = draft.proximityEnabled ?? kind === 'location';
  return (
    <>
      <RevealSection order={0}>
        <AlertTargetSummary
          transport="bus"
          title={`${draft.busNumber}번 버스`}
          subtitle={draft.stop.name}
        />
      </RevealSection>

      {showSchedule && (
        <>
          <AlertScheduleFields
            value={draft}
            onComplete={() => {
              setScheduleComplete(true);
              onScheduleReady?.();
            }}
            threshold={threshold}
            disabled={disabled}
            onThresholdChange={setThreshold}
            onChange={(value) => setDraft((current) => current && { ...current, ...value })}
          />
        </>
      )}
      {showLocation && (
        <RevealSection order={showSchedule ? 4 : 1}>
          <AlertLocationFields
            days={draft.days}
            radius={draft.radius}
            disabled={disabled}
            showDays={!showSchedule}
            repeatMinutes={draft.repeatMinutes ?? 5}
            onRepeatMinutesChange={(repeatMinutes) => setDraft({ ...draft, repeatMinutes })}
            onDaysChange={(days) => setDraft({ ...draft, days })}
            onRadiusChange={(radius) => setDraft({ ...draft, radius })}
          />
        </RevealSection>
      )}
      {(!showSchedule || scheduleComplete) && (
        <>
          <RevealSection order={5}>
            <AlertVoiceField
              busNumber={draft.busNumber}
              profile={draft.voiceProfile ?? 'clear-young'}
              onProfileChange={(voiceProfile) =>
                setDraft((current) => current && { ...current, voiceProfile })
              }
              enabled={draft.voiceEnabled ?? Boolean(draft.id)}
              disabled={disabled}
              onChange={(voiceEnabled) =>
                setDraft((current) => current && { ...current, voiceEnabled })
              }
            />
          </RevealSection>
          <RevealSection order={6}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, gap: space.s }}>
                <Text style={type.title}>차량번호 표시</Text>
                <Text style={type.body}>번호판 뒤 4자리를 함께 알려드려요.</Text>
              </View>
              <Switch
                label="버스 번호판 뒤 4자리 표시"
                disabled={disabled}
                value={draft.showVehicleNumber ?? Boolean(draft.id)}
                onChange={(showVehicleNumber) => setDraft({ ...draft, showVehicleNumber })}
              />
            </Card>
          </RevealSection>
          <AlertSetupNote scheduled={showSchedule} proximity={showLocation} />
        </>
      )}
    </>
  );
}
