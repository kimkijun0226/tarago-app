import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { round, space, tone, type } from '@/shared/ui/design';
import { Button, IconButton, palette, Switch } from '@/shared/ui/tds';
import { useRecoveryStore } from '@/shared/model/recovery-store';
import Sortable from 'react-native-sortables';
import { AlertIcon } from '@/shared/ui/vehicle-icon';
import { PageModal } from '@/shared/ui/page-modal';
import { AppHeader } from '@/shared/ui/app-header';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { alertConditions } from '../model/alert-conditions';
import { TagSentence } from '@/shared/ui/tag-sentence';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAlertName } from '@/shared/model/alert-names';
import { openAlertTarget } from '../model/open-alert-target';

/** 활성 알림에 영향을 주는 오류를 공통 토스트와 동기화한다. */
export function AlertNotice({
  source,
  children,
  action,
  onAction,
}: {
  source: string;
  children: string | null;
  action?: string;
  onAction?: () => void | Promise<unknown>;
  disabled?: boolean;
}) {
  const actionRef = useRef(onAction);
  useEffect(() => {
    actionRef.current = onAction;
  }, [onAction]);
  useEffect(() => {
    const store = useRecoveryStore.getState();
    if (!children) {
      store.clear(source);
      return;
    }
    store.show({
      source,
      message: children,
      retry: async () => {
        await actionRef.current?.();
      },
      action,
    });
  }, [source, children, action]);
  return null;
}

const MODE_LABEL = { time: '예약', location: '위치', both: '예약 및 위치' } as const;

const spring = { damping: 18, stiffness: 320, reduceMotion: ReduceMotion.System };

/**
 * 버스·지하철 목록이 공유하는 카드. 노선과 장소, 켜기, 두 차의 시간을 바로 보여주고
 * 알림 조건 문장과 오늘만 끄기·수정은 눌렀을 때 펼친다. 저장과 삭제는 각 도메인 훅이 수행한다.
 */
