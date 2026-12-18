import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChoiceCard, ChoiceGrid, ChoiceTile } from '@/shared/ui/choice';
import { space, tone, type } from '@/shared/ui/design';
import { BottomBar, Button } from '@/shared/ui/tds';
import { SetupPage } from '@/shared/ui/setup-pager';
import { MotionCheck } from '@/shared/ui/motion';
import { destinationLabel, subwayDestinationKey, type subwayAlertOptions } from '../model/subway-direction';

type Options = ReturnType<typeof subwayAlertOptions>;
export type SubwayTarget = {
  direction: string;
  expressOnly?: boolean;
  localOnly?: boolean;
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

type TrainChoice = Pick<SubwayTarget, 'expressOnly' | 'localOnly' | 'destinations'>;

type TrainMode = 'all' | 'express' | 'local' | 'custom';

const modeOf = (value?: SubwayTarget): TrainMode | undefined => {
  if (!value) return undefined;
  if (namesOf(value)?.length) return 'custom';
  return value.expressOnly ? 'express' : value.localOnly ? 'local' : 'all';
};

/**
 * 고른 방면으로 가는 열차를 정한다. 모든 열차·급행만·일반만은 누르면 바로 답이 되고,
 * '원하는 행만'은 아래에 열차 종류와 행선지를 담는 칸을 열어 버튼으로 정한다.
 * 급행이 없으면 종류 선택을, 행선지가 하나뿐이면 원하는 행 선택을 보이지 않는다.
 */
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
  onSelect: (trains: TrainChoice) => void;
}) {
  const trains = options.filter((option) => option.direction === direction && option.destination);
  const same = (a: string, b: string) => subwayDestinationKey(a) === subwayDestinationKey(b);
  const saved = modeOf(value);
  const [mode, setMode] = useState<TrainMode | undefined>(saved);
  const [picked, setPicked] = useState<string[]>(namesOf(value) ?? []);
  const [local, setLocal] = useState(!value?.expressOnly);
  const [fast, setFast] = useState(!value?.localOnly);
  const showTypes = express || Boolean(value?.expressOnly || value?.localOnly);
  const showCustom = trains.length > 1;

  const choose = (next: Exclude<TrainMode, 'custom'>) => {
    setMode(next);
    onSelect({ expressOnly: next === 'express' || undefined, localOnly: next === 'local' || undefined, destinations: undefined });
  };
  // 행선지를 모두 담으면 나중에 생기는 행선지도 받도록 전체로 저장한다.
  const every = trains.every((option) => picked.some((name) => same(name, option.destination!)));
  const kind = local && fast ? '' : local ? '일반' : '급행';
  const where = !picked.length ? '' : every ? '모든 행선지' : picked.length === 1 ? destinationLabel(picked[0]) : `행선지 ${picked.length}곳`;
  /** 둘 중 하나는 늘 남긴다. 마지막 하나를 끄려 하면 다른 쪽으로 바꾼다. */
  const toggleType = (which: 'local' | 'fast') => {
    if (which === 'local') { setLocal(!local); if (local && !fast) setFast(true); }
    else { setFast(!fast); if (fast && !local) setLocal(true); }
  };
  return (
    <SetupPage
      eyebrow={eyebrow}
      title="어떤 열차를 볼까요?"
      footer={mode === 'custom' ? (
        <BottomBar>
          <Button
            title={picked.length ? `${[kind, where].filter(Boolean).join(' · ')} 선택` : '행선지를 골라주세요'}
            disabled={disabled || !picked.length}
            onPress={() => onSelect({
              expressOnly: !local || undefined,
              localOnly: !fast || undefined,
              destinations: every ? undefined : picked,
            })}
          />
        </BottomBar>
      ) : undefined}
    >
      <ChoiceCard
        label="모든 열차"
        description={showTypes ? '급행과 일반 열차 모두' : '이 방면으로 가는 열차 모두'}
        selected={mode === 'all'}
        disabled={disabled}
        onPress={() => choose('all')}
      />
      {showTypes ? (
        <ChoiceCard label="급행만" description="급행 열차만 알려드려요" selected={mode === 'express'} disabled={disabled} onPress={() => choose('express')} />
      ) : null}
      {showTypes ? (
        <ChoiceCard label="일반만" description="일반 열차만 알려드려요" selected={mode === 'local'} disabled={disabled} onPress={() => choose('local')} />
      ) : null}
      {showCustom ? (
        <ChoiceCard
          label="원하는 행만"
          description="행선지와 열차 종류를 직접 골라요"
          selected={mode === 'custom'}
          disabled={disabled}
          onPress={() => setMode('custom')}
        />
      ) : null}
      {mode === 'custom' && showCustom ? (
        <>
          {showTypes ? (
            <View style={s.section}>
              <Text style={type.body}>열차 종류</Text>
              <ChoiceGrid columns={2}>
                <ChoiceTile role="checkbox" label="일반" accessibilityLabel="일반 열차" selected={local} disabled={disabled} onPress={() => toggleType('local')} />
                <ChoiceTile role="checkbox" label="급행" accessibilityLabel="급행 열차" selected={fast} disabled={disabled} onPress={() => toggleType('fast')} />
              </ChoiceGrid>
            </View>
          ) : null}
          <View style={s.section}>
            <Text style={type.body}>행선지</Text>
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
        </>
      ) : null}
      {status}
    </SetupPage>
  );
}

const s = StyleSheet.create({
  section: { marginTop: space.m, gap: space.s },
});
