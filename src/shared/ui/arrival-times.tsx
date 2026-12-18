import { StyleSheet, Text, View } from 'react-native';
import { ArrivalTimeIndicator } from './arrival-time-entrance';
import { space, tone, type } from './design';
import { palette } from './tds/tokens';

/** 도착 한 건. label은 그 차가 가는 방면·행선지, note는 남은 정류장처럼 덧붙는 짧은 정보다. */
export type ArrivalRow = { label?: string; note?: string; time?: string };

/**
 * 이번 차와 다음 차를 같은 모양의 두 줄로 보여준다. 줄마다 어느 방면 차인지 함께 쓴다.
 * 시간은 본문보다 한 단계만 강조해 화면이 조용하게 읽히도록 한다. stacked는 좁은 칸에서 방면을 시간 위에 둔다.
 */
export function ArrivalTimes({ rows, loading = false, stacked = false }: { rows: ArrivalRow[]; loading?: boolean; stacked?: boolean }) {
  if (loading) return <View style={s.loading}><ArrivalTimeIndicator /></View>;
  const first = rows[0] ?? {};
  const shown = first.time === '운행 종료' ? [first] : [first, rows[1] ?? {}];
  return (
    <View style={s.rows}>
      {shown.map((row, index) => {
        const time = row.time && row.time !== '—' ? row.time : '정보 없음';
        const soon = /^(곧|진입|도착)/.test(time);
        const quiet = !/\d/.test(time) && !soon;
        // 좁은 칸에서는 방면이 잘리지 않게 남은 정류장 같은 덧붙임을 시간 옆으로 옮긴다.
        const label = stacked ? row.label : [row.label, row.note].filter(Boolean).join(' · ');
        return (
          <View key={index} style={stacked ? s.stacked : s.row} accessible accessibilityLabel={`${index ? '다음' : '이번'} ${[row.label, row.note].filter(Boolean).join(' ')} ${time}`}>
            <Text numberOfLines={1} style={[stacked ? type.small : type.body, s.label]}>{label || (index ? '다음 차' : '이번 차')}</Text>
            <Text numberOfLines={1} style={[s.time, index > 0 && s.later, quiet && s.quiet, soon && s.soon]}>
              {time}
              {stacked && row.note && !quiet ? <Text style={s.note}>  {row.note}</Text> : null}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  rows: { gap: space.s },
  row: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: space.m },
  stacked: {},
  label: { flex: 1 },
  time: { ...type.strong, color: palette.grey900, fontVariant: ['tabular-nums'] },
  later: { fontWeight: '400', color: palette.grey700 },
  quiet: { fontWeight: '400', color: palette.grey500 },
  soon: { color: tone.danger },
  note: { ...type.small, fontWeight: '500' },
  loading: { height: 56, justifyContent: 'center', alignItems: 'flex-start' },
});
