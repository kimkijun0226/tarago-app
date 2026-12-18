// 마지막 저장 요청이 EXPECT의 값을 모두 담았는지 확인한다.
const last = json(http.get('http://localhost:4010/__qa/saves').body).last;
const expected = json(EXPECT);
for (const key of Object.keys(expected)) {
  const actual = JSON.stringify(last ? last[key] : undefined);
  if (actual !== JSON.stringify(expected[key])) throw new Error(`${key}: ${actual} != ${JSON.stringify(expected[key])}`);
}
