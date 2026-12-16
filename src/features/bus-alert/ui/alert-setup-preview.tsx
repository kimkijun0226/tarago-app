import { SymbolView } from 'expo-symbols';
import { ActivityIndicator } from 'react-native';
import { IconBadge, ListRow, palette } from '@/shared/ui/tds';

/** 알림 종류를 아이콘·이름·설명 한 줄로 안내한다. 누름은 바깥 카드가 처리한다. */
export function AlertSetupPreview({
  transport,
  kind,
  preparing = false,
}: {
  transport: 'bus' | 'subway';
  kind: 'time' | 'location';
  preparing?: boolean;
}) {
  const scheduled = kind === 'time';
  return (
    <ListRow
      left={
        <IconBadge>
          <SymbolView
            name={scheduled ? { ios: 'clock.fill', android: 'schedule' } : { ios: 'location.fill', android: 'near_me' }}
            size={24}
            tintColor={palette.blue500}
          />
        </IconBadge>
      }
      title={scheduled ? '예약 알림' : '위치 알림'}
      description={scheduled ? '정한 요일과 시간에 알려드려요' : `${transport === 'bus' ? '정류소' : '역'} 근처에 가면 알려드려요`}
      right={preparing ? <ActivityIndicator color={palette.blue500} size="small" /> : undefined}
      arrow={!preparing}
      style={{ paddingVertical: 22 }}
    />
  );
}
