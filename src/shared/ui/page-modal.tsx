import { useEffect, useState, type ReactNode } from 'react';
import { Modal, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EdgeBack } from './edge-back';
import { motionIn, motionOut } from './motion';
import { tone } from './design';

/**
 * 오른쪽에서 밀려 들어오는 한 장짜리 화면. 목록의 항목이 가진 동작(켜기·삭제 등)을 그대로 쓰도록
 * 라우트 대신 같은 컴포넌트 안에서 연다. 왼쪽 가장자리를 밀거나 뒤로가기로 닫는다.
 */
export function PageModal({ visible, onRequestClose, children }: { visible: boolean; onRequestClose: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  // 모달은 새 창이라 안전 영역을 다시 재지 못한다. 바깥 화면의 값을 여백으로 넘긴다.
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(false);
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  useEffect(() => {
    if (visible) progress.set(withTiming(1, motionIn));
    else progress.set(withTiming(0, motionOut, (finished) => {
      if (finished) scheduleOnRN(setMounted, false);
    }));
  }, [progress, visible]);
  const page = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.get()) * width }] }));
  if (!visible && !mounted) return null;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onRequestClose}>
      <EdgeBack enabled={visible} onBack={onRequestClose}>
        <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={[s.page, { paddingTop: insets.top, paddingBottom: insets.bottom }, page]}>{children}</Animated.View>
      </EdgeBack>
    </Modal>
  );
}

const s = StyleSheet.create({
  page: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: tone.canvas },
});
