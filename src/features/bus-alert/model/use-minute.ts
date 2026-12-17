import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/** 오늘만 끄기가 풀리는 시각처럼 분 단위로 바뀌는 표시에 쓴다. 화면에 있을 때만 갱신한다. */
export function useMinute() {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      const refresh = () => setNow(Date.now());
      refresh();
      const timer = setInterval(refresh, 60_000);
      const subscription = AppState.addEventListener('change', refresh);
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, []),
  );
  return now;
}
