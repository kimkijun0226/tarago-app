import { WEEKDAYS, WEEKDAY_ORDER } from './alert-form';
import { readStages } from './alert-stages';
import type { SentencePart } from '@/shared/ui/tag-sentence';

type Conditions = {
  days: number[];
  startTime: string;
  endTime: string;
  thresholdMinutes: number;
  scheduledEnabled?: boolean;
  proximityEnabled?: boolean;
  radius?: number;
  repeatMinutes?: number;
  notificationStages?: number[];
  advanceRepeatMinutes?: 5 | 10;
};

/** 자주 쓰는 요일 묶음은 한 단어로 줄여 목록에서 바로 읽히게 한다. */
export function describeDays(days: number[]) {
  const key = [...days].sort().join('');
  if (key === '0123456') return '매일';
  if (key === '12345') return '평일';
  if (key === '06') return '주말';
  return WEEKDAY_ORDER.filter((day) => days.includes(day)).map((day) => WEEKDAYS[day]).join('·');
}

/** 언제, 어디에서, 얼마나 자주 알리는지 문장 조각으로 설명한다. 바꿀 수 있는 값은 태그로 보인다. place는 '유한대학교 정류장'처럼 부르는 이름이다. */
export function alertConditions(alert: Conditions, place: string) {
  const days = describeDays(alert.days);
  const minutes = alert.thresholdMinutes;
  const lead = minutes === 60 ? '1시간' : `${minutes}분`;
  const stages = readStages(minutes, alert.notificationStages, alert.advanceRepeatMinutes);
  const when: SentencePart[] = !alert.notificationStages?.length
    ? [{ tag: `${lead} 전` }, '에']
    : stages.custom
      ? [{ tag: `${alert.notificationStages.filter(Boolean).join('·')}분 전` }, '에']
      : stages.interval && minutes > 5
        ? [{ tag: `${lead} 전` }, '부터 ', { tag: `${stages.interval}분마다` }]
        : [{ tag: `${lead} 전` }, '에 ', { tag: '한 번' }];
  const timeParts: SentencePart[] = [
    { tag: days }, ' ', { tag: alert.startTime }, '부터 ', { tag: alert.endTime }, '까지, 도착 ', ...when,
    ...(stages.urgent && !stages.custom && alert.notificationStages?.length
      ? [', 마지막 ', { tag: `${Math.min(5, minutes)}분` }, '은 ', { tag: '1분마다' }]
      : []),
    ' 알려요.',
  ];
  const placeParts: SentencePart[] = [
    { tag: days }, ` ${place} `, { tag: `${alert.radius ?? 200}m` }, ' 안에 있으면 ',
    ...(alert.repeatMinutes === 0 ? [{ tag: '한 번' }] : [{ tag: `${alert.repeatMinutes ?? 5}분마다` }, ' 반복해서']),
    ' 알려요.',
  ];
  return [
    ...(alert.scheduledEnabled !== false ? [{ kind: 'time' as const, parts: timeParts }] : []),
    ...(alert.proximityEnabled ? [{ kind: 'location' as const, parts: placeParts }] : []),
  ];
}
