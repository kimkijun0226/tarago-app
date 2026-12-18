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
import { ExpandingCard } from '@/shared/ui/expanding-card';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { alertConditions } from '../model/alert-conditions';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  const [expanded, setExpanded] = useState(false);
  const open = expanded && !editing;
  const title = `${routeName} ${place}`;
  const mode = conditions.length > 1 ? 'both' : (conditions[0]?.kind ?? 'time');
  const press = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));
  return (
    <Animated.View style={pressStyle}>
      <Sortable.Handle>
        <Sortable.Touchable gestureMode="simultaneous" onLongPress={onLongPress}>
          <ExpandingCard
            open={open}
            details={
              <View style={s.savedDetails}>
                {conditions.map(({ kind, text }) => <Text key={kind} lineBreakStrategyIOS="hangul-word" style={type.body}>{text}</Text>)}
                <View style={s.options}>
                  {todayControl}
                  <Button
                    variant="neutral"
                    title="수정"
                    accessibilityLabel={`${title} ${MODE_LABEL[mode]} 알림 수정`}
                    disabled={busy}
                    onPress={onEdit}
                    style={s.savedAction}
                  />
                </View>
              </View>
            }
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${title} ${MODE_LABEL[mode]} 알림${enabled ? '' : ' 꺼짐'}`}
              accessibilityHint={open ? '눌러서 접기' : '눌러서 알림 조건 보기'}
              accessibilityState={{ expanded: open }}
              disabled={editing}
              onPressIn={() => press.set(withSpring(0.98, spring))}
              onPressOut={() => press.set(withSpring(1, spring))}
              onPress={() => setExpanded((value) => !value)}
              onLongPress={onLongPress}
              delayLongPress={300}
              style={s.savedSummary}
            >
              <View style={s.savedLine}>
                <AlertIcon transport={transport} kinds={conditions.map(({ kind }) => kind)} color={color} muted={!enabled} />
                <View style={s.savedPlace}>
                  <Text numberOfLines={1} style={[type.title, !enabled && s.off]}>
                    {routeName}
                    <Text style={[type.strong, !enabled && s.off]}>  {place}</Text>
                  </Text>
                  <Text numberOfLines={1} style={[type.body, !enabled && s.off]}>
                    {enabled && pausedToday ? '오늘은 쉬어요' : heading}
                  </Text>
                </View>
                <View style={s.switchSpace} />
              </View>
              {enabled ? arrivalTime : null}
              {notice ? <Text style={[type.body, { color: tone.danger }]}>{notice}</Text> : null}
            </Pressable>
            {/* 카드 버튼 안에 두면 VoiceOver가 스위치를 찾지 못한다. 편집 중에는 이 자리에 삭제 버튼이 놓인다. */}
            <View style={[s.switch, editing && s.hidden]}>
              <Switch label={`${title} 전체 알림 활성화`} disabled={busy || editing} value={enabled} onChange={onToggle} />
            </View>
          </ExpandingCard>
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
    </Animated.View>
  );
}

const s = StyleSheet.create({
  options: { flexDirection: 'row', gap: space.s },
  savedSummary: { padding: space.m, gap: space.m },
  savedLine: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.m },
  savedPlace: { flex: 1 },
  switchSpace: { width: 52 },
  switch: { position: 'absolute', top: space.m, right: space.m, height: 48, justifyContent: 'center' },
  savedDetails: { paddingHorizontal: space.m, paddingBottom: space.m, gap: space.m },
  savedAction: { flex: 1, minHeight: 48 },
  hidden: { opacity: 0 },
  off: { color: palette.grey500 },
  remove: { position: 'absolute', top: space.m, right: space.m, zIndex: 2, borderRadius: round.control, backgroundColor: tone.dangerWell },
});
