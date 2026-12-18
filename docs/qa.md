# 자동 QA

시뮬레이터를 실제 터치로 조작하며 기능과 디자인을 함께 검사한다.

```sh
brew install mobile-dev-inc/tap/maestro   # 처음 한 번. Java 17 이상이 필요하다.
npm run qa                                # 전체 한 번 (약 8분)
npm run qa -- 05 edit                     # 이름에 05나 edit이 들어간 시나리오만
npm run qa:loop                           # 연속 3번 모두 통과해야 성공. 실패하면 그 자리에서 멈춘다
QA_DEVICE=<udid> npm run qa               # 특정 시뮬레이터
```

개발 빌드가 설치된 시뮬레이터가 켜져 있어야 한다. QA 서버와 Metro는 실행기가 켜고 끈다.
이미 켜 둔 Metro가 운영 서버를 바라보면 저장 전에 멈추므로, Metro를 끄고 다시 실행한다.

| 파일 | 하는 일 |
| --- | --- |
| `qa/flows/*.yaml` | 시나리오. `_`로 시작하는 파일은 함께 쓰는 단계다 |
| `qa/server.mjs` | 저장은 메모리에만 하고, 조회는 `qa/fixtures`에 녹화한 응답을 재생한다 |
| `qa/audit.mjs` | 글자 크기, 간격, 모서리, 터치 영역 44, 화면 밖·겹침·이름 없는 버튼을 잰다 |
| `qa/run.mjs` | 실행·반복·보고. 화면 위아래가 흰색인지 픽셀로도 본다 |
| `qa/sheet.py` | 화면 여러 장을 붙여 눈으로 비교한다 (Pillow 필요) |

녹화에 없는 조회는 운영 서버에서 한 번 받아 저장하고 `새로 녹화`로 표시한다. API 응답 형식이 바뀌면 `qa/fixtures`를 지우고 다시 녹화한다.
