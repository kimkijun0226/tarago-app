/** @fileoverview 실시간 열차의 표시 시간과 공식 시간표의 영업 상태를 계산한다. 화면·타이머·서버 요청에 의존하지 않는다. */

import type { SubwayArrival } from '../api/get-subway-arrivals';
import type { SubwayTimetable } from '../api/get-subway-station';
import { terminatesAtStation } from './subway-direction';

/**
 * 전역 안내는 남은 시간 뒤에 원문을 붙이고 그 외에는 제공된 도착 예정 초를 분·초로 표시한다.
 * @param arrival 서버가 정규화한 열차 도착정보.
 * @param now 현재 시각의 Unix 밀리초. 운행 종료 판단에 사용할 정보 시각을 비교한다.
 * @param elapsed 서버 목록을 조회한 뒤 경과한 초.
 * @returns 도착시간과 정보의 오래됨 여부. 예정 초가 없으면 시간 문구는 비운다.
 */
export function getArrivalTime(arrival: SubwayArrival, now: number, elapsed: number) {
  if (arrival.etaSource === 'schedule' && arrival.etaSeconds !== null) {
    const seconds = Math.max(0, Math.ceil(arrival.etaSeconds - elapsed));
    return { text: `시간표 · ${Math.floor(seconds / 60)}분 ${seconds % 60}초`, stale: false };
  }
  const receivedAt =
    arrival.etaSource === 'estimated' ? arrival.etaPositionReceivedAt : arrival.receivedAt;
  const receipt = receivedAt ? Date.parse(receivedAt) : NaN;
  const stale = !Number.isFinite(receipt) || now - receipt > 120_000;
  const state = { '0': '진입', '1': '도착', '2': '출발' }[arrival.arrivalCode];
  if (state) return { text: state, stale };
  const message = arrival.arrivalMessage?.trim();
  if (
    message &&
    (['3', '4', '5'].includes(arrival.arrivalCode) || /^전역\s*(진입|도착|출발)$/.test(message))
  ) {
    const seconds = Math.floor((arrival.etaSeconds ?? 0) - elapsed);
    // 즐겨찾기와 같은 남은 시간을 함께 보여 준다. 좁은 카드에서 잘려도 시간이 남도록 앞에 둔다.
    const left = seconds > 0 ? `${seconds >= 60 ? `${Math.floor(seconds / 60)}분 ` : ''}${seconds % 60}초 · ` : '';
    return { text: `${left}${message}`, stale };
  }
  if (arrival.etaSeconds === null || !Number.isFinite(arrival.etaSeconds))
    return { text: '', stale };

  const seconds = Math.floor(arrival.etaSeconds - elapsed);
  // 예측 시간이 소진된 것만으로 실제 도착을 확정하지 않는다.
  if (seconds <= 0) return { text: message || '', stale };
  return { text: `${Math.floor(seconds / 60)}분 ${seconds % 60}초`, stale };
}

/** 현재 영업일 시간표의 아직 출발하지 않은 열차를 남은 시간 카드로 변환한다. */
export function getScheduledArrivals(
  directions: SubwayTimetable['directions'],
  lineId: string,
  lineName: string,
  now: number,
  stationName: string,
): SubwayArrival[] {
  return directions.flatMap((entry) =>
    entry.trains.flatMap((train, index) => {
      if (terminatesAtStation(lineId, train.destination, stationName)) return [];
      const departure = getScheduledDepartureAt(train.departureTime, now);
      if (!Number.isFinite(departure) || departure < now) return [];
      return [
        {
          id: `schedule:${entry.direction}:${train.trainId}:${train.departureTime}:${index}`,
          lineId,
          lineName,
          direction: entry.direction,
          destination: train.destination,
          trainId: train.trainId,
          trainType: train.isExpress ? '급행' : '일반',
          arrivalMessage: '',
          locationMessage: '',
          arrivalCode: '',
          receivedAt: new Date(now).toISOString(),
          etaSeconds: Math.ceil((departure - now) / 1000),
          etaSource: 'schedule' as const,
          isLastTrain: index === entry.trains.length - 1,
        },
      ];
    }),
  );
}

