import { normalizeSubwayLineName } from '../model/subway-symbol-caption';
import { ListSkeleton, SubwayArrivalSkeleton } from '@/shared/ui/loading-skeleton';
import { LINE_COLORS } from '../model/subway-line-colors';
import { TransportIcon } from '@/shared/ui/transport-icon';
/** @fileoverview 선택 역의 도착정보·시간표·시설·노선도와 지도 및 알림 화면으로의 이동을 연결한다. */
import type { SharedValue } from 'react-native-reanimated';
import { TransitAlertAction } from '@/shared/ui/transit-alert-action';
import { SheetToolbar } from '@/shared/ui/sheet-toolbar';

import { useCallback, useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { isAxiosError } from 'axios';
import {
  normalizeSubwayDirections,
  subwayDirectionPresentation,
  stationLabel,
} from '../model/subway-direction';
import { router } from 'expo-router';
import {
  getScheduledArrivals,
  getServiceStatus,
  isUsableSubwayArrival,
} from '@/features/subway/model/subway-arrival-display';
import { useSubwayArrivals } from '@/features/subway/model/use-subway-arrivals';
import {
  useSubwayFacilities,
  useSubwayStation,
  useSubwayTimetable,
} from '@/features/subway/model/use-subway-station';
import type { SubwayDayType } from '@/features/subway/api/get-subway-station';
import { SubwayDirectionCard } from './subway-direction-card';
import { SubwayStationRail, SubwayNetworkPanel, SubwayNetworkModal } from './subway-network';
import { SubwayTimetableModal } from '@/features/subway/ui/subway-timetable-modal';
import { MapBottomSheet, type MapSheetSnap } from '@/shared/ui/map-bottom-sheet';
import { mapUi } from '@/shared/ui/map-design-tokens';

/** 노선 고유색과 구분되는 공통 강조색·본문·보조 글자색이다. */
const BLUE = mapUi.blue,
  INK = mapUi.text,
  GRAY = mapUi.secondaryText;

/**
 * 실시간 정보와 공식 역 정보를 결합해 선택 역 상세를 표시한다. 정보 부재만으로 운행 상태를 단정하지 않는다.
 * @param props 역·초기 노선·시트 높이 제어 및 지도/경로 선택 콜백.
 * @returns 역 상세 시트와 시간표·노선도 모달. 초 단위 시각에 의존하는 값은 직접 계산하며 측정 없이 메모화를 추가하지 않는다.
 */
export function SubwayArrivalSheet({
  backRef,
  stationName,
  initialLineName,
  onClose,
  onHeightChange,
  animatedPosition,
  snap,
  onChangeSnap,
  onSelectStation,
}: {
  backRef?: Ref<() => void>;
  stationName: string;
  initialLineName?: string;
  onClose: () => void;
  onHeightChange: (height: number) => void;
  animatedPosition?: SharedValue<number>;
  snap?: MapSheetSnap;
  onChangeSnap?: (snap: MapSheetSnap) => void;
  onSelectStation: (
    name: string,
    lineName: string,
    point?: { latitude: number; longitude: number },
  ) => void;
}) {
  /** 선택 역의 15초 주기 실시간 도착 Query다. */
  const query = useSubwayArrivals(stationName);

  /** 실시간 도착정보와 독립적으로 조회하는 공식 역·노선 메타데이터다. */
  const station = useSubwayStation(stationName);

  /** 역 연락처와 공개 엘리베이터 위치의 Query 결과다. */
  const facilities = useSubwayFacilities(stationName);

  /** 초 단위 도착 문구와 영업 상태를 다시 계산할 현재 시각이다. */
  const [now, setNow] = useState(() => Date.now());

  /** 실시간 표시와 전체 시간표·첫차/막차 모달 중 현재 모드를 선택한다. */
  const [tab, setTab] = useState<'live' | 'timetable'>('live');
  const [timetableMode, setTimetableMode] = useState<'live' | 'timetable' | 'firstLast'>('live');
  const closeTimetable = useCallback(() => setTimetableMode('live'), []);

  /** 상세 열차 목록을 펼칠 방면 이름이다. 빈 문자열이면 모든 방면의 요약을 표시한다. */
  const [detailDirection, setDetailDirection] = useState('');
  useImperativeHandle(backRef, () => () => {
    if (detailDirection) setDetailDirection('');
    else onClose();
  }, [detailDirection, onClose]);

  /** 시간표 모달에서 사용자가 고른 영업일 유형이다. null이면 현재 영업일 유형을 따른다. */
  const [chosenDay, setChosenDay] = useState<SubwayDayType | null>(null);

  /** 전체 역 목록 노선도 모달의 표시 여부다. */
  const [showNetwork, setShowNetwork] = useState(false);
  const closeNetwork = useCallback(() => setShowNetwork(false), []);

  /** 부모가 snap을 제어하지 않을 때 사용할 시트 높이 단계다. */
  const [localSnap, setLocalSnap] = useState<MapSheetSnap>('half');

  /** 부모가 전달한 높이를 우선하고 없으면 시트 내부의 높이를 사용한다. */
  const activeSnap = snap ?? localSnap;

  /**
   * 로컬 시트 높이를 갱신하고 제어 중인 부모에도 전달한다.
   * @param next 다음 시트 펼침 단계.
   */
  const changeSnap = (next: MapSheetSnap) => {
    setLocalSnap(next);
    onChangeSnap?.(next);
  };

  /** 마운트 동안 1초마다 현재 시각을 갱신해 ETA를 재계산한다. 빈 의존성으로 타이머를 하나만 만들고 cleanup에서 해제한다. */
  useEffect(() => {
    /** 도착 카운트다운을 초마다 다시 그리는 interval 핸들이다. 언마운트 때 해제한다. */

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  /** 현재 역 도착 응답의 열차 목록이다. 응답 전에는 빈 목록으로 표시 계산을 유지한다. */
  const arrivals = query.data?.arrivals ?? [];

  /** 실시간 목록과 공식 역 정보에서 노선을 합쳐 ID 순으로 정렬한 선택 후보 목록이다. */
  const lines = [
    ...new Map([
      ...arrivals.map((arrival) => [arrival.lineName, arrival.lineId] as const),
      ...(station.data?.lines ?? []).map((line) => [line.lineName, line.lineId] as const),
    ]).entries(),
  ].sort((a, b) => Number(a[1]) - Number(b[1]));

  /** 검색에서 전달받은 초기 노선명에서 수도권 접두어를 제거한 이름이다. */
  const initial = normalizeSubwayLineName(initialLineName ?? '');
  if (initial && station.isPending && !lines.some(([name]) => name === initial))
    lines.unshift([initial, '']);

  /** 지도와 상세 카드가 같은 선택값을 사용해 이전 호선 선택이 되살아나지 않게 한다. */
  const lineName = initial
    ? lines.find(([name]) => normalizeSubwayLineName(name) === initial)?.[0] ?? initial
    : lines[0]?.[0] ?? '';

  /** 선택한 노선명에 해당하는 공식 역간·종착역 정보다. */
  const line = station.data?.lines.find((item) => item.lineName === lineName);

  /** 정해진 노선색, 서버 색, 기본색 순으로 선택한 현재 노선 표시색이다. */
  const color = LINE_COLORS[lineName] ?? line?.color ?? BLUE;

  /** 전체 도착 열차 중 현재 선택한 노선의 열차만 남긴 목록이다. */

  // 03시 이전에는 전날 영업일의 24시 이후 열차를 기준으로 첫차·막차를 비교한다.
  /** 한국 시간 새벽 3시를 경계로 계산한 영업일의 요일이다. */
  const serviceDay = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    weekday: 'short',
  }).format(now - 3 * 3_600_000);

  /** 영업일의 토요일·일요일 여부로 선택한 기본 시간표 유형이다. 별도 공휴일 판정은 하지 않는다. */
  const serviceDayType: SubwayDayType =
    serviceDay === 'Sat' ? 'saturday' : serviceDay === 'Sun' ? 'holiday' : 'weekday';

  /** 사용자가 고른 요일 유형을 우선하고 없으면 현재 영업일 유형을 사용한다. */
  const dayType = chosenDay ?? serviceDayType;

  /** 운행 상태 판정에 사용할 현재 영업일의 공식 시간표 Query다. 모달에서 고른 날짜와 구분한다. */
  const timetable = useSubwayTimetable(
    stationName,
    line?.lineId ?? lines.find(([name]) => name === lineName)?.[1] ?? '',
    serviceDayType,
  );

  const normalized = normalizeSubwayDirections(line, arrivals, timetable.data?.directions);
  const fetchedAt = Date.parse(query.data?.fetchedAt ?? '');
  const lineArrivals = normalized.arrivals.filter((arrival) =>
    arrival.lineName === lineName && isUsableSubwayArrival(arrival, fetchedAt, now),
  );
  const scheduled = normalized.scheduled;
  const usingTimetable =
    tab === 'timetable' || (!query.isPending && lineArrivals.length === 0);

  /** 현재 노선 실시간 열차에 등장한 방면 이름을 중복 제거한 목록이다. */
  const liveDirections = [...new Set(lineArrivals.map((arrival) => arrival.direction))];

  /** 공식 시간표에 정의된 방면 이름과 순서다. */
  const scheduledDirections = [
    ...new Set(scheduled.filter((item) => item.trains.length > 0).map((item) => item.direction)),
  ];

  /** 모든 실시간 방면이 시간표 방면에도 있어 같은 이름으로 결합할 수 있는지 확인한다. */
  const sameDirectionNames = liveDirections.every((direction) =>
    scheduledDirections.includes(direction),
  );

  /** 서로 일치하는 공식 방면을 우선하고 아니면 실시간 방면을 사용한 표시 대상 목록이다. */
  const directions = usingTimetable
    ? scheduledDirections
    : scheduledDirections.length && sameDirectionNames
      ? scheduledDirections
      : [...new Set([...liveDirections, ...scheduledDirections])];

  const scheduleArrivals = getScheduledArrivals(scheduled, line?.lineId ?? '', lineName, now, stationName);
  const shownArrivals = usingTimetable ? scheduleArrivals : directions.flatMap((direction) => {
    const live = lineArrivals.filter((train) => train.direction === direction);
    const official = live.filter((train) => train.etaSource !== 'estimated' && train.etaSource !== 'schedule');
    const fallback = scheduleArrivals.filter((train) => train.direction === direction);
    return official.length ? official : fallback.length ? fallback : live;
  });
  const loadingArrivals = Boolean(lineName) &&
    (station.isPending || (usingTimetable ? Boolean(line?.lineId) && timetable.isPending : query.isPending));

  /** 유효한 방면 상세 선택이 있으면 해당 방면 하나만 남긴 화면 목록이다. */
  const displayedDirections =
    detailDirection && directions.includes(detailDirection) ? [detailDirection] : directions;

  /** 서버 목록을 가져온 시각부터 경과한 초다. 남은 ETA에서 차감한다. */
  const elapsed = query.data
    ? Math.max(0, Math.floor((now - Date.parse(query.data.fetchedAt)) / 1000))
    : 0;

  /** 도착 조회의 서버 오류 문구를 문자열일 때 우선 사용한 화면 안내다. */
  const errorMessage =
    isAxiosError(query.error) && typeof query.error.response?.data?.message === 'string'
      ? query.error.response.data.message
      : '도착 정보를 불러오지 못했습니다.';

  /** 이미 역으로 끝나는 이름에 역 접미어가 중복되지 않도록 만든 제목이다. */
  const title = stationName.endsWith('역') ? stationName : `${stationName}역`;

  /**
   * 실시간 방면과 공식 인접역을 대조해 다음 역 기준으로 표시한다.
   * @param direction 서버 방면 이름.
   */
  const directionLabel = (direction: string) => {
    const info = subwayDirectionPresentation(line, direction, normalized.arrivals, scheduled);
    return info.nextStationName
      ? `${direction} · ${stationLabel(info.nextStationName)} 방면`
      : `${direction} 방면`;
  };

  /**
   * 선택 노선이 바뀌면 방면 상세를 닫고 지도 선택도 갱신한다.
   * @param name 노선 이름.
   */
  const setLine = (name: string) => {
    setDetailDirection('');
    onSelectStation(stationName, name);
  };

  /** 공식 역 메타데이터를 우선해 복원한 선택 노선의 서버 ID다. */
  const selectedLineId = line?.lineId ?? lines.find(([name]) => name === lineName)?.[1] ?? '';

  /**
   * 실제 조회 중인 역·노선·방향을 새 예약 초안으로 전달한다.
   * @param direction 알림을 설정할 방면.
   */
  const openAlert = (direction: string, kind: 'time' | 'location') =>
    router.push({
      pathname: '/subway-alerts',
      params: {
        alertKind: kind,
        returnTo: 'map',
        alertId: '',
        sourceAlertId: '',
        sourceAlertIds: '',
        stationName,
        lineId: selectedLineId,
        lineName,
        direction,
        nextStationName:
          subwayDirectionPresentation(line, direction, normalized.arrivals, scheduled)
            .nextStationName ?? '',
        destinationNames: JSON.stringify(
          subwayDirectionPresentation(line, direction, normalized.arrivals, scheduled)
            .destinationNames,
        ),
        requestId: String(now),
      },
    });

  /** 서버 수집 시각을 한국어 24시간 시·분으로 표시한 갱신 문구다. */
  const updatedAt = new Date(query.data?.fetchedAt ?? now).toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  /** 현재 시각을 한국 시간의 시·분 숫자로 분리한 결과다. */
  const kst = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(now)
    .split(':')
    .map(Number);

  /** 새벽 3시 이전은 1440분을 더해 전날 영업일에 속하도록 맞춘 현재 분이다. */
  const currentServiceMinute = kst[0] * 60 + kst[1] + (kst[0] < 3 ? 1440 : 0);

  const toolbar = (
    <SheetToolbar
      onClose={detailDirection ? undefined : onClose}
      closeLabel="지하철역 닫기"
      header={
        detailDirection ? (
          <View style={s.detailHeader}>
            <Pressable
              onPress={() => setDetailDirection('')}
              accessibilityRole="button"
              accessibilityLabel="전체 방면으로 돌아가기"
              style={({ pressed }) => [s.directionBack, pressed && s.pressed]}
            >
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back' }}
                size={18}
                tintColor={INK}
              />
            </Pressable>
            <Text numberOfLines={1} style={s.detailTitle}>
              {directionLabel(detailDirection)}
            </Text>
          </View>
        ) : (
          <View style={[s.header, activeSnap === 'full' && { paddingTop: 0 }]}>
            <View style={s.titleRow}>
              <Text accessibilityRole="header" style={s.title}>
                {title} <Text style={{ color }}>{lineName}</Text>
              </Text>
            </View>
          </View>
        )
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="지하철 도착정보 새로고침"
        accessibilityState={{
          disabled: query.isFetching || (usingTimetable && timetable.isFetching),
          busy: query.isFetching || (usingTimetable && timetable.isFetching),
        }}
        disabled={query.isFetching || (usingTimetable && timetable.isFetching)}
        onPress={() => {
          if (tab === 'live') void query.refetch();
          if (usingTimetable) void timetable.refetch();
        }}
        style={s.refresh}
      >
        {query.isFetching || (usingTimetable && timetable.isFetching) ? (
          <ActivityIndicator size="small" color={BLUE} />
        ) : (
          <SymbolView
            name={{ ios: 'arrow.clockwise', android: 'refresh' }}
            size={18}
            tintColor={BLUE}
          />
        )}
      </Pressable>
      {detailDirection && selectedLineId ? (
        <>
          {(['time', 'location'] as const).map((kind) => (
            <TransitAlertAction
              key={kind}
              kind={kind}
              label={`${directionLabel(detailDirection)} ${kind === 'time' ? '예약' : '위치'} 알림 설정`}
              onPress={() => openAlert(detailDirection, kind)}
            />
          ))}
        </>
      ) : null}
    </SheetToolbar>
  );

  const lineSelector = (
    <View style={s.transferRow}>
      <Text style={s.transferTitle}>{lineName ? '환승역' : '호선'}</Text>
      {lines.map(([name]) => (
        <Pressable
          key={name}
          onPress={() => setLine(name)}
          accessibilityRole="button"
          accessibilityLabel={`${name} 선택`}
          accessibilityState={{ selected: name === lineName }}
          style={({ pressed }) => [
            s.badge,
            { backgroundColor: LINE_COLORS[name] ?? BLUE },
            name === lineName && s.selectedBadge,
            pressed && s.pressed,
          ]}
        >
          <Text style={s.badgeText}>{name.replace('호선', '')}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <>
      <MapBottomSheet
        toolbar={toolbar}
        onHeightChange={onHeightChange}
        animatedPosition={animatedPosition}
        snap={activeSnap}
        onChangeSnap={changeSnap}
      >
        <View style={s.sheetContent}>
          <BottomSheetScrollView contentContainerStyle={s.content}>
            <View style={s.arrivalSection}>
              {!detailDirection && Boolean(lineName) && (
                <>
                  <SubwayStationRail
                    stationName={stationName}
                    lineName={lineName}
                    line={line}
                    color={color}
                    onSelectStation={onSelectStation}
                  />
                  <View style={s.liveToolbar}>
                    <View style={s.segment}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: tab === 'live' }}
                        hitSlop={{ top: 6, bottom: 6 }}
                        onPress={() => setTab('live')}
                        style={({ pressed }) => [
                          s.segmentButton,
                          tab === 'live' && s.liveSelected,
                          pressed && s.pressed,
                        ]}
                      >
                        <Text style={[s.segmentText, { color: tab === 'live' ? BLUE : GRAY }]}>
                          실시간
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: tab !== 'live' }}
                        hitSlop={{ top: 6, bottom: 6 }}
                        onPress={() => setTab('timetable')}
                        style={({ pressed }) => [
                          s.segmentButton,
                          tab !== 'live' && s.scheduleSelected,
                          pressed && s.pressed,
                        ]}
                      >
                        <Text style={[s.segmentText, { color: tab !== 'live' ? BLUE : GRAY }]}>
                          시간표
                        </Text>
                      </Pressable>
                    </View>
                    <View style={s.refreshRow}>
                      <Text style={s.clock}>{usingTimetable ? '시간표 기준' : updatedAt}</Text>
                    </View>
                  </View>
                </>
              )}
              <>
                {tab === 'live' && query.isError && !shownArrivals.length && !timetable.data ? (
                  <Text style={s.error}>{errorMessage}</Text>
                ) : null}
                {lineName && usingTimetable && timetable.isError ? (
                  <Text style={s.error}>시간표를 불러오지 못했어요. 다시 조회해주세요.</Text>
                ) : null}
                {loadingArrivals && !shownArrivals.length ? <SubwayArrivalSkeleton /> : null}
                <View style={s.directionCards}>
                  {(!loadingArrivals ? displayedDirections : []).map((direction) => (
                    <SubwayDirectionCard
                      key={direction}
                      arrivals={shownArrivals.filter((arrival) => arrival.direction === direction)}
                      label={directionLabel(direction)}
                      status={timetable.data?.stale ? '—' : getServiceStatus(direction, scheduled, currentServiceMinute)}
                      now={now}
                      elapsed={elapsed}
                      detailed={Boolean(detailDirection)}
                      onDetail={() => setDetailDirection(direction)}
                    />
                  ))}
                  {lineName && !loadingArrivals && !directions.length ? (
                    <View style={s.emptyCard}>
                      <Text style={s.unavailable}>
                        {usingTimetable
                          ? '이 역·노선의 시간표가 제공되지 않습니다.'
                          : '현재 제공되는 실시간 도착정보가 없습니다.'}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </>
              {!detailDirection && lineName ? lineSelector : null}
            </View>
            {!detailDirection && Boolean(lineName) && (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={s.actions}
                >
                  <Pressable
                    onPress={() => {
                      setTimetableMode('timetable');
                      changeSnap('full');
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [s.action, pressed && s.pressed]}
                  >
                    <SymbolView
                      name={{ ios: 'calendar', android: 'calendar_month' }}
                      size={18}
                      tintColor="#333"
                    />
                    <Text style={s.actionText}>전체 시간표</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setTimetableMode('firstLast');
                      changeSnap('full');
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [s.action, pressed && s.pressed]}
                  >
                    <TransportIcon transport="subway" size={18} tintColor="#333" />
                    <Text style={s.actionText}>첫차·막차</Text>
                  </Pressable>
                </ScrollView>
                <View style={s.sectionDivider} />
                <SubwayNetworkPanel
                  line={line}
                  lineName={lineName}
                  color={color}
                  pending={station.isPending}
                  onOpen={() => setShowNetwork(true)}
                  onSelectStation={onSelectStation}
                />
                <View style={s.sectionDivider} />
                <View style={s.infoSection}>
                  <Text style={s.sectionTitle}>역정보</Text>
                  {facilities.data?.contacts
                    .filter((item) => item.lineName === lineName)
                    .map((item) => (
                      <View
                        key={`${item.lineName}:${item.phone}`}
                        style={{ gap: 7, marginTop: 16 }}
                      >
                        <Text style={s.unavailable}>{item.address}</Text>
                        <Text style={s.unavailable}>{item.phone}</Text>
                      </View>
                    ))}
                  <View style={s.infoRule} />
                  <Text style={s.facilityTitle}>시설정보</Text>
                  {facilities.isPending ? (
                    <ListSkeleton rows={2} />
                  ) : facilities.isError ? (
                    <View style={{ gap: 8 }}>
                      <Text style={s.error}>시설정보를 불러오지 못했습니다.</Text>
                      <Pressable
                        onPress={() => void facilities.refetch()}
                        accessibilityRole="button"
                      >
                        <Text style={s.link}>다시 조회</Text>
                      </Pressable>
                    </View>
                  ) : facilities.data?.elevators.length ? (
                    <View style={{ gap: 10 }}>
                      <Text style={s.unavailable}>
                        엘리베이터 위치 {facilities.data.elevators.length}개 지점 ·{' '}
                        {facilities.data.elevatorSourceYear}년 기준
                      </Text>
                      <Text style={s.unavailable}>
                        공식 위치 자료이며 현재 운행 여부는 제공되지 않습니다.
                      </Text>
                      {onSelectStation ? (
                        <Pressable
                          onPress={() =>
                            onSelectStation(stationName, lineName, facilities.data!.elevators[0])
                          }
                          accessibilityRole="button"
                        >
                          <Text style={s.link}>첫 번째 엘리베이터 지점 지도 보기</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : (
                    <Text style={s.unavailable}>공개된 시설정보가 없습니다.</Text>
                  )}
                </View>
              </>
            )}
          </BottomSheetScrollView>
        </View>
      </MapBottomSheet>
      <SubwayTimetableModal
        line={line}
        stationName={stationName}
        lineId={selectedLineId}
        lineName={lineName}
        dayType={dayType}
        mode={timetableMode}
        onClose={closeTimetable}
        onDayChange={setChosenDay}
      />
      <SubwayNetworkModal
        visible={showNetwork}
        line={line}
        lineName={lineName}
        color={color}
        onClose={closeNetwork}
        onSelectStation={onSelectStation}
      />
    </>
  );
}

/** 이 파일의 지하철 표시 요소가 사용하는 고정 스타일을 모듈 범위에서 한 번 만든다. */
const s = StyleSheet.create({
  content: { paddingBottom: 16, backgroundColor: 'white' },
  header: { paddingVertical: 0 },
  sheetContent: { flex: 1 },
  pressed: { opacity: 0.7, transform: [] },
  selectedBadge: { borderColor: mapUi.blueSurface },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 20, fontWeight: '600', color: INK, flex: 1, letterSpacing: -0.8 },
  actions: { paddingHorizontal: 16, gap: 8, paddingTop: 4, paddingBottom: 16 },
  action: {
    height: 44,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: mapUi.border,
    backgroundColor: mapUi.separator,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  actionText: { fontSize: 13, fontWeight: '500', color: INK },
  arrivalSection: { paddingHorizontal: 16, paddingTop: 8 },
  badge: {
    borderWidth: 1,
    borderColor: 'transparent',
    minWidth: 44,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 14, color: 'white', fontWeight: '500' },
  liveToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 6,
  },
  segment: { flexDirection: 'row', padding: 2, backgroundColor: mapUi.separator, borderRadius: 12 },
  segmentButton: {
    paddingHorizontal: 10,
    height: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 12,
  },
  liveSelected: { borderColor: mapUi.blueSurface, backgroundColor: mapUi.blueSurface },
  scheduleSelected: { borderColor: mapUi.blueSurface, backgroundColor: mapUi.blueSurface },
  segmentText: { fontSize: 12, fontWeight: '600' },
  detailHeader: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 4 },
  detailTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: INK },
  directionBack: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
  },
  refreshRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  clock: { color: GRAY, fontSize: 11 },
  refresh: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directionCards: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 12 },
  transferRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 16,
  },
  transferTitle: { fontSize: 15, fontWeight: '600', color: INK },
  sectionDivider: { height: 8, backgroundColor: mapUi.separator },
  infoSection: { paddingHorizontal: 16, paddingVertical: 16 },
  sectionTitle: { fontSize: 19, fontWeight: '600', color: INK },
  infoRule: { height: 1, backgroundColor: '#EEE', marginHorizontal: -16, marginVertical: 16 },
  facilityTitle: { fontSize: 17, fontWeight: '600', color: '#555', marginBottom: 12 },
  unavailable: { fontSize: 14, lineHeight: 21, color: GRAY },
  emptyCard: {
    minHeight: 88,
    flex: 1,
    borderWidth: 1,
    borderColor: '#E1E1E1',
    borderRadius: 12,
    backgroundColor: mapUi.separator,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  error: { fontSize: 13, color: '#D83F35', marginVertical: 8 },
  link: { fontSize: 14, color: BLUE },
});
