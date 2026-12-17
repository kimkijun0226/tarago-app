import { SymbolView } from 'expo-symbols';
import { ActivityIndicator } from 'react-native';
import { round, space, tone } from '@/shared/ui/design';
import { IconBadge, ListRow } from '@/shared/ui/tds';

/** 알림 종류를 아이콘·이름·설명으로 안내한다. 누름은 바깥 카드가 처리한다. */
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
      large
      left={
        <IconBadge>
          <SymbolView
            name={scheduled ? { ios: 'clock.fill', android: 'schedule' } : { ios: 'location.fill', android: 'near_me' }}
            size={24}
            tintColor={tone.accent}
          />
        </IconBadge>
      }
      title={scheduled ? '예약 알림' : '위치 알림'}
      description={scheduled ? '정한 요일과 시간에 알려드려요' : `${transport === 'bus' ? '정류소' : '역'} 근처에 가면 알려드려요`}
      right={preparing ? <ActivityIndicator color={tone.accent} size="small" /> : undefined}
      arrow={!preparing}
      style={{ padding: space.l, borderRadius: round.card }}
    />
  );
}
