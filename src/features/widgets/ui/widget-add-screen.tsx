import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { IconBadge, ListRow } from '@/shared/ui/tds';
import { SetupHeader } from '@/shared/ui/setup-header';
import { TransportIcon } from '@/shared/ui/transport-icon';
import { appColors as c } from '@/shared/ui/theme';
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
      <View style={s.intro}>
        <SetupHeader
          current={0}
          labels={['교통수단', '지도 선택', '방면 선택']}
          headerTitle={'즐겨찾기 추가'}
          title="어떤 교통수단을 추가할까요?"
          onBack={() => router.dismissTo('/widgets')}
        />
      </View>
      <View style={s.choices}>
        {(['bus', 'subway'] as const).map((transport) => (
          <ListRow
            key={transport}
            left={
              <IconBadge>
                <TransportIcon transport={transport} size={26} tintColor={c.accent} />
              </IconBadge>
            }
            title={transport === 'bus' ? '버스' : '지하철'}
            description={transport === 'bus' ? '정류소와 버스를 골라요' : '역과 호선·방면을 골라요'}
            disabled={disabled}
            onPress={() => begin(transport)}
            arrow
            style={s.choice}
          />
        ))}
      </View>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.background, paddingHorizontal: 16, paddingTop: 4 },
  intro: { paddingBottom: 20 },
  choices: { gap: 12 },
  choice: { paddingVertical: 22, borderRadius: 24, backgroundColor: c.surface },
});
