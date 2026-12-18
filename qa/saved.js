// 마지막 저장 요청이 EXPECT의 값을 모두 담았는지 확인한다. null은 그 항목을 보내지 않았어야 한다는 뜻이다.
const last = json(http.get('http://localhost:4010/__qa/saves').body).last;
const expected = json(EXPECT);
for (const key of Object.keys(expected)) {
  const value = last ? last[key] : undefined;
  const ok = expected[key] === null ? value === undefined : JSON.stringify(value) === JSON.stringify(expected[key]);
  if (!ok) throw new Error(`${key}: ${JSON.stringify(value)} != ${JSON.stringify(expected[key])}`);
}
