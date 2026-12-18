/** 색을 모르는 노선은 회색으로 그린다. */
export function lineColor(color?: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : '#6E6E76';
}

/** 노란색처럼 밝은 노선 색 위에서는 그림을 검게 그린다. */
export function onLine(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? '#111113' : '#FFFFFF';
}
