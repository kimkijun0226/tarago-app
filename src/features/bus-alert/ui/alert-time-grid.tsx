import { useState } from 'react';
import { Text, View } from 'react-native';
import { space, type } from '@/shared/ui/design';
import { ChoiceGrid, ChoiceTile } from '@/shared/ui/choice';
import { SetupPage } from '@/shared/ui/setup-pager';
import { addMinutes } from '../model/alert-stages';

const two = (value: number) => String(value).padStart(2, '0');
const DAY_END = '23:59';

/** 시를 누르고 분을 누르면 끝난다. after를 넘기면 그보다 늦은 시간만, 23:59까지 고를 수 있다. */
export function AlertTimeGrid({ eyebrow, value, after, disabled, onSelect }: {
  eyebrow: string;
  value?: string;
  after?: string;
  disabled?: boolean;
  onSelect: (time: string) => void;
}) {
  const word = after ? '까지' : '부터';
  const open = (time: string) => !after || time > after;
  const [hour, setHour] = useState<number | null>(() =>
    // 고를 수 있는 분이 남지 않은 시는 고른 것으로 보지 않는다.
    value && open(`${value.slice(0, 2)}:55`) ? Number(value.slice(0, 2)) : null);
  const quick = after
    ? [
        ...[60, 120].flatMap((minutes) => {
          const time = addMinutes(after, minutes);
          return time ? [{ label: time, description: `${minutes / 60}시간 동안` }] : [];
        }),
        { label: DAY_END, description: '오늘 끝까지' },
      ]
    : [];
  return (
    <SetupPage
      eyebrow={eyebrow}
      title={hour === null ? `몇 시${word} 받을까요?` : `${hour}시 몇 분${word} 받을까요?`}
      description={after ? `시작한 ${after}보다 늦은 시간만 고를 수 있어요.` : undefined}
    >
      <View style={{ gap: space.m }}>
        {quick.length > 0 && (
          <ChoiceGrid columns={quick.length}>
            {quick.map((item) => (
              <ChoiceTile
                key={item.label}
                {...item}
                selected={value === item.label}
                disabled={disabled}
                onPress={() => onSelect(item.label)}
              />
            ))}
          </ChoiceGrid>
        )}
        {[0, 12].map((first) => (
          <View key={first} style={{ gap: space.s }}>
            <Text style={type.small}>{first ? '오후' : '오전'}</Text>
            <ChoiceGrid columns={6}>
              {Array.from({ length: 12 }, (_, index) => first + index).map((n) => (
                <ChoiceTile
                  small
                  key={n}
                  label={`${n}시`}
                  selected={hour === n}
                  disabled={disabled || !open(`${two(n)}:55`)}
                  onPress={() => setHour(n)}
                />
              ))}
            </ChoiceGrid>
          </View>
        ))}
        <View style={{ gap: space.s }}>
          <Text style={type.small}>분</Text>
          <ChoiceGrid columns={6}>
            {Array.from({ length: 12 }, (_, index) => index * 5).map((n) => {
              const time = `${two(hour ?? 0)}:${two(n)}`;
              return (
                <ChoiceTile
                  small
                  key={n}
                  label={two(n)}
                  accessibilityLabel={`${n}분`}
                  selected={hour !== null && value === time}
                  disabled={disabled || hour === null || !open(time)}
                  onPress={() => onSelect(time)}
                />
              );
            })}
          </ChoiceGrid>
        </View>
      </View>
    </SetupPage>
  );
}
