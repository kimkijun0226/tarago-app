/** @fileoverview 서버가 정규화한 역별 실시간 열차 도착정보의 계약과 조회 요청을 정의한다. */

import { apiClient } from '@/shared/api/client';
import { terminatesAtStation } from '../model/subway-direction';

/** 서버 수신 시각과 남은 도착 초를 함께 제공하는 열차. etaSeconds가 null이면 안내 문구를 사용한다. */
export interface SubwayArrival {
  id: string;
  lineId: string;
  lineName: string;
  direction: string;
  destination: string;
  trainId: string;
  trainType: string;
  /** 공식 도착 순번에서 추출한 남은 역 수. 일반·급행의 각각 첫 열차를 비교한다. */
  remainingStations?: number;
  arrivalMessage: string;
  locationMessage: string;
  arrivalCode: string;
  receivedAt: string | null;
  etaSeconds: number | null;
  etaSource?: 'official' | 'estimated' | 'schedule';
  etaMethod?: 'live_position' | 'schedule_position' | 'observed_travel';
  etaSampleCount?: number;
  etaPositionReceivedAt?: string;
  isLastTrain: boolean;
  stationId?: string;
  previousStationId?: string;
  nextStationId?: string;
  destinationDirection?: string;
}
/** fetchedAt은 목록 수집 시각이며 개별 열차의 receivedAt과 구분한다. */
export interface SubwayArrivals {
  stationName: string;
  fetchedAt: string;
  attribution: string;
  arrivals: SubwayArrival[];
}

/**
 * 공공 API 인증·정규화는 서버에 맡기고 실시간 도착정보를 읽는다.
 * @param stationName 조회할 역 이름.
 * @param signal Query의 요청 취소 신호.
 * @returns 수집 시각·출처와 열차 목록.
 */
export async function getSubwayArrivals(
  stationName: string,
  signal?: AbortSignal,
  target?: { lineId: string; direction: string; destination?: string; destinations?: string[]; expressOnly?: boolean; localOnly?: boolean },
): Promise<SubwayArrivals> {
  /** HTTP 응답 래퍼에서 화면에 전달할 서버 본문만 꺼낸다. */
  const { data } = await apiClient.get<SubwayArrivals>(
    target ? '/subway/alert-arrivals' : '/subway/arrivals',
    {
      params: {
        stationName,
        fresh: 1,
        lineId: target?.lineId,
        direction: target?.direction,
        destination: target?.destination,
        expressOnly: target?.expressOnly ? 'true' : undefined,
        localOnly: target?.localOnly ? 'true' : undefined,
        destinations: target?.destinations ? JSON.stringify(target.destinations) : undefined,
      },
      signal,
    },
  );
  // 종착 열차를 거르지 않는 이전 서버 응답에서도 탈 수 없는 열차는 표시하지 않는다.
  return {
    ...data,
    arrivals: data.arrivals.filter(
      (train) => !terminatesAtStation(train.lineId, train.destination, stationName),
    ),
  };
}