export function SavedAlertCard({
  editing = false,
  onLongPress,
  alertId,
  routeName,
  color,
  place,
  heading,
  conditions,
  notice,
  arrivalTime,
  pausedToday,
  todayControl,
  transport,
  enabled,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: {
  editing?: boolean;
  onLongPress?: () => void;
  /** 기기에 저장한 이름을 찾고 지도에서 보기를 여는 데 쓴다. */
  alertId: string;
  transport: 'bus' | 'subway';
  routeName: string;
  color?: string;
  place: string;
  heading?: string;
  conditions: ReturnType<typeof alertConditions>;
  notice?: string;
  arrivalTime: ReactNode;
  pausedToday: boolean;
  todayControl: ReactNode;
  enabled: boolean;
  busy: boolean;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [detail, setDetail] = useState(false);
  const name = useAlertName(transport, alertId);
  const title = name ?? `${routeName} ${place}`;
  // 켜진 버스 알림은 아래 도착 줄마다 방면이 붙으므로 같은 방면을 위에서 빼 반복을 줄인다.
  const shownHeading = enabled && transport === 'bus' ? undefined : heading;
  const mode = conditions.length > 1 ? 'both' : (conditions[0]?.kind ?? 'time');
  const press = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));
  /** 상세 화면을 닫은 뒤 다음 동작을 한다. 닫히는 화면 위에 편집기·지도가 겹치지 않게 한다. */
  const closeThen = (action: () => void) => {
    setDetail(false);
    setTimeout(action, 240);
  };
  const icon = <AlertIcon transport={transport} kinds={conditions.map(({ kind }) => kind)} color={color} muted={!enabled} />;
  return (
    <Animated.View style={pressStyle}>
      <Sortable.Handle>
        <Sortable.Touchable gestureMode="simultaneous" onLongPress={onLongPress}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title} ${MODE_LABEL[mode]} 알림${enabled ? '' : ' 꺼짐'}`}
            accessibilityHint="눌러서 알림 설정 보기"
            disabled={editing}
            onPressIn={() => press.set(withSpring(0.98, spring))}
            onPressOut={() => press.set(withSpring(1, spring))}
            onPress={() => setDetail(true)}
            onLongPress={onLongPress}
            delayLongPress={300}
            style={s.tile}
          >
            {/* 두 칸 벤토: 아이콘(오른쪽 위에 스위치) 아래에 이름·정류장, 그 아래 도착 줄을 둔다. */}
            <View style={s.iconLine}>{icon}</View>
            <View>
              <Text numberOfLines={1} style={[type.title, !enabled && s.off]}>{name ?? routeName}</Text>
              <Text numberOfLines={1} style={[type.small, !enabled && s.off]}>{name ? `${routeName} ${place}` : place}</Text>
              {(enabled && pausedToday) || shownHeading ? (
                <Text numberOfLines={1} style={[type.small, !enabled && s.off]}>
                  {enabled && pausedToday ? '오늘은 쉬어요' : shownHeading}
                </Text>
              ) : null}
            </View>
            {enabled ? arrivalTime : null}
            {notice ? <Text style={[type.small, { color: tone.danger }]}>{notice}</Text> : null}
          </Pressable>
          {/* 카드 버튼 안에 두면 VoiceOver가 스위치를 찾지 못한다. 편집 중에는 이 자리에 삭제 버튼이 놓인다. */}
          <View style={[s.switch, editing && s.hidden]}>
            <Switch label={`${title} 전체 알림 활성화`} disabled={busy || editing} value={enabled} onChange={onToggle} />
          </View>
        </Sortable.Touchable>
      </Sortable.Handle>
      {editing && (
        <View style={s.remove}>
          <IconButton
            name={{ ios: 'trash.fill', android: 'delete' }}
            label={`${title} 알림 삭제`}
            color={tone.danger}
            disabled={busy}
            onPress={onDelete}
          />
        </View>
      )}
      <PageModal visible={detail} onRequestClose={() => setDetail(false)}>
        <View style={s.detailPage}>
          <View style={s.detailHeader}>
            <AppHeader title={title} onBack={() => setDetail(false)} />
          </View>
          <ScrollView contentContainerStyle={s.detailContent}>
            <View style={s.card}>
              <View style={s.detailLine}>
                {icon}
                <View style={s.flex}>
                  <Text numberOfLines={1} style={[type.title, !enabled && s.off]}>{name ?? routeName}</Text>
                  <Text numberOfLines={1} style={[type.body, !enabled && s.off]}>{[name ? `${routeName} ${place}` : place, heading].filter(Boolean).join(' · ')}</Text>
                </View>
              </View>
              {enabled ? arrivalTime : null}
            </View>
            <View style={s.card}>
              <View style={s.detailLine}>
                <Text style={[type.strong, s.flex]}>알림 받기</Text>
                <Switch label={`${title} 전체 알림 활성화`} disabled={busy} value={enabled} onChange={onToggle} />
              </View>
              {enabled ? todayControl : null}
            </View>
            <View style={s.card}>
              {conditions.map(({ kind, parts }) => (
                <View key={kind} style={s.condition}>
                  <Text style={type.small}>{kind === 'time' ? '예약 알림' : '위치 알림'}</Text>
                  <TagSentence parts={parts} />
                </View>
              ))}
            </View>
            <View style={s.actions}>
              <Button
                variant="weak"
                icon={{ ios: 'map', android: 'map' }}
                title="지도 보기"
                accessibilityLabel={`${title} 지도에서 보기`}
                disabled={busy}
                onPress={() => closeThen(() => void openAlertTarget(transport, alertId, `card:${alertId}:${Date.now()}`))}
              />
              <Button
                variant="weak"
                icon={{ ios: 'pencil', android: 'edit' }}
                title="수정"
                accessibilityLabel={`${title} ${MODE_LABEL[mode]} 알림 수정`}
                disabled={busy}
                onPress={() => closeThen(onEdit)}
              />
              <Button
                variant="danger"
                icon={{ ios: 'trash', android: 'delete_outline' }}
                title="삭제"
                accessibilityLabel={`${title} 알림 삭제`}
                disabled={busy}
                onPress={onDelete}
              />
            </View>
          </ScrollView>
        </View>
      </PageModal>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  tile: { padding: space.m, gap: space.s, borderRadius: round.card, backgroundColor: tone.surface },
  iconLine: { minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  switch: { position: 'absolute', top: space.m, right: space.m, height: 48, justifyContent: 'center' },
  detailPage: { flex: 1, backgroundColor: tone.canvas },
  detailHeader: { paddingHorizontal: space.m },
  detailContent: { padding: space.m, gap: space.s },
  card: { padding: space.m, gap: space.m, borderRadius: round.card, backgroundColor: tone.surface },
  detailLine: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.m },
  flex: { flex: 1 },
  condition: { gap: space.s },
  actions: { gap: space.s },
  hidden: { opacity: 0 },
  off: { color: palette.grey500 },
  remove: { position: 'absolute', top: space.m, right: space.m, zIndex: 2, borderRadius: round.control, backgroundColor: tone.dangerWell },
});

