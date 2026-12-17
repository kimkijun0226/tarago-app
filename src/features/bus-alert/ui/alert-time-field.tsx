import { round, space, tone, type } from '@/shared/ui/design';
import { Button } from '@/shared/ui/tds';
import { MotionModal } from '@/shared/ui/motion';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 한국 시간 예약을 편집한다. 휠은 전체 너비로 열어 작은 화면에서도 시간 열이 잘리지 않게 한다. */
export function AlertTimeRange({
  startTime,
  endTime,
  onChange,
  disabled = false,
}: {
  startTime: string;
  endTime: string;
  onChange: (value: { startTime: string; endTime: string }) => void;
  disabled?: boolean;
}) {
  const [active, setActive] = useState<'startTime' | 'endTime' | null>(null);
  const insets = useSafeAreaInsets();
  const value = active === 'endTime' ? endTime : startTime;
  const [hours, minutes] = value.split(':').map(Number);
  const date =
    Platform.OS === 'ios'
      ? new Date(`2000-01-01T${value}:00+09:00`)
      : new Date(2000, 0, 1, hours, minutes);
  const close = () => setActive(null);
  const picker =
    active && !disabled ? (
      <DateTimePicker
        value={date}
        mode="time"
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        presentation={Platform.OS === 'android' ? 'dialog' : 'inline'}
        // iOS는 is24Hour를 사용하지 않아 24시간제 locale을 직접 지정한다.
        locale={Platform.OS === 'ios' ? 'en_GB' : 'ko_KR'}
        timeZoneName="Asia/Seoul"
        is24Hour
        themeVariant="light"
        accentColor={tone.accent}
        disabled={disabled}
        style={{ width: '100%' }}
        onDismiss={close}
        onValueChange={(_, selected) => {
          const time =
            Platform.OS === 'ios'
              ? new Date(selected.getTime() + 9 * 3600_000).toISOString().slice(11, 16)
              : `${String(selected.getHours()).padStart(2, '0')}:${String(selected.getMinutes()).padStart(2, '0')}`;
          onChange({ startTime, endTime, [active]: time });
          if (Platform.OS === 'android') close();
        }}
      />
    ) : null;
  return (
    <>
      <View style={s.range}>
        {(['startTime', 'endTime'] as const).map((field) => {
          const time = field === 'startTime' ? startTime : endTime;
          const name = field === 'startTime' ? '시작' : '종료';
          return (
            <Pressable
              key={field}
              accessibilityRole="button"
              accessibilityLabel={`${name} 시간 선택, ${time.replace(':', ' : ')}`}
              disabled={disabled}
              onPress={() => setActive(field)}
              style={({ pressed }) => [s.time, pressed && { backgroundColor: tone.pressed }, disabled && { opacity: 0.4 }]}
            >
              <Text style={type.body}>{name}</Text>
              <Text style={[type.display, s.clock]}>{time}</Text>
            </Pressable>
          );
        })}
      </View>
      {Platform.OS === 'ios' ? (
        <MotionModal kind="sheet"
          visible={active !== null && !disabled}
          onRequestClose={close}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Pressable
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
              }}
              accessibilityRole="button"
              accessibilityLabel="시간 선택 닫기"
              onPress={close}
            />
            <View style={[s.sheet, { marginBottom: Math.max(space.s, insets.bottom) }]}>
              <Text accessibilityRole="header" style={type.title}>
                {active === 'endTime' ? '언제까지 받을까요?' : '언제부터 받을까요?'}
              </Text>
              {picker}
              <Button title="완료" accessibilityLabel="시간 선택 완료" onPress={close} />
            </View>
          </View>
        </MotionModal>
      ) : (
        picker
      )}
    </>
  );
}

const s = StyleSheet.create({
  range: { flexDirection: 'row', gap: space.s },
  time: { flex: 1, padding: space.m, borderRadius: round.control, backgroundColor: tone.well },
  clock: { fontVariant: ['tabular-nums'] },
  sheet: { marginHorizontal: space.s, padding: space.l, gap: space.m, borderRadius: round.card, backgroundColor: tone.card },
});
