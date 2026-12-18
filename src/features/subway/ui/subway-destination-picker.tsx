import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChoiceCard } from '@/shared/ui/choice';
import { space, tone, type } from '@/shared/ui/design';
import { BottomBar, Button, Switch } from '@/shared/ui/tds';
import { SetupPage } from '@/shared/ui/setup-pager';
import { MotionCheck } from '@/shared/ui/motion';
import { destinationLabel, subwayDestinationKey, type subwayAlertOptions } from '../model/subway-direction';

type Options = ReturnType<typeof subwayAlertOptions>;
export type SubwayTarget = {
  direction: string;
  expressOnly?: boolean;
  destination?: string;
  destinations?: string[];
  nextStationName?: string;
  destinationNames?: string[];
};

/** 방면 하나를 고르면 바로 답이 된다. */
export function SubwayDirectionChoices({ options, value, disabled, onSelect }: {
  options: Options;
  value?: string;
  disabled?: boolean;
  onSelect: (target: SubwayTarget) => void;
}) {
  return options
    .filter((option) => option.direction !== 'all' && !option.destination)
    .map((option) => (
      <ChoiceCard
        key={option.key}
        label={option.title.replace(' · 전체', '')}
        description={option.direction}
        selected={option.direction === value}
        disabled={disabled}
        onPress={() => onSelect({
          direction: option.direction,
          nextStationName: option.nextStationName,
          destinationNames: option.destinationNames,
        })}
      />
    ));
}

const namesOf = (target?: SubwayTarget) =>
  target?.destinations ?? (target?.destination ? [target.destination] : undefined);

/** 고른 방면으로 가는 열차를 정한다. 전체와 급행은 바로 답이 되고, 행선지를 골라 담을 때만 완료 버튼을 쓴다. */
export function SubwayTrainPage({ eyebrow, status, options, direction, value, express, disabled = false, onSelect }: {
  eyebrow?: string;
  /** 목록을 아직 받지 못했을 때의 안내. */
  status?: ReactNode;
  options: Options;
  direction: string;
  /** 이미 답한 값. */
  value?: SubwayTarget;
  express: boolean;
  disabled?: boolean;
  onSelect: (trains: Pick<SubwayTarget, 'expressOnly' | 'destinations'>) => void;
}) {
  const saved = namesOf(value);
  const [picked, setPicked] = useState<string[]>(saved ?? []);
  const [expressOnly, setExpressOnly] = useState(Boolean(value?.expressOnly));
  const trains = options.filter((option) => option.direction === direction && option.destination);
  const same = (a: string, b: string) => subwayDestinationKey(a) === subwayDestinationKey(b);
  const whole = value && !saved && !picked.length;
  const footer = picked.length ? (
    <BottomBar>
      {express || expressOnly ? (
        <View style={s.express}>
          <Text style={[type.strong, { flex: 1 }]}>급행만 받기</Text>
          <Switch label="고른 행선지의 급행만 받기" value={expressOnly} onChange={setExpressOnly} disabled={disabled} />
        </View>
      ) : null}
      <Button
        title={picked.length === 1 ? `${destinationLabel(picked[0])} 선택` : `행선지 ${picked.length}곳 선택`}
        disabled={disabled}
        onPress={() => onSelect({
          expressOnly: expressOnly || undefined,
          // 모두 담으면 나중에 생기는 행선지도 받도록 전체로 저장한다.
          destinations: trains.every((option) => picked.some((name) => same(name, option.destination!))) ? undefined : picked,
        })}
      />
    </BottomBar>
  ) : null;
  return (
    <SetupPage eyebrow={eyebrow} title="어떤 열차를 볼까요?" footer={footer}>
        <ChoiceCard
          label="모든 열차"
          description="이 방면으로 가는 열차 전체"
          selected={Boolean(whole && !value.expressOnly)}
          disabled={disabled}
          onPress={() => onSelect({ expressOnly: undefined, destinations: undefined })}
        />
        {express || value?.expressOnly ? (
          <ChoiceCard
            label="급행만"
            selected={Boolean(whole && value.expressOnly)}
            disabled={disabled}
            onPress={() => onSelect({ expressOnly: true, destinations: undefined })}
          />
        ) : null}
        {trains.length > 1 ? (
          <View style={s.section}>
            <Text style={type.body}>행선지 골라 담기</Text>
            {trains.map((option) => {
              const checked = picked.some((name) => same(name, option.destination!));
              return (
                <ChoiceCard
                  role="checkbox"
                  key={option.key}
                  label={option.title}
                  selected={checked}
                  disabled={disabled}
                  onPress={() => setPicked((names) => checked
                    ? names.filter((name) => !same(name, option.destination!))
                    : [...names, option.destination!])}
                  right={<MotionCheck checked={checked} color={tone.onAccent} />}
                />
              );
            })}
          </View>
        ) : null}
      {status}
    </SetupPage>
  );
}

const s = StyleSheet.create({
  section: { marginTop: space.m, gap: space.s },
  express: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.s },
});
