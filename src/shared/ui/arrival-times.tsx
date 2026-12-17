import { StyleSheet, Text, View } from 'react-native';
import { ArrivalTimeIndicator } from './arrival-time-entrance';
import { tone, type } from './design';
import { palette } from './tds/tokens';

/** '배차 기준 예상 12분'처럼 긴 문구를 짧은 머리말과 시간으로 나눈다. */
export function splitArrivalTime(text: string) {
  const [, lead, value] = text.match(/^(배차 기준 예상|예상 약|예상|약|첫차)\s*(.+)$/) ?? [undefined, '', text];
  return { lead: /예상/.test(lead) ? '예상' : lead, value };
}

/** 이번 차는 크게, 다음 차는 그 아래에 항상 함께 보여준다. */
export function ArrivalTimes({ first, next, loading = false }: { first?: string; next?: string; loading?: boolean }) {
  if (loading) return <View style={s.loading}><ArrivalTimeIndicator alignRight /></View>;
  const now = first ? splitArrivalTime(first) : undefined;
  const known = now && /\d|곧|진입|도착/.test(now.value);
  const ended = first === '운행 종료';
  return (
    <View style={s.times}>
      <Text numberOfLines={1} style={known ? [type.time, /^(곧|진입|도착)/.test(now.value) && { color: tone.danger }] : [type.strong, s.unknown]}>
        {now?.lead ? <Text style={type.body}>{now.lead} </Text> : null}
        {now?.value ?? '정보 없음'}
      </Text>
      {ended ? null : <Text numberOfLines={1} style={s.next}>{nextLabel(next)}</Text>}
    </View>
  );
}

export function nextLabel(next?: string) {
  if (!next) return '다음 정보 없음';
  const { lead, value } = splitArrivalTime(next);
  return ['다음', lead, value].filter(Boolean).join(' ');
}

const s = StyleSheet.create({
  times: { alignItems: 'flex-end' },
  loading: { height: 56, justifyContent: 'center' },
  next: { ...type.body, fontVariant: ['tabular-nums'] },
  unknown: { color: palette.grey500 },
});
