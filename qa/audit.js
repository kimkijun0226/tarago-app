// 지금 화면의 디자인 검사를 서버에 맡긴다. 결과는 run.mjs가 모아 보고한다.
http.get(`http://localhost:4010/__qa/audit?scope=${SCOPE}&name=${encodeURIComponent(NAME)}`);
