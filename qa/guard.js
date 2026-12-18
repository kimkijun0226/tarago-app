// 앱이 QA 서버에 연결돼 있을 때만 시나리오를 계속한다.
const target = json(http.get('http://localhost:4010/__qa/target').body).target;
if (target.indexOf('http://localhost:4010') !== 0) throw new Error('QA 서버가 아닌 곳에 연결됨: ' + target);
