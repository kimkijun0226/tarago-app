import { ArrivalTimeIndicator, ArrivalTimeSlot } from '@/shared/ui/arrival-time-entrance';
/** @fileoverview 왼쪽에 노선, 오른쪽에 최대 두 차량의 도착정보를 표시한다. */

import type { BusArrival } from '../api/get-bus-arrivals';
import { mapUi } from '@/shared/ui/map-design-tokens';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatEta, getBusRouteBadge, type BusArrivalGroup } from '../model/bus-arrival';

type Props = {
  group: BusArrivalGroup;
  fetching?: boolean;
  onSelectRoute: (routeId: string, stationSeq: number, source?: BusArrival['routeSource']) => void;
};

/** 지도 이동에 따른 부모 갱신을 memo로 차단한다. 서버가 주지 않는 방면·혼잡도는 추정하지 않는다. */
export const BusArrivalRow = memo(function BusArrivalRow({ group, onSelectRoute, fetching }: Props) {
  /** 해당 노선 유형의 배지 이름과 색상이다. */
  const badge = getBusRouteBadge(group.routeType);
  const direction = (group.first.direction || group.first.nextStopName || '').replace(
    /\s*방면$/,
    '',
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: Boolean(fetching) }}
      accessibilityLabel={`${group.busNumber}번 노선 상세 보기`}
      onPress={() => onSelectRoute(group.routeId, group.stationSeq ?? 0, group.first.routeSource)}
      style={styles.row}
    >
      <View style={styles.route}>
        <View style={styles.heading}>
          <Text numberOfLines={1} style={[styles.number, badge && { color: badge.color }]}>{group.busNumber}</Text>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: `${badge.color}1A` }]}>
              <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
            </View>
          ) : null}
        </View>
        {direction ? (
          <Text numberOfLines={1} style={styles.direction}>{direction} 방면</Text>
        ) : null}
      </View>
      <View style={styles.times}>
        <ArrivalTime arrival={group.first} />
        {group.second ? <ArrivalTime arrival={group.second} next /> : null}
      </View>
      {fetching && group.first.etaSeconds === null && (
        <View pointerEvents="none" style={styles.loading} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ArrivalTimeIndicator />
        </View>
      )}
    </Pressable>
  );
});

/** 분 단위 원본의 정밀도를 보존하면서 두 차량을 오른쪽에 두 줄로 표시한다. 작은 문자열 변환은 캐시하지 않는다. */
function ArrivalTime({
  arrival,
  next = false,
}: {
  arrival: BusArrivalGroup['first'];
  next?: boolean;
}) {
  return (
    <View style={styles.arrivalTime}>
      {next && <Text style={styles.nextLabel}>다음</Text>}
      <ArrivalTimeSlot>
      <Text
        numberOfLines={1}
        style={[
          styles.eta,
          next && styles.nextEta,
          arrival.etaSeconds === null && styles.secondary,
        ]}
      >
        {formatEta(
          arrival.etaSeconds,
          arrival.serviceStatus,
          arrival.etaPrecision,
          arrival.etaSource,
          arrival,
        )}
      </Text>
      </ArrivalTimeSlot>
      {!next && arrival.remainingStops !== null && arrival.remainingStops > 0 ? (
        <Text numberOfLines={1} style={styles.remainingStops}>
          {arrival.remainingStops}번째 전
        </Text>
      ) : null}
    </View>
  );
}

/** 정적인 스타일은 모듈에서 한 번 생성하므로 useMemo가 필요 없다. */
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: mapUi.separator,
    backgroundColor: '#FFFFFF',
  },
  loading: { position: 'absolute', right: 2, top: 0, bottom: 0, justifyContent: 'center' },
  route: { flex: 1, minWidth: 0, gap: 4 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  number: { flexShrink: 1, fontSize: 20, lineHeight: 28, fontWeight: '700', color: mapUi.text },
  badge: { paddingHorizontal: 6, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 11, lineHeight: 14, fontWeight: '700', includeFontPadding: false },
  direction: { color: mapUi.secondaryText, fontSize: 13, lineHeight: 19 },
  times: { alignItems: 'flex-end', gap: 2 },
  arrivalTime: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  eta: {
    color: '#F04452',
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  remainingStops: { color: mapUi.secondaryText, fontSize: 12, lineHeight: 17, includeFontPadding: false, minWidth: 48, textAlign: 'right' },
  nextLabel: { color: mapUi.secondaryText, fontSize: 12, lineHeight: 17 },
  nextEta: { color: mapUi.secondaryText, fontSize: 13, lineHeight: 19, fontWeight: '500' },
  secondary: { color: mapUi.secondaryText, fontSize: 13, lineHeight: 19, fontWeight: '500' },
});
