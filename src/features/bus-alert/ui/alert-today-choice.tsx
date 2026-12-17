import { Button } from '@/shared/ui/tds';

/** 예약은 그대로 두고 오늘 받을 알림만 쉬거나 다시 켠다. 버튼에는 누르면 일어날 일을 적는다. */
export function AlertTodayChoice({ value, disabled, onChange, onLongPress }: {
  value: boolean; disabled: boolean; onChange: (value: boolean) => void; onLongPress?: () => void;
}) {
  return (
    <Button
      variant={value ? 'neutral' : 'weak'}
      title={value ? '오늘만 끄기' : '오늘 다시 켜기'}
      accessibilityLabel={`오늘 알림 ${value ? '켜짐, 눌러서 끄기' : '꺼짐, 눌러서 켜기'}`}
      disabled={disabled}
      onLongPress={onLongPress}
      onPress={() => onChange(!value)}
      style={{ flex: 1, minHeight: 48 }}
    />
  );
}
