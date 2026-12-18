/** @fileoverview iOS·Android의 지도/즐겨찾기/알림 탭 조립. 공통 팔레트의 네이티브 탭을 사용하며 숨김 상태는 앱 스토어에서 읽는다. */
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { router, useGlobalSearchParams, usePathname, useRootNavigationState } from 'expo-router';
import { useEffect, useRef } from 'react';

import { tone } from '@/shared/ui/design';
import { appColors } from '@/shared/ui/theme';
import { useAppStore } from '@/shared/model/app-store';

const PLAIN_SCREEN = { backgroundColor: tone.page } as const;
/** 흰 카드를 올리는 목록 탭의 바탕. */
const LIST_SCREEN = { backgroundColor: tone.canvas } as const;

/**
 * iOS·Android에서 지도와 알림 화면을 네이티브 탭으로 연결한다.
 * 네이티브 동작을 유지하고 선택 색상과 표면을 공통 팔레트에 맞춘다.
 */
export default function TabsLayout() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const navigation = useRootNavigationState();
  const started = useRef(false);

  // 일반 실행의 첫 화면만 즐겨찾기로 바꾸고 지도 탭 선택이나 알림 딥링크는 유지한다.
  useEffect(() => {
    if (started.current || !navigation?.key) return;
    started.current = true;
    if (pathname === '/' && Object.keys(params).length === 0) router.replace('/widgets');
  }, [navigation?.key, pathname, params]);

  /** 검색이나 상세 시트가 열려 앱 탭을 숨겨야 하는지 나타내는 공용 UI 값이다. */
  const isMapTabHidden = useAppStore((state) => state.isMapTabHidden);

  const isAlertEditorOpen = useAppStore((state) => state.isAlertEditorOpen);

  return (
    <NativeTabs
      hidden={(pathname === '/' && isMapTabHidden) || (pathname === '/alerts' && isAlertEditorOpen)}
      tintColor={appColors.accent}
      backgroundColor={appColors.surface}
      disableTransparentOnScrollEdge
      iconColor={{ default: appColors.secondaryText, selected: appColors.accent }}
      labelStyle={{
        default: { color: appColors.secondaryText, fontSize: 11, fontWeight: '600' },
        selected: { color: appColors.accent, fontSize: 11, fontWeight: '600' },
      }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>지도</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="widgets" disableAutomaticContentInsets contentStyle={LIST_SCREEN}>
        <NativeTabs.Trigger.Label>즐겨찾기</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'star', selected: 'star.fill' }} md="star" />
      </NativeTabs.Trigger>
      {/* 설정 화면은 흰 바탕이라, 탭바가 숨은 자리까지 흰색으로 맞춘다. */}
      <NativeTabs.Trigger name="alerts" disableAutomaticContentInsets contentStyle={isAlertEditorOpen ? PLAIN_SCREEN : LIST_SCREEN}>
        <NativeTabs.Trigger.Label>알림</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bell', selected: 'bell.fill' }}
          md="notifications"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="feedback" disableAutomaticContentInsets contentStyle={PLAIN_SCREEN}>
        <NativeTabs.Trigger.Label>의견 보내기</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bubble.left', selected: 'bubble.left.fill' }}
          md="chat_bubble"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
