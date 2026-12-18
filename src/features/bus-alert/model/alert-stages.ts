/** 도착까지 남은 분을 기준으로 반복 시점과 직전 알림을 서버가 받는 발송 단계로 바꾼다. */
export function stagesFor(minutes: number, interval: number, urgent: boolean) {
  const stages = [minutes];
  if (interval) for (let n = minutes - interval; n > 0; n -= interval) stages.push(n);
  if (urgent) for (let n = Math.min(5, minutes); n >= 0; n--) stages.push(n);
  return [...new Set(stages)].sort((a, b) => b - a);
}

/** 저장된 발송 단계를 반복 간격과 직전 알림으로 되돌린다. 화면의 선택지로 만들 수 없는 값이면 custom이다. */
export function readStages(minutes: number, stages: number[] = [], advanceRepeatMinutes?: 5 | 10) {
  const saved = [...stages].sort((a, b) => b - a).join();
  const urgent = Array.from({ length: Math.min(5, minutes) + 1 }, (_, n) => n).every((n) => stages.includes(n));
  const interval = advanceRepeatMinutes ?? [0, 5, 10].find((n) => stagesFor(minutes, n, urgent).join() === saved);
  return { interval: interval ?? 0, urgent, custom: interval === undefined };
}

const clock = (hour: number, minute: number) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

/** 같은 날 안에서만 뒤로 옮긴다. 23:59를 넘으면 null이다. */
export function addMinutes(time: string, minutes: number) {
  const [hour, minute] = time.split(':').map(Number);
  const total = hour * 60 + minute + minutes;
  return total < 24 * 60 ? clock(Math.floor(total / 60), total % 60) : null;
}
