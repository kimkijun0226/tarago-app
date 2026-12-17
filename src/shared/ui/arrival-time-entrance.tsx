import { createContext, useContext, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SkeletonBlock } from './loading-skeleton';
import { appColors } from './theme';
import { fadeOut } from './motion';

const ArrivalTimeRefreshing = createContext(false);

export function ArrivalTimeRefresh({ refreshing, children }: { refreshing: boolean; children: ReactNode }) {
  return <ArrivalTimeRefreshing.Provider value={refreshing}>{children}</ArrivalTimeRefreshing.Provider>;
}

export function useArrivalTimeRefreshing() { return useContext(ArrivalTimeRefreshing); }

/** 표시할 시간이 아직 없을 때만 자리표시를 보여 준다. 이미 받은 시간은 가리지 않는다. */
export function ArrivalTimeSlot({ children, pending = false, indicator = false, alignRight = false }: { children: ReactNode; pending?: boolean; indicator?: boolean; alignRight?: boolean }) {
  return (
    <View style={styles.slot}>
      <View style={pending ? styles.hidden : undefined}
        accessibilityElementsHidden={pending}
        importantForAccessibility={pending ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {pending && (
        <Animated.View pointerEvents="none" exiting={fadeOut} style={styles.overlay}>
          {indicator ? <ArrivalTimeIndicator alignRight={alignRight} /> : <SkeletonBlock width="100%" height={10} />}
        </Animated.View>
      )}
    </View>
  );
}

export function ArrivalTimeIndicator({ alignRight = false }: { alignRight?: boolean } = {}) {
  return (
    <ActivityIndicator size="small" color={appColors.secondaryText}
      accessibilityLabel="도착시간 조회 중" style={[styles.indicator, alignRight && styles.right]} />
  );
}

const styles = StyleSheet.create({
  slot: { position: 'relative', minHeight: 16 },
  right: { alignSelf: 'flex-end' },
  indicator: { alignSelf: 'center', transform: [{ scale: 0.65 }] },
  hidden: { opacity: 0 },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
});
