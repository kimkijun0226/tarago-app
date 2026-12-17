import { View } from 'react-native';
import { space } from '@/shared/ui/design';
import type { AlertKind } from '../model/alert-form';
import { EmptyAlertCard } from './alert-components';

/** 알림 종류를 고르면 바로 지도 선택으로 이어진다. */
export function AlertKindSelector({
  transport,
  disabled,
  onChange,
}: {
  transport: 'bus' | 'subway';
  disabled: boolean;
  onChange: (value: AlertKind) => void;
}) {
  return (
    <View style={{ gap: space.m }}>
      {(['time', 'location'] as const).map((kind) => (
        <EmptyAlertCard
          key={kind}
          transport={transport}
          kind={kind}
          disabled={disabled}
          onStart={() => onChange(kind)}
        />
      ))}
    </View>
  );
}
