/** @fileoverview TDS 공개 문서의 색상·글자 크기를 옮긴 토큰. 공식 패키지는 React 19를 지원하지 않아 설치하지 않는다. */
export const palette = {
  white: '#FFFFFF',
  // 푸른 기가 도는 TDS 회색. 무채색 회색은 화면을 탁하게 만든다.
  grey50: '#F9FAFB', grey100: '#F2F4F6', grey200: '#E5E8EB', grey300: '#D1D6DB', grey400: '#B0B8C1',
  grey500: '#8B95A1', grey600: '#6B7684', grey700: '#4E5968', grey800: '#333D4B', grey900: '#191F28',
  blue50: '#E8F3FF', blue100: '#C9E2FF', blue500: '#3182F6', blue600: '#2272EB', blue700: '#1B64DA',
} as const;

const t = (fontSize: number, lineHeight: number) => ({ fontSize, lineHeight, includeFontPadding: false });

/** TDS Typography 1~7. 굵기는 사용하는 컴포넌트에서 정한다. */
export const typography = {
  t1: t(30, 40), t2: t(26, 35), t3: t(22, 31), t4: t(20, 29), t5: t(17, 25.5), t6: t(15, 22.5), t7: t(13, 19.5),
} as const;
