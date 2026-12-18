import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { ArrivalTimeIndicator } from './arrival-time-entrance';
import { space, tone, type } from './design';
import { palette } from './tds/tokens';

/** '배차 기준 예상 12분'처럼 긴 문구를 짧은 머리말과 시간으로 나눈다. */
export function splitArrivalTime(text: string) {
  const [, lead, value] = text.match(/^(배차 기준 예상|예상 약|예상|약|첫차)\s*(.+)$/) ?? [undefined, '', text];
  return { lead: /예상/.test(lead) ? '예상' : lead, value };
}

/** 숫자는 크게, '분·초'는 작게 써서 남은 시간이 먼저 읽히게 한다. */
export function TimeText({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  const soon = /^(곧|진입|도착)/.test(children);
  if (!/\d/.test(children)) {
    return <Text numberOfLines={1} style={[type.title, { color: soon ? tone.danger : palette.grey500 }, style]}>{children}</Text>;
  }
  return (
    <Text numberOfLines={1} style={[type.time, style]}>
      {children.split(/(\d[\d:]*)/).filter((part) => part.trim()).map((part, index, parts) =>
        /\d/.test(part) ? part : <Text key={index} style={type.unit}>{part.trim() + (index < parts.length - 1 ? ' ' : '')}</Text>)}
    </Text>
  );
}

/** 이번 차는 크게 왼쪽에, 다음 차는 오른쪽에 항상 함께 보여준다. 남은 정류장이나 행선지는 시간 옆에 작게 붙인다. */
export function ArrivalTimes({ first, next, notes = [], loading = false }: {
  first?: string;
  next?: string;
  notes?: (string | undefined)[];
  loading?: boolean;
}) {
  if (loading) return <View style={s.loading}><ArrivalTimeIndicator /></View>;
  const now = splitArrivalTime(first ?? '정보 없음');
  return (
    <View style={s.times}>
      <View style={s.one}>
        {now.lead ? <Text style={type.small}>{now.lead}</Text> : null}
        <TimeText>{now.value}</TimeText>
        {notes[0] ? <Text numberOfLines={1} style={type.small}>{notes[0]}</Text> : null}
      </View>
      {first === '운행 종료' ? null : (
        <View style={s.one}>
          <Text numberOfLines={1} style={s.next}>{nextLabel(next)}</Text>
          {next && notes[1] ? <Text numberOfLines={1} style={type.small}>{notes[1]}</Text> : null}
        </View>
      )}
    </View>
  );
}

export function nextLabel(next?: string) {
  if (!next) return '다음 정보 없음';
  const { lead, value } = splitArrivalTime(next);
  return ['다음', lead, value].filter(Boolean).join(' ');
}

const s = StyleSheet.create({
  times: { minHeight: 32, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.s },
  one: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  loading: { height: 32, justifyContent: 'center', alignItems: 'flex-start' },
  next: { ...type.body, fontVariant: ['tabular-nums'] },
});
