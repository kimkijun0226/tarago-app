// 이전 실행이 남긴 알림 이름·내 장소를 지운다. 못 지우면 다른 시나리오가 엉뚱하게 실패하므로 여기서 멈춘다.
const result = json(http.get('http://localhost:4010/__qa/clear-local').body).result;
if (result !== 'ok') throw new Error('기기 저장값을 지우지 못함: ' + result);
