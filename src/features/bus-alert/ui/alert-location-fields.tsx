import { Text, View } from 'react-native';
import { SegmentedControl } from '@/shared/ui/tds';
import { AlertWeekdays } from './alert-components';
import { createStyles } from './alert-screen-styles';
import { alertColors as colors } from './alert-design';
const styles = createStyles(colors);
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
    <View style={styles.card}>
      {showDays && (
        <>
          <Text style={styles.sectionTitle}>반복 요일 선택</Text>
          <AlertWeekdays days={days} onChange={onDaysChange} disabled={disabled} />
        </>
      )}
      <Text style={styles.sectionTitle}>접근 반경</Text>
      <SegmentedControl
        value={radius as 100 | 200 | 300 | 500}
        onChange={onRadiusChange}
        disabled={disabled}
        options={([100, 200, 300, 500] as const).map((value) => ({ value, label: `${value}m` }))}
      />
      <Text style={styles.sectionTitle}>재알림 간격</Text>
      <SegmentedControl
        value={repeatMinutes}
        onChange={onRepeatMinutesChange}
        disabled={disabled}
        options={[0, 1, 3, 5, 10].map((value) => ({ value, label: value === 0 ? '한 번' : `${value}분` }))}
      />
    </View>
  );
}
