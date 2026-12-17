import { WEEKDAYS, WEEKDAY_ORDER } from './alert-form';

type Conditions = {
  days: number[];
  startTime: string;
  endTime: string;
  thresholdMinutes: number;
  advanceRepeatMinutes?: 5 | 10;
  scheduledEnabled?: boolean;
  proximityEnabled?: boolean;
  radius?: number;
  repeatMinutes?: number;
};

/** 자주 쓰는 요일 묶음은 한 단어로 줄여 목록에서 바로 읽히게 한다. */
export function describeDays(days: number[]) {
  const key = [...days].sort().join('');
  if (key === '0123456') return '매일';
  if (key === '12345') return '평일';
  if (key === '06') return '주말';
  return WEEKDAY_ORDER.filter((day) => days.includes(day)).map((day) => WEEKDAYS[day]).join(' · ');
}

/** 버스·지하철 목록이 같은 문장으로 알림을 받는 때와 장소를 보여준다. */
export function alertConditions(alert: Conditions) {
  const days = describeDays(alert.days);
  const lead = alert.thresholdMinutes === 60 ? '1시간' : `${alert.thresholdMinutes}분`;
  return [
    ...(alert.scheduledEnabled !== false
      ? [{
          kind: 'time' as const,
          title: `${days} ${alert.startTime}–${alert.endTime}`,
          detail: alert.advanceRepeatMinutes
            ? `도착 ${lead} 전부터 ${alert.advanceRepeatMinutes}분마다`
            : `도착 ${lead} 전부터 알림`,
        }]
      : []),
    ...(alert.proximityEnabled
      ? [{
          kind: 'location' as const,
          title: `${days} ${alert.radius ?? 200}m 안에 들어오면`,
          detail: alert.repeatMinutes === 0 ? '한 번만 알림' : `${alert.repeatMinutes ?? 5}분마다 알림`,
        }]
      : []),
  ];
}
