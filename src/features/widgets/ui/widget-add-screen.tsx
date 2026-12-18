import { useCallback, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ChoiceCard } from '@/shared/ui/choice';
import { SetupPage } from '@/shared/ui/setup-pager';
import { SetupHeader } from '@/shared/ui/setup-header';
import { VehicleDot } from '@/shared/ui/vehicle-icon';
import { tone } from '@/shared/ui/design';
import { useWidgetSelection } from '../model/widget-selection';

/** 알림과 같은 지도 선택을 사용하지만 예약 없이 즐겨찾기 조회 대상만 저장한다. */
export function WidgetAddScreen() {
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const { busy, hydrated, activeGroupId, activateGroup } = useWidgetSelection();
  useEffect(() => {
    if (hydrated && groupId && groupId !== activeGroupId) activateGroup(groupId);
  }, [hydrated, groupId, activeGroupId, activateGroup]);
  const disabled =
    busy || !hydrated || !activeGroupId || Boolean(groupId && groupId !== activeGroupId);
  const begin = useCallback(
    (transport: 'bus' | 'subway') => {
      if (disabled) return;
      useWidgetSelection.getState().startMapSelection({
        transport,
        requestId: `widget:${Date.now()}`,
      });
      router.push('/widget-map');
    },
    [disabled],
  );
  return (
    <SafeAreaView style={s.page}>
      <SetupHeader
        title="즐겨찾기 추가"
        steps={{ labels: ['교통수단', '정류소·역', '노선'], current: 0 }}
        onBack={() => router.dismissTo('/widgets')}
      />
      <SetupPage title="무엇을 자주 타나요?">
        {(['bus', 'subway'] as const).map((transport) => (
          <ChoiceCard
            key={transport}
            label={transport === 'bus' ? '버스' : '지하철'}
            description={transport === 'bus' ? '정류소와 버스를 골라요' : '역과 방면을 골라요'}
            disabled={disabled}
            onPress={() => begin(transport)}
            left={<VehicleDot transport={transport} color={tone.accent} />}
          />
        ))}
      </SetupPage>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: tone.page } });
