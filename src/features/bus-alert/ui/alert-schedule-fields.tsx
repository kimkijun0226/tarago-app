import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { round, space, tone, type } from '@/shared/ui/design';
import { Button, Card } from '@/shared/ui/tds';
import { RevealSection } from '@/shared/ui/reveal-section';
import { AlertChoice, AlertWeekdays } from './alert-components';
import { AlertTimeRange } from './alert-time-field';
import { AlertScheduleSummary } from './alert-schedule-summary';

type Schedule = {
  id?: string;
  days: number[];
  startTime: string;
  endTime: string;
  notificationStages?: number[];
  advanceRepeatMinutes?: 5 | 10;
};

/** 도착까지 남은 분을 기준으로 반복 시점과 직전 알림을 기존 발송 단계에 저장한다. */
function stagesFor(minutes: number, interval: number, urgent: boolean) {
  const stages = [minutes];
  if (interval) for (let n = minutes - interval; n > 0; n -= interval) stages.push(n);
  if (urgent) for (let n = Math.min(5, minutes); n >= 0; n--) stages.push(n);
  return [...new Set(stages)].sort((a, b) => b - a);
}

export function AlertScheduleFields({
  value,
  onChange,
  threshold,
  onThresholdChange,
  disabled = false,
  order = 1,
  onComplete,
  transport = 'bus',
}: {
  value: Schedule;
  onChange: (value: Schedule) => void;
  threshold: string;
  onThresholdChange: (value: string) => void;
  disabled?: boolean;
  order?: number;
  onComplete?: () => void;
  transport?: 'bus' | 'subway';
}) {
  const [step, setStep] = useState(value.id ? 3 : 0);
  const initialUrgent = Array.from(
    { length: Math.min(5, Number(threshold)) + 1 },
    (_, n) => n,
  ).every((n) => value.notificationStages?.includes(n));
  const [interval, setInterval] = useState<number | null>(() =>
    !value.id
      ? null
      : (value.advanceRepeatMinutes ??
        [5, 10].find(
          (n) =>
            JSON.stringify(stagesFor(Number(threshold), n, initialUrgent)) ===
            JSON.stringify([...(value.notificationStages ?? [])].sort((a, b) => b - a)),
        ) ??
        0),
  );
  const [urgent, setUrgent] = useState<boolean | null>(value.id ? initialUrgent : null);
  const minutes = Number(threshold);
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 60;
  const scheduleValid =
    value.days.length > 0 &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime) &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime) &&
    value.startTime !== value.endTime;
  const update = (nextMinutes: number, nextInterval: number, nextUrgent: boolean) => {
    onChange({
      ...value,
      advanceRepeatMinutes: undefined,
      notificationStages: stagesFor(nextMinutes, nextInterval, nextUrgent),
    });
  };
  const selectMinutes = (next: string) => {
    onThresholdChange(next);
    const number = Number(next);
    if (Number.isInteger(number) && number >= 1 && number <= 60) {
      const nextInterval = interval !== null && interval >= number ? null : interval;
      setInterval(nextInterval);
      if (interval !== null && nextInterval === null) setStep(2);
      if (nextInterval !== null && urgent !== null) update(number, nextInterval, urgent);
    }
  };
  return (
    <>
      <RevealSection order={order}>
        <Card>
          <Text style={type.title}>요일과 시간</Text>
          <AlertWeekdays
            days={value.days}
            disabled={disabled}
            onChange={(days) => onChange({ ...value, days })}
          />
          <AlertTimeRange
            startTime={value.startTime}
            endTime={value.endTime}
            disabled={disabled}
            onChange={(times) => onChange({ ...value, ...times })}
          />
          {step === 0 && (
            <Button variant="weak" title="다음" disabled={disabled || !scheduleValid} onPress={() => setStep(1)} />
          )}
        </Card>
      </RevealSection>
      {step >= 1 && (
        <RevealSection order={0}>
          <Card>
            <Text style={type.title}>몇 분 전부터 알려드릴까요?</Text>
            <View style={s.choices}>
              {[10, 30, 60].map((n) => (
                <View key={n} style={s.choice}><AlertChoice
                  label={`${n}분 전`}
                  selected={minutes === n}
                  disabled={disabled}
                  onPress={() => {
                    selectMinutes(String(n));
                    setStep((current) => Math.max(2, current));
                  }}
                /></View>
              ))}
            </View>
            <View style={s.custom}>
              <Text style={[type.strong, { flex: 1 }]}>직접 입력</Text>
              <TextInput
                accessibilityLabel="알림 시작, 1분에서 60분 전"
                value={threshold}
                editable={!disabled}
                keyboardType="number-pad"
                maxLength={2}
                onChangeText={selectMinutes}
                style={s.input}
              />
              <Text style={type.strong}>분 전</Text>
              {step === 1 && (
                <Button variant="weak" title="선택" disabled={disabled || !valid} onPress={() => setStep(2)} />
              )}
            </View>
          </Card>
        </RevealSection>
      )}
      {step >= 2 && (
        <RevealSection order={0}>
          <Card>
            <Text style={type.title}>얼마나 자주 알려드릴까요?</Text>
            <View style={s.choices}>
              {[0, 10, 5].map((n) => (
                <View key={n} style={s.choice}><AlertChoice
                  label={n ? `${n}분마다` : '한 번만'}
                  selected={interval === n}
                  disabled={disabled || !valid || (n > 0 && n >= minutes)}
                  onPress={() => {
                    setInterval(n);
                    update(minutes, n, urgent ?? false);
                    setStep((current) => Math.max(3, current));
                  }}
                /></View>
              ))}
            </View>
          </Card>
        </RevealSection>
      )}
      {step >= 3 && (
        <RevealSection order={0}>
          <Card>
            <Text style={type.title}>도착 직전에는 더 자주 알려드릴까요?</Text>
            <View style={{ gap: space.s }}>
              {[false, true].map((active) => (
                <AlertChoice
                  key={String(active)}
                  label={active ? `${Math.min(5, minutes)}분 전부터 1분마다` : '괜찮아요'}
                  selected={urgent === active}
                  disabled={disabled || !valid || interval === null}
                  onPress={() => {
                    if (interval === null) return;
                    setUrgent(active);
                    update(minutes, interval, active);
                    setStep(4);
                    onComplete?.();
                  }}
                />
              ))}
            </View>
          </Card>
        </RevealSection>
      )}
      {step >= 4 && valid && scheduleValid && interval !== null && urgent !== null && (
        <RevealSection order={0}>
          <AlertScheduleSummary
            startTime={value.startTime}
            endTime={value.endTime}
            minutes={minutes}
            interval={interval}
            urgent={urgent}
            transport={transport}
          />
        </RevealSection>
      )}
    </>
  );
}
const s = StyleSheet.create({
  choices: { flexDirection: 'row', gap: space.s },
  choice: { flex: 1 },
  custom: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  input: {
    ...type.number,
    lineHeight: undefined,
    width: 72,
    height: 56,
    textAlign: 'center',
    backgroundColor: tone.well,
    borderRadius: round.control,
  },
});
