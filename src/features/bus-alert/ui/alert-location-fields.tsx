import { Text, View } from 'react-native';
import { space, type } from '@/shared/ui/design';
import { Card, SegmentedControl } from '@/shared/ui/tds';
import { AlertWeekdays } from './alert-components';

export function AlertLocationFields({
  days,
  radius,
  repeatMinutes,
  onDaysChange,
  onRadiusChange,
  onRepeatMinutesChange,
  disabled,
  showDays = true,
}: {
  days: number[];
  radius: number;
  repeatMinutes: number;
  onDaysChange: (days: number[]) => void;
  onRadiusChange: (radius: 100 | 200 | 300 | 500) => void;
  onRepeatMinutesChange: (minutes: number) => void;
  disabled?: boolean;
  showDays?: boolean;
}) {
  return (
    <View style={{ gap: space.m }}>
      {showDays && (
        <Card>
          <Text style={type.title}>무슨 요일에 받을까요?</Text>
          <AlertWeekdays days={days} onChange={onDaysChange} disabled={disabled} />
        </Card>
      )}
      <Card>
        <Text style={type.title}>얼마나 가까워지면 알려드릴까요?</Text>
        <SegmentedControl
          value={radius as 100 | 200 | 300 | 500}
          onChange={onRadiusChange}
          disabled={disabled}
          options={([100, 200, 300, 500] as const).map((value) => ({ value, label: `${value}m` }))}
        />
      </Card>
      <Card>
        <Text style={type.title}>얼마나 자주 다시 알려드릴까요?</Text>
        <SegmentedControl
          value={repeatMinutes}
          onChange={onRepeatMinutesChange}
          disabled={disabled}
          options={[0, 1, 3, 5, 10].map((value) => ({ value, label: value === 0 ? '한 번' : `${value}분` }))}
        />
      </Card>
    </View>
  );
}
