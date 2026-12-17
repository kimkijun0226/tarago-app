import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { round, space, tone, type } from '@/shared/ui/design';
import { SetupHeader } from '@/shared/ui/setup-header';
import { Button, IconButton, palette, Switch } from '@/shared/ui/tds';
import { useRecoveryStore } from '@/shared/model/recovery-store';
import Sortable from 'react-native-sortables';
import { AlertSetupPreview } from './alert-setup-preview';
import { RouteBadge } from '@/shared/ui/route-badge';
import { AlertDetail } from './alert-arrival-times';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ensureProximityPermission } from '../model/alert-runtime';
import { showAlertError } from '../model/alert-error-dialog';
import type { alertConditions } from '../model/alert-conditions';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAppStore } from '@/shared/model/app-store';
import { WEEKDAYS, WEEKDAY_ORDER } from '../model/alert-form';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** 빈 목록에서 지도로 이어지는 추가 카드. 새로고침은 페이지 헤더에만 둔다. */
export function EmptyAlertCard({
  transport,
  kind,
  disabled,
  onStart,
}: {
  transport: 'bus' | 'subway';
  kind: 'time' | 'location';
  onStart?: () => void;
  disabled?: boolean;
}) {
  const startSelection = useAppStore((s) => s.startAlertSelection);
  const [preparing, setPreparing] = useState(false);
  const operation = useRef(false);
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const animatePress = (value: number) => {
    scale.set(
      withTiming(value, {
        duration: 140,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
    );
  };
  const beginSelection = async () => {
    if (disabled || operation.current) return;
    operation.current = true;
    setPreparing(true);
    try {
      if (kind === 'location') {
        await ensureProximityPermission();
      }
      onStart?.();
      startSelection({ transport, kind, requestId: String(Date.now()) });
      router.navigate('/');
    } catch (error) {
      showAlertError('위치 알림 설정', error);
    } finally {
      operation.current = false;
      setPreparing(false);
    }
  };
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${transport === 'bus' ? '버스' : '지하철'} ${kind === 'time' ? '예약' : '위치'} 알림 설정하기`}
      accessibilityHint="지도에서 알림 대상을 선택합니다"
      accessibilityState={{ disabled: !!disabled || preparing, busy: preparing }}
      disabled={disabled || preparing}
      onPress={() => void beginSelection()}
      onPressIn={() => animatePress(0.985)}
      onPressOut={() => animatePress(1)}
      style={[s.choiceCard, { opacity: disabled ? 0.4 : 1 }, pressStyle]}
    >
      <AlertSetupPreview transport={transport} kind={kind} preparing={preparing} />
    </AnimatedPressable>
  );
}

export function AlertPageHeader({
  transport,
  editing,
  saved,
  busy,
  onBack,
  onDelete,
  kind,
}: {
  transport: 'bus' | 'subway';
  kind: 'time' | 'location';
  onDelete?: () => void;
  editing: boolean;
  /** 이미 저장한 알림을 고치는 중인지 여부. */
  saved: boolean;
  busy: boolean;
  onBack: () => void;
}) {
  return (
    <SetupHeader
      current={editing ? 2 : 0}
      labels={['알림 종류', '지도 선택', '알림 설정']}
      headerTitle={saved ? '알림 수정' : '알림 추가'}
      title={
        editing
          ? `${transport === 'bus' ? '버스' : '지하철'} 알림을 ${kind === 'time' ? '언제' : '어디에서'} 받을까요?`
          : '어떤 알림을 받을까요?'
      }
      onBack={onBack}
      right={
        onDelete ? (
          <IconButton
            name={{ ios: 'trash', android: 'delete_outline' }}
            label="알림 삭제"
            color={tone.danger}
            disabled={busy}
            onPress={onDelete}
          />
        ) : undefined
      }
      disabled={busy}
    />
  );
}

/** 선택 전후에 크기와 굵기를 바꾸지 않고 색으로만 구분한다. */
export function AlertChoice({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.option,
        selected ? s.selected : pressed && s.pressed,
        disabled && s.disabled,
      ]}
    >
      <Text style={[type.strong, selected && s.selectedText]}>{label}</Text>
    </Pressable>
  );
}

const DAY_PRESETS = [
  { label: '평일', days: [1, 2, 3, 4, 5] },
  { label: '주말', days: [0, 6] },
  { label: '매일', days: [0, 1, 2, 3, 4, 5, 6] },
];

/** 자주 쓰는 묶음은 한 번에 고르고, 아래에서 요일을 하나씩 바꾼다. */
export function AlertWeekdays({
  days,
  onChange,
  disabled,
}: {
  days: number[];
  onChange: (days: number[]) => void;
  disabled?: boolean;
}) {
  return (
    <View style={{ gap: space.s }}>
      <View style={s.options}>
        {DAY_PRESETS.map((preset) => (
          <View key={preset.label} style={{ flex: 1 }}>
            <AlertChoice
              label={preset.label}
              selected={[...days].sort().join() === preset.days.join()}
              disabled={disabled}
              onPress={() => onChange(preset.days)}
            />
          </View>
        ))}
      </View>
      <View style={s.options}>
        {WEEKDAY_ORDER.map((day) => {
          const selected = days.includes(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${WEEKDAYS[day]}요일`}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              hitSlop={{ left: 4, right: 4 }}
              onPress={() =>
                onChange(selected ? days.filter((d) => d !== day) : [...days, day].sort())
              }
              style={({ pressed }) => [
                s.weekday,
                selected ? s.weekdaySelected : pressed && s.pressed,
                disabled && s.disabled,
              ]}
            >
              <Text style={[type.strong, selected && s.weekdaySelectedText]}>{WEEKDAYS[day]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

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

/** 알림을 받는 기준을 색·아이콘·글자로 함께 알려 색을 구분하기 어려워도 읽을 수 있게 한다. */
function KindTag({ kind, enabled, short }: { kind: 'time' | 'location'; enabled: boolean; short: boolean }) {
  const place = kind === 'location';
  const color = !enabled ? palette.grey600 : place ? tone.place : tone.accentText;
  return (
    <View style={[s.kindTag, short && s.kindTagShort, { backgroundColor: !enabled ? tone.well : place ? tone.placeWell : tone.accentWell }]}>
      <SymbolView
        name={place ? { ios: 'location.fill', android: 'near_me' } : { ios: 'clock.fill', android: 'schedule' }}
        size={16}
        tintColor={color}
      />
      {short ? null : <Text style={[type.strong, { color }]}>{MODE_LABEL[kind]}</Text>}
    </View>
  );
}

/**
 * 버스·지하철 목록이 공유하는 카드. 접힌 상태에는 노선·장소·남은 시간·알림 종류만 두고,
 * 가끔 쓰는 다음 차·조건·끄기·수정은 눌렀을 때 펼친다. 저장과 삭제는 각 도메인 훅이 수행한다.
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
  arrivalDetails,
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
  arrivalDetails: ReactNode;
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
  return (
    <View>
      <Sortable.Handle>
        <Sortable.Touchable gestureMode="simultaneous" onLongPress={onLongPress}>
          <View style={s.savedCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${title} ${MODE_LABEL[mode]} 알림${enabled ? '' : ' 꺼짐'}`}
              accessibilityHint={open ? '눌러서 접기' : '눌러서 자세히 보기'}
              accessibilityState={{ expanded: open }}
              disabled={editing}
              onPress={() => setExpanded((value) => !value)}
              onLongPress={onLongPress}
              delayLongPress={300}
              style={s.savedSummary}
            >
              <View style={s.savedLine}>
                <RouteBadge transport={transport} name={routeName} color={color} muted={!enabled} />
                <Text numberOfLines={1} style={[type.strong, s.savedPlace, !enabled && s.off]}>{place}</Text>
                <View style={editing && s.hidden}>
                  {enabled ? arrivalTime : <Text style={[type.strong, s.off]}>꺼짐</Text>}
                </View>
              </View>
              <View style={s.savedLine}>
                <View style={s.kindTags}>
                  {conditions.map(({ kind }) => <KindTag key={kind} kind={kind} enabled={enabled} short={conditions.length > 1} />)}
                </View>
                <Text numberOfLines={1} style={[type.body, s.savedPlace]}>
                  {enabled && pausedToday ? '오늘은 쉬어요' : heading}
                </Text>
                <View style={editing && s.hidden}>
                  <SymbolView
                    name={open ? { ios: 'chevron.up', android: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more' }}
                    size={16}
                    weight="semibold"
                    tintColor={palette.grey500}
                  />
                </View>
              </View>
              {notice ? <Text style={[type.body, { color: tone.danger }]}>{notice}</Text> : null}
            </Pressable>
            {open ? (
              <View style={s.savedDetails}>
                {enabled ? arrivalDetails : null}
                {conditions.map(({ kind, text }) => (
                  <AlertDetail key={kind} label={MODE_LABEL[kind]}>{text}</AlertDetail>
                ))}
                <View style={s.savedSwitch}>
                  <Text style={type.body}>알림 받기</Text>
                  <Switch label={`${title} 전체 알림 활성화`} disabled={busy} value={enabled} onChange={onToggle} />
                </View>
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
            ) : null}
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
    </View>
  );
}

/** 설명은 최종 설정 끝에서 한 번만 표시한다. */
export function AlertSetupNote({
  scheduled,
  proximity,
}: {
  scheduled: boolean;
  proximity: boolean;
}) {
  return (
    <Text style={[type.body, { paddingHorizontal: space.s }]}>
      {proximity
        ? scheduled
          ? '정한 시간이나 선택한 장소 근처에서 도착 정보를 알려드려요.'
          : '설정한 반경 안에서 도착 정보를 알려드려요.'
        : '정한 시간에 도착 정보를 알려드려요.'}
    </Text>
  );
}

const s = StyleSheet.create({
  choiceCard: { borderRadius: round.card, backgroundColor: tone.card },
  options: { flexDirection: 'row', gap: space.s },
  option: {
    minHeight: 56,
    paddingHorizontal: space.s,
    borderRadius: round.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tone.well,
  },
  selected: { backgroundColor: tone.accentWell },
  selectedText: { color: tone.accentText },
  pressed: { backgroundColor: tone.pressed },
  disabled: { opacity: 0.4 },
  weekday: {
    flex: 1,
    minHeight: 48,
    borderRadius: round.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tone.well,
  },
  weekdaySelected: { backgroundColor: tone.accent },
  weekdaySelectedText: { color: tone.onAccent },
  savedCard: { borderRadius: round.card, backgroundColor: tone.card },
  savedSummary: { padding: space.m, gap: space.s },
  savedLine: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space.s },
  savedPlace: { flex: 1 },
  savedDetails: { paddingHorizontal: space.m, paddingBottom: space.m, gap: space.s },
  savedSwitch: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  savedAction: { flex: 1, minHeight: 48 },
  // 노선 이름표와 같은 폭을 써서 장소와 방면의 시작선을 맞춘다.
  kindTags: { width: 80, flexDirection: 'row', gap: space.s },
  kindTag: { flex: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, borderRadius: round.inner },
  kindTagShort: { minWidth: 32 },
  hidden: { opacity: 0 },
  off: { color: palette.grey500 },
  remove: { position: 'absolute', top: space.m, right: space.m, zIndex: 2, borderRadius: round.control, backgroundColor: tone.dangerWell },
});