export function isUsableSubwayArrival(train: SubwayArrival, fetchedAt: number, now: number) {
  const age = (now - fetchedAt) / 1000;
  if (!Number.isFinite(age) || age < -30 || age >= 90 || train.arrivalCode === '2') return false;
  const estimated = train.etaSource === 'estimated' && !['0', '1'].includes(train.arrivalCode);
  const receipt = Date.parse((train.etaSource === 'estimated'
    ? train.etaPositionReceivedAt : train.receivedAt) ?? '');
  const receiptAge = now - receipt;
  // 서버가 열차 위치를 3분마다 갱신하므로 예측은 그동안 유지한다. 짧게 자르면 시간표와 번갈아 표시된다.
  if (train.etaSource !== 'schedule' && Number.isFinite(receipt) && receiptAge > (estimated ? 195_000 : 120_000)) return false;
  // 서버 예측의 하한은 15초다. 오래된 위치에서 나온 하한값은 이미 지나간 열차일 수 있다.
  if (estimated && receiptAge > 60_000 && train.etaSeconds !== null && train.etaSeconds <= 15) return false;
  if (train.arrivalCode === '0' || train.arrivalCode === '1') return age < 30;
  return train.etaSeconds !== null && Number.isFinite(train.etaSeconds) &&
    train.etaSeconds > 0 && train.etaSeconds >= Math.max(0, age) - 15;
}

/** 공식 실시간, 열차 위치 예측, 시간표 순으로 하나의 근거만 고른다. 지도·즐겨찾기·알림이 함께 쓴다. */
export function preferredSubwayArrivals(live: SubwayArrival[], scheduled: SubwayArrival[]) {
  const official = live.filter((train) => train.etaSource !== 'estimated' && train.etaSource !== 'schedule');
  if (official.length) return official;
  const estimated = live.filter((train) => train.etaSource === 'estimated');
  if (estimated.length) return estimated;
  return scheduled.length ? scheduled : live;
}

/** 같은 방면의 일반·급행 후보를 실제 도착시간, 없으면 남은 역 수 순으로 정렬한다. */
export function getUpcomingTrains(arrivals: SubwayArrival[]) {
  const trains = arrivals.filter((arrival) => arrival.arrivalCode !== '2');
  const order = (arrival: SubwayArrival) => {
    if (arrival.etaSeconds !== null && Number.isFinite(arrival.etaSeconds))
      return arrival.etaSeconds;
    return ['0', '1', '3', '4', '5'].includes(arrival.arrivalCode) ? 0 : Infinity;
  };
  return [...trains].sort((a, b) => {
    const first = order(a),
      second = order(b);
    if (first !== second) return first - second;
    return (a.remainingStations ?? Infinity) - (b.remainingStations ?? Infinity);
  });
}

/**
 * 새벽 3시 전 시각을 전날 영업일의 연장으로 비교한다.
 * @param time HH:mm 또는 HH:mm:ss 형식의 공식 시각. 24시 이후 표기도 허용한다.
 * @returns 영업일 기준 분.
 */
function scheduleMinute(time: string) {
  /** 공식 시간표의 시·분을 숫자로 분리한다. 초 부분은 영업 상태의 분 단위 비교에 사용하지 않는다. */
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute + (hour < 3 ? 1440 : 0);
}

/** Convert an official departure time to the current Korean service day's timestamp. */
export function getScheduledDepartureAt(time: string, now: number) {
  const dayStart = Math.floor((now + 6 * 3_600_000) / 86_400_000) * 86_400_000 - 9 * 3_600_000;
  const seconds = Number(time.split(':')[2] ?? 0);
  return dayStart + (scheduleMinute(time) * 60 + seconds) * 1000;
}

/**
 * 공식 첫차·막차 범위 밖일 때만 운행 전·종료를 표시한다. 시간표 부재는 도착정보 없음으로 남긴다.
 * @param direction 확인할 서버 방면 이름.
 * @param directions 공식 시간표의 방면별 열차 목록.
 * @param currentServiceMinute 한국 시간의 영업일 기준 현재 분.
 * @returns 화면에 표시할 운행 상태 문구.
 */
export function getServiceStatus(
  direction: string,
  directions: SubwayTimetable['directions'],
  currentServiceMinute: number,
) {
  /** 판정할 방면과 이름이 같은 공식 첫차·막차 자료다. */
  const scheduled = directions.find((item) => item.direction === direction);
  if (
    scheduled?.lastTrain &&
    currentServiceMinute > scheduleMinute(scheduled.lastTrain.departureTime)
  )
    return '운행종료';
  if (
    scheduled?.firstTrain &&
    currentServiceMinute < scheduleMinute(scheduled.firstTrain.departureTime)
  )
    return '운행 전';
  return '도착정보 없음';
}
