/** @fileoverview 앱 공통 색상·간격·글자·모서리 토큰. 컴포넌트나 서버 상태는 관리하지 않는다. */
/** 확정된 교통 말풍선 심볼의 맑은 파랑과 흰 표면을 공유한다. */
export const appColors = {
  background: '#F2F4F6',
  surface: '#FFFFFF',
  secondarySurface: '#F2F4F6',
  strongSurface: '#E5E8EB',
  text: '#191F28',
  bodyText: '#333D4B',
  secondaryText: '#6B7684',
  tertiaryText: '#8B95A1',
  separator: '#F2F4F6',
  borderStrong: '#E5E8EB',
  brand: '#3182F6',
  accent: '#3182F6',
  accentActive: '#1B64DA',
  accentSurface: '#E8F3FF',
  accentBorder: '#C9E2FF',
  onAccent: '#FFFFFF',
  highlight: '#3182F6',
  highlightSurface: '#E8F3FF',
  danger: '#F04452',
  warning: '#805F24',
  warningSurface: '#FFF7DB',
  success: '#3182F6',
  luxe: '#465873',
  plus: '#586B86',
  legalLink: '#465873',
};

/** 작은 여백부터 큰 여백까지 재사용하는 논리 픽셀 간격 토큰이다. */
export const appSpacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };

/** 버튼·카드·시트 모서리 크기를 통일하는 토큰이다. */
export const appRadius = { sm: 10, md: 16, lg: 22, sheet: 28 };

/** 지도 위에 떠 있는 표면에만 적용하는 얕은 그림자. */
export const appShadows = { floating: '0px 4px 16px rgba(25, 31, 40, 0.08)' };
const radius = appRadius;

/** 제목·본문·설명의 글자 크기와 두께를 통일하는 텍스트 토큰이다. */
export const appType = {
  largeTitle: { fontSize: 26, fontWeight: '700' as const, letterSpacing: -0.4 },
  title: { fontSize: 20, fontWeight: '700' as const },
  headline: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 17, lineHeight: 25.5 },
  footnote: { fontSize: 13, lineHeight: 19.5 },
};

/**
 * 지도·알림에서 공통으로 사용하는 밝은 테마를 반환한다.
 * 고정 토큰은 모듈 범위에 있어 렌더마다 다시 생성되지 않는다.
 * 이 함수는 React 훅을 호출하지 않으며 useMemo로 추가 캐시할 계산도 없다.
 * @returns 색상, 간격, 모서리, 글자 스타일과 고정된 라이트 모드 여부.
 */
export function useAppTheme() {
  /** 현재 공통 테마가 항상 라이트임을 알리는 고정 반환값이다. */
  const isDark = false;
  return { colors: appColors, spacing: appSpacing, radius, type: appType, isDark };
}
