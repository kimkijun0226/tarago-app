import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { tone } from '@/shared/ui/design';
import { IconButton } from '@/shared/ui/tds';
import { getNotificationHistory } from '../api/alerts';
import { useHistoryReadCursor } from '../model/notification-read-state';

/** 받은 알림을 다시 볼 수 있는 종과 읽지 않은 내역의 점. */
export function AlertHistoryBell({ disabled }: { disabled: boolean }) {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const latest = useQuery({
    queryKey: ['alerts', 'history', 'latest'],
    queryFn: ({ signal }) => getNotificationHistory(undefined, signal),
    enabled: focused,
    staleTime: 15_000,
    retry: false,
  });
  const read = useHistoryReadCursor();
  const id = latest.data?.items[0]?.id;
  const unread = !!id && read.data !== undefined && BigInt(id) > BigInt(read.data);
  return (
    <View>
      <IconButton
        name={{ ios: 'bell', android: 'notifications_none' }}
        label={unread ? '읽지 않은 알림 내역 보기' : '알림 내역 보기'}
        disabled={disabled}
        onPress={() => router.push('/notification-history')}
      />
      {unread && <View pointerEvents="none" style={s.dot} />}
    </View>
  );
}
const s = StyleSheet.create({
  dot: { position: 'absolute', right: 8, top: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: tone.danger },
});
