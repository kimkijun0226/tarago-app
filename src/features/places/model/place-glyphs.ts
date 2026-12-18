/** @fileoverview Android는 핀 안에 실제 보기를 넣어 그리므로 아이콘 그림이 필요 없다. iOS는 place-glyphs.ios.ts를 쓴다. */
import type { ImageSourcePropType } from 'react-native';

export const PLACE_GLYPHS: Record<string, ImageSourcePropType> = {};
