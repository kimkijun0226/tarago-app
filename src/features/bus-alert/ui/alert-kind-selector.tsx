import { useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useAppStore } from '@/shared/model/app-store';
import { ChoiceCard } from '@/shared/ui/choice';
import { tone } from '@/shared/ui/design';
import { SetupPage } from '@/shared/ui/setup-pager';
import { AlertIcon, VehicleDot } from '@/shared/ui/vehicle-icon';
import type { AlertKind } from '../model/alert-form';
import { showAlertError } from '../model/alert-error-dialog';
import { ensureProximityPermission } from '../model/alert-runtime';

type Transport = 'bus' | 'subway';
const TRANSPORTS: { transport: Transport; label: string; description: string }[] = [
  { transport: 'bus', label: '버스 알림', description: '정류소에 오는 버스를 알려드려요' },
  { transport: 'subway', label: '지하철 알림', description: '역에 오는 열차를 알려드려요' },
];
const KINDS: { kind: AlertKind; label: string; description: (transport: Transport) => string }[] = [
  { kind: 'location', label: '위치 알림', description: (transport) => `${transport === 'bus' ? '정류소' : '역'} 근처에 가면 알려드려요` },
  { kind: 'time', label: '시간 알림', description: (transport) => `정한 시간에 ${transport === 'bus' ? '버스' : '열차'} 도착을 알려드려요` },
];

const newRequestId = () => String(Date.now());

/**
 * 알림 추가 첫 두 단계. 버스·지하철을 먼저 고르고(transport가 없을 때),
 * 다음에 위치·시간 알림을 고르면 바로 지도 선택으로 이어진다.
 */
export function AlertKindSelector({ disabled, transport, onTransport, onChange }: {
  disabled: boolean;
  transport: Transport | null;
  onTransport: (transport: Transport) => void;
  onChange: (transport: Transport, kind: AlertKind) => void;
}) {
  const startSelection = useAppStore((state) => state.startAlertSelection);
  const [preparing, setPreparing] = useState<string | null>(null);
  const operation = useRef(false);
  const begin = async (transport: Transport, kind: AlertKind, label: string) => {
    if (operation.current) return;
    operation.current = true;
    setPreparing(label);
    try {
      if (kind === 'location') await ensureProximityPermission();
      onChange(transport, kind);
      startSelection({ transport, kind, requestId: newRequestId() });
      router.navigate('/');
    } catch (error) {
      showAlertError('위치 알림 설정', error);
    } finally {
      operation.current = false;
      setPreparing(null);
    }
  };
  if (!transport) {
    return (
      <SetupPage title="어떤 알림을 만들까요?">
        {TRANSPORTS.map((item) => (
          <ChoiceCard
            key={item.transport}
            label={item.label}
            description={item.description}
            disabled={disabled}
            left={<VehicleDot transport={item.transport} color={tone.accent} />}
            onPress={() => onTransport(item.transport)}
          />
        ))}
      </SetupPage>
    );
  }
  return (
    <SetupPage title="언제 알려드릴까요?">
      {KINDS.map(({ kind, label, description }) => (
        <ChoiceCard
          key={kind}
          label={label}
          description={description(transport)}
          accessibilityLabel={`${transport === 'bus' ? '버스' : '지하철'} ${label} 설정하기`}
          disabled={disabled || preparing !== null}
          left={<AlertIcon transport={transport} kinds={[kind]} color={tone.accent} />}
          right={preparing === label ? <ActivityIndicator color={tone.accent} /> : undefined}
          onPress={() => void begin(transport, kind, label)}
        />
      ))}
    </SetupPage>
  );
}
