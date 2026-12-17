/** @fileoverview 변경 주기가 다른 역 정보·시간표·시설정보를 별도 Query 키와 유효 시간으로 조회한다. */

import { useQuery } from '@tanstack/react-query';
import {
  getSubwayStation,
  getSubwayMapStations,
  getSubwayTimetable,
  getSubwayFacilities,
  type SubwayDayType,
} from '@/features/subway/api/get-subway-station';

/**
 * 열차 도착정보와 독립적으로 하루 동안 재사용할 역 메타데이터를 조회한다.
 * @param stationName 빈 이름이면 요청하지 않는다.
 * @returns 역 정보 Query 결과.
 */
export function useSubwayStation(stationName: string) {
  return useQuery({
    queryKey: ['subway', stationName, 'station'],
    queryFn: ({ signal }) => getSubwayStation(stationName, signal),
    enabled: Boolean(stationName),
    staleTime: 86_400_000,
  });
}

/** 새벽 3시에 바뀌는 영업일의 날짜와 요일 구분. 공휴일은 서버가 판정한다. */
function subwayServiceDay(now = Date.now()) {
  const date = new Date(now + 6 * 3_600_000);
  const day = date.getUTCDay();
  const dayType: SubwayDayType = day === 0 ? 'holiday' : day === 6 ? 'saturday' : 'weekday';
  return { date: date.toISOString().slice(0, 10), dayType };
}

/** 'today'는 날짜까지 포함해 영업일이 바뀌면 새로 조회한다. */
export function subwayTimetableKey(
  stationName: string,
  lineId: string,
  dayType: SubwayDayType | 'today',
) {
  return [
    'subway', stationName, lineId, 'timetable',
    dayType === 'today' ? `today:${subwayServiceDay().date}` : dayType,
  ];
}

/**
 * 선택한 영업일의 시간표를 조회하고 한 시간 동안 재사용한다.
 * @param stationName 역 이름.
 * @param lineId 빈 노선 ID이면 요청하지 않는다.
 * @param dayType 시간표의 영업일 유형. 'today'는 공휴일을 반영한 오늘의 시간표다.
 * @param enabled 모달이 닫혀 있을 때 요청을 막는 선택적 조건.
 * @returns 시간표 Query 결과.
 */
export function useSubwayTimetable(
  stationName: string,
  lineId: string,
  dayType: SubwayDayType | 'today',
  enabled = true,
) {
  return useQuery({
    queryKey: subwayTimetableKey(stationName, lineId, dayType),
    queryFn: ({ signal }) =>
      getSubwayTimetable(
        stationName,
        lineId,
        dayType === 'today' ? subwayServiceDay().dayType : dayType,
        signal,
        dayType === 'today',
      ),
    enabled: enabled && Boolean(stationName) && Boolean(lineId),
    staleTime: 3_600_000,
  });
}

/**
 * 시설 조회가 필요한 화면에서 하루 동안 재사용할 공개 정보를 요청한다.
 * @param stationName 역 이름.
 * @param enabled 시설 조회 활성 여부.
 * @returns 시설정보 Query 결과.
 */
export function useSubwayFacilities(stationName: string, enabled = true) {
  return useQuery({
    queryKey: ['subway', stationName, 'facilities'],
    queryFn: ({ signal }) => getSubwayFacilities(stationName, signal),
    enabled: enabled && Boolean(stationName),
    staleTime: 86_400_000,
  });
}

/** 정적 역 좌표는 하루 재사용하며 지도 이동 때마다 다시 요청하지 않는다. */
export function useSubwayMapStations() {
  return useQuery({
    queryKey: ['subway', 'map-stations'],
    queryFn: ({ signal }) => getSubwayMapStations(signal),
    staleTime: 86_400_000,
    gcTime: 86_400_000,
  });
}
