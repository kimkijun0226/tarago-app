/** @fileoverview 서버가 발송한 알림을 날짜별로 모아 최신순으로 보여준다. */
import { useCallback, useMemo } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { ActivityIndicator, AppState, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { AppHeader } from '@/shared/ui/app-header';
import { round, space, tone, type } from '@/shared/ui/design';
import { ListSkeleton } from '@/shared/ui/loading-skeleton';
import { Button, IconBadge, Result } from '@/shared/ui/tds';
import { TransportIcon } from '@/shared/ui/transport-icon';
import type { NotificationHistoryItem } from '../api/alerts';
import { useMarkHistoryRead } from '../model/notification-read-state';
import { openAlertTarget } from '../model/open-alert-target';
import { useNotificationHistory } from '../model/use-notification-history';

const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const day = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short',
});

function groupByDay(items: NotificationHistoryItem[]) {
  const now = Date.now();
  const today = day.format(now), yesterday = day.format(now - 86_400_000);
  const sections: { title: string; data: NotificationHistoryItem[] }[] = [];
  for (const item of items) {
    const date = day.format(new Date(item.sentAt));
    const title = date === today ? '오늘' : date === yesterday ? '어제' : date;
    const last = sections.at(-1);
    if (last?.title === title) last.data.push(item);
    else sections.push({ title, data: [item] });
  }
  return sections;
}

export function NotificationHistoryScreen() {
  const history = useNotificationHistory();
  const { refetch } = history;
  const { mutate: markRead } = useMarkHistoryRead();
  const newest = history.data?.pages[0]?.items[0]?.id;
  useFocusEffect(
    useCallback(() => {
      const mark = () => {
        if (newest && AppState.currentState === 'active') markRead(newest);
      };
      mark();
      const listener = AppState.addEventListener('change', mark);
      return () => listener.remove();
    }, [newest, markRead]),
  );
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  const sections = useMemo(
    () => groupByDay(history.data?.pages.flatMap((page) => page.items) ?? []),
    [history.data],
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={s.page}>
      <View style={s.header}>
        <AppHeader
          title="받은 알림"
          backLabel="알림 내역 닫기"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/alerts'))}
        />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={s.content}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetching) void history.fetchNextPage();
        }}
        ListEmptyComponent={
          history.isPending ? (
            <ListSkeleton variant="history" />
          ) : history.isError ? (
            <Result
              image={null}
              title="알림을 불러오지 못했어요"
              description="연결을 확인하고 다시 시도해주세요."
              action="다시 시도"
              onPress={() => void refetch()}
            />
          ) : (
            <Result
              image={<SymbolView name={{ ios: 'bell', android: 'notifications_none' }} size={48} tintColor={tone.muted} />}
              title="아직 받은 알림이 없어요"
              description="도착 알림을 받으면 여기에 모아둘게요."
            />
          )
        }
        ListFooterComponent={
          history.isFetchingNextPage ? (
            <ActivityIndicator color={tone.accent} style={{ padding: space.m }} />
          ) : history.isFetchNextPageError ? (
            <Button variant="weak" title="이전 알림 다시 불러오기" onPress={() => void history.fetchNextPage()} />
          ) : null
        }
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={[type.title, s.day]}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title} 대상으로 이동`}
            disabled={!item.alertId}
            onPress={() => {
              if (item.alertId)
                void openAlertTarget(item.transport, item.alertId, `history:${item.id}:${Date.now()}`);
            }}
            style={({ pressed }) => [s.item, pressed && { backgroundColor: tone.pressed }]}
          >
            <IconBadge>
              <TransportIcon transport={item.transport} size={24} tintColor={tone.accent} />
            </IconBadge>
            <View style={{ flex: 1, gap: space.s }}>
              <View>
                <Text style={type.strong}>{item.title}</Text>
                <Text style={type.body}>
                  {clock.format(new Date(item.sentAt))} · {item.kind === 'location' ? '위치 알림' : '예약 알림'}
                </Text>
              </View>
              <Text style={type.strong}>{item.body}</Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: tone.page },
  header: { paddingHorizontal: space.m },
  content: { flexGrow: 1, paddingHorizontal: space.m, paddingBottom: space.l, gap: space.s },
  day: { paddingTop: space.m },
  item: { flexDirection: 'row', gap: space.m, padding: space.m, borderRadius: round.card, backgroundColor: tone.card },
});
