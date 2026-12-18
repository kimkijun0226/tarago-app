import { WEEKDAYS, WEEKDAY_ORDER } from './alert-form';

type Conditions = {
  days: number[];
  startTime: string;
  endTime: string;
  thresholdMinutes: number;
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
  return WEEKDAY_ORDER.filter((day) => days.includes(day)).map((day) => WEEKDAYS[day]).join('·');
}

/** 언제, 어디에서, 얼마나 자주 알리는지 한 문장으로 설명한다. place는 '유한대학교 정류장'처럼 부르는 이름이다. */
export function alertConditions(alert: Conditions, place: string) {
  const days = describeDays(alert.days);
  const lead = alert.thresholdMinutes === 60 ? '1시간' : `${alert.thresholdMinutes}분`;
  const repeat = alert.repeatMinutes === 0 ? '한 번' : `${alert.repeatMinutes ?? 5}분마다 반복해서`;
  return [
    ...(alert.scheduledEnabled !== false
      ? [{
          kind: 'time' as const,
          text: `${days} ${alert.startTime}부터 ${alert.endTime}까지, 도착 ${lead} 전에 알림을 보내요.`,
        }]
      : []),
    ...(alert.proximityEnabled
      ? [{
          kind: 'location' as const,
          text: `${days} ${place} ${alert.radius ?? 200}m 안에 있으면 ${repeat} 알림을 보내요.`,
        }]
      : []),
  ];
}
