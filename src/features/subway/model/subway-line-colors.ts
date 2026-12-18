/** 주요 노선의 공식 표시색. 목록에 없는 노선은 서버 색상을 사용한다. */
export const LINE_COLORS: Record<string, string> = {
  '1호선': '#2D3D98',
  '2호선': '#00A84D',
  '3호선': '#EF7C1C',
  '4호선': '#00A5DE',
  '5호선': '#996CAC',
  '6호선': '#CD7C2F',
  '7호선': '#697512',
  '8호선': '#E6186C',
  '9호선': '#BDB092',
  인천1호선: '#7CA8D5',
  인천2호선: '#ED8B00',
  신분당선: '#D4003B',
  경의중앙선: '#77C4A3',
  수인분당선: '#F5A200',
  공항철도: '#0090D2',
};

/** 주요 노선 목록과 서버 응답에 색이 없는 수도권 노선의 공식 표시색. 지도 밖 화면에서만 쓴다. */
const MORE_LINE_COLORS: Record<string, string> = {
  경춘선: '#0C8E72',
  경강선: '#0054A6',
  서해선: '#81A914',
  신림선: '#6789CA',
  용인경전철: '#56AD2D',
  의정부경전철: '#FDA600',
  우이신설선: '#B0CE18',
  김포도시철도: '#A17800',
  'GTX-A': '#9A6292',
};

export const subwayLineColor = (lineName: string, serverColor?: string): string | undefined =>
  LINE_COLORS[lineName] ?? serverColor ?? MORE_LINE_COLORS[lineName];
