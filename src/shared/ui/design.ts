/**
 * @fileoverview 지도 밖 화면(알림·즐겨찾기·의견)의 디자인 기준. 값의 근거는 docs/design-system.md에 있다.
 * 지도와 지도 시트는 theme.ts·map-design-tokens.ts의 기존 값을 그대로 사용한다.
 */
import { StyleSheet } from 'react-native';
import { palette as p } from './tds/tokens';

/** 여백은 세 값만 쓴다. 8 연관 요소, 16 카드 안쪽·화면 좌우, 24 큰 구획. */
export const space = { s: 8, m: 16, l: 24 } as const;

/** 안쪽으로 들어갈수록 덜 둥글다. 카드·시트 24 → 버튼·입력칸·목록 행 16 → 그 안의 선택 표시 8. */
export const round = { card: 24, control: 16, inner: 8 } as const;

const font = { includeFontPadding: false } as const;

/** 설명 16을 기준으로 16 → 20 → 28을 쓴다. 시간은 26으로 키우고, 시간에 붙는 정류장 수만 13으로 줄인다. */
export const type = StyleSheet.create({
  display: { ...font, fontSize: 28, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6, color: p.grey900 },
  title: { ...font, fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3, color: p.grey900 },
  strong: { ...font, fontSize: 16, lineHeight: 24, fontWeight: '600', color: p.grey800 },
  body: { ...font, fontSize: 16, lineHeight: 24, fontWeight: '400', color: p.grey700 },
  time: { ...font, fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.6, color: p.grey900, fontVariant: ['tabular-nums'] },
  unit: { ...font, fontSize: 16, fontWeight: '600', letterSpacing: 0, color: p.grey900 },
  small: { ...font, fontSize: 13, lineHeight: 20, fontWeight: '500', color: p.grey600, fontVariant: ['tabular-nums'] },
  number: { ...font, fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3, color: p.grey900, fontVariant: ['tabular-nums'] },
});

/** 흰 바탕에 아주 옅은 회색 면 하나만 얹는다. 강조색은 지도와 같은 파랑 하나이고, 노선 색은 아이콘과 원에만 쓴다. */
export const tone = {
  page: p.white,
  card: p.grey50,
  well: p.grey100,
  pressed: p.grey200,
  accent: p.blue500,
  accentPressed: p.blue600,
  accentText: p.blue700,
  accentWell: p.blue50,
  muted: p.grey400,
  danger: '#E42939',
  dangerWell: '#FFECEE',
  onAccent: p.white,
} as const;
