import { Fragment, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import * as Haptics from 'expo-haptics';
import { round, space, tone, type } from './design';
import { motionIn, motionOut } from './motion';

export type PressMenuAction = {
  label: string;
  icon: ComponentProps<typeof SymbolView>['name'];
  destructive?: boolean;
  /** 지금 고른 값. 글자·아이콘 색만 바뀐다. */
  selected?: boolean;
  onPress: () => void;
};

type Rect = { x: number; y: number; width: number; height: number };

/**
 * 길게 누르면 아이폰 메뉴처럼 누른 칸을 띄우고 그 아래(자리가 없으면 위)에 동작 목록을 연다.
 * iOS·Android에서 같게 보이도록 직접 그린다. 그룹 사이에는 굵은 구분선을 둔다.
 */
export function PressMenu({ sections, style, children, disabled, openOnPress = false, ...props }: Omit<PressableProps, 'onLongPress' | 'style' | 'children'> & {
  /** 누르기만 해도 메뉴를 연다(보기 방식 고르기처럼 메뉴가 본 기능일 때). */
  openOnPress?: boolean;
  /** 동작 묶음. 빈 묶음은 건너뛴다. */
  sections: PressMenuAction[][];
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  children: ReactNode;
}) {
  const ref = useRef<View>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const groups = sections.filter((group) => group.length);
  const open = () => {
    if (disabled || !groups.length) return;
    ref.current?.measureInWindow((x, y, width, height) => {
      void (Platform.OS === 'android'
        ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      ).catch((error: unknown) => console.warn('메뉴 진동 실패', error));
      setRect({ x, y, width, height });
    });
  };
  const resolved = (pressed: boolean) => typeof style === 'function' ? style({ pressed }) : style;
  return (
    <>
      <Pressable
        ref={ref}
        {...props}
        disabled={disabled}
        delayLongPress={350}
        onLongPress={open}
        onPress={openOnPress ? open : props.onPress}
        accessibilityActions={[...(props.accessibilityActions ?? []), ...groups.flat().map((action) => ({ name: action.label, label: action.label }))]}
        onAccessibilityAction={(event) => {
          const action = groups.flat().find((value) => value.label === event.nativeEvent.actionName);
          if (action) action.onPress();
          else props.onAccessibilityAction?.(event);
        }}
        style={({ pressed }) => [resolved(pressed && !rect), rect && s.hidden]}
      >
        {children}
      </Pressable>
      {rect && (
        <MenuLayer rect={rect} groups={groups} onClose={() => setRect(null)}>
          <View style={resolved(false)}>{children}</View>
        </MenuLayer>
      )}
    </>
  );
}

/** 길게 누른 칸을 띄우고 메뉴를 여는 층. 끌기와 함께 쓰는 목록은 이것을 직접 연다. */
export function MenuLayer({ rect, groups, onClose, children }: {
  rect: Rect;
  groups: PressMenuAction[][];
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const [menuHeight, setMenuHeight] = useState(0);
  const progress = useSharedValue(0);
  const closing = useRef(false);
  const shown = useRef(false);
  const top = insets.top + space.m;
  const bottom = screen.height - insets.bottom - space.m;
  // 메뉴가 아래에 들어가면 아래, 아니면 위, 둘 다 안 되면 칸을 위로 올려 아래에 둔다.
  const below = rect.y + rect.height + space.s + menuHeight <= bottom;
  const above = !below && rect.y - space.s - menuHeight >= top;
  const previewY = below || above ? rect.y : Math.max(top, bottom - menuHeight - space.s - rect.height);
  const menuY = above ? rect.y - space.s - menuHeight : previewY + rect.height + space.s;
  const menuWidth = Math.min(250, screen.width - space.m * 2);
  const menuX = Math.min(Math.max(space.m, rect.x), screen.width - space.m - menuWidth);

  const close = (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    progress.set(withTiming(0, motionOut));
    setTimeout(() => {
      onClose();
      // 메뉴 창이 닫힌 뒤에 확인 창을 띄워야 겹치지 않는다.
      if (then) setTimeout(then, 50);
    }, motionOut.duration);
  };
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const preview = useAnimatedStyle(() => ({
    transform: [{ translateY: (previewY - rect.y) * progress.get() }, { scale: 1 + 0.03 * progress.get() }],
  }));
  const menu = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.9 + 0.1 * progress.get() }],
  }));

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close()}>
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="메뉴 닫기" onPress={() => close()} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[s.preview, { left: rect.x, top: rect.y, width: rect.width, height: rect.height }, preview]}>
        {children}
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onLayout={(event) => {
          setMenuHeight(event.nativeEvent.layout.height);
          if (!shown.current) {
            shown.current = true;
            progress.set(withTiming(1, motionIn));
          }
        }}
        style={[s.menu, { left: menuX, top: menuY, width: menuWidth, transformOrigin: above ? 'bottom' : 'top' }, menu]}
      >
        {groups.map((group, index) => (
          <Fragment key={index}>
            {index > 0 && <View style={s.gap} />}
            {group.map((action, row) => (
              <Pressable
                key={action.label}
                accessibilityRole="menuitem"
                accessibilityLabel={action.label}
                accessibilityState={{ selected: !!action.selected }}
                onPress={() => close(action.onPress)}
                style={({ pressed }) => [s.row, row > 0 && s.line, pressed && s.pressed]}
              >
                <Text numberOfLines={1} style={[type.body, s.label, action.selected && s.selected, action.destructive && s.danger]}>{action.label}</Text>
                <SymbolView name={action.icon} size={20} tintColor={action.destructive ? tone.danger : action.selected ? tone.accent : tone.muted} />
              </Pressable>
            ))}
          </Fragment>
        ))}
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  hidden: { opacity: 0 },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.24)' },
  preview: { position: 'absolute' },
  menu: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: round.control,
    backgroundColor: tone.surface,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tone.pressed },
  gap: { height: space.s, backgroundColor: tone.canvas },
  pressed: { backgroundColor: tone.well },
  label: { flex: 1 },
  danger: { color: tone.danger },
  selected: { color: tone.accentText },
});
