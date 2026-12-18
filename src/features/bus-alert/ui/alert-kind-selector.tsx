import { useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useAppStore } from '@/shared/model/app-store';
import { ChoiceCard } from '@/shared/ui/choice';
import { tone } from '@/shared/ui/design';
import { SetupPage } from '@/shared/ui/setup-pager';
import { AlertIcon } from '@/shared/ui/vehicle-icon';
import type { AlertKind } from '../model/alert-form';
import { showAlertError } from '../model/alert-error-dialog';
import { ensureProximityPermission } from '../model/alert-runtime';

type Transport = 'bus' | 'subway';
const KINDS: { transport: Transport; kind: AlertKind; label: string; description: string }[] = [
  { transport: 'bus', kind: 'time', label: '버스 예약 알림', description: '정한 시간에 버스 도착을 알려드려요' },
  { transport: 'bus', kind: 'location', label: '버스 위치 알림', description: '정류소 근처에 가면 알려드려요' },
  { transport: 'subway', kind: 'time', label: '지하철 예약 알림', description: '정한 시간에 열차 도착을 알려드려요' },
  { transport: 'subway', kind: 'location', label: '지하철 위치 알림', description: '역 근처에 가면 알려드려요' },
];

const newRequestId = () => String(Date.now());

/** 교통수단과 알림 방식을 한 번에 고르면 바로 지도 선택으로 이어진다. */
export function AlertKindSelector({ disabled, onChange }: {
  disabled: boolean;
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
  return (
    <SetupPage title="어떤 알림을 받을까요?">
      {KINDS.map(({ transport, kind, label, description }) => (
        <ChoiceCard
          key={label}
          label={label}
          description={description}
          accessibilityLabel={`${label} 설정하기`}
          disabled={disabled || preparing !== null}
          left={<AlertIcon transport={transport} kinds={[kind]} color={tone.accent} />}
          right={preparing === label ? <ActivityIndicator color={tone.accent} /> : undefined}
          onPress={() => void begin(transport, kind, label)}
        />
      ))}
    </SetupPage>
  );
}
