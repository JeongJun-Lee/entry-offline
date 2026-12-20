# 프로젝트 구조 및 핵심 흐름 분석

> 작성: 2026-12-19 · 대상: entry-offline_new 및 연관 레포 (entry-js_new, entry-hw, entry-tool)
> 목적: 공동 작업자가 코드 구조와 주요 흐름을 빠르게 파악하도록 정리한 문서입니다.
> 참고: 이 문서는 코드를 읽어 정리한 내용입니다. 실행으로 검증하지 않은 항목은 **[미검증]**으로 표시했습니다.

---

## 1. 레포 구성과 브랜치

| 레포 | 역할 | 브랜치 | 원격 |
|---|---|---|---|
| `entry-offline_new` | Electron 오프라인 앱 (메인·프리로드·렌더러, AI 학습 HTML) | `2.1.x_uz` | `JeongJun-Lee/entry-offline` |
| `entry-js_new` | EntryJS 블록 엔진, AI 학습 코어, 텍스트 코딩 변환기 | `v2.1.13_uz` | `JeongJun-Lee/entryjs` |
| `entry-hw` | 하드웨어 브리지, 보드 모듈, 펌웨어 | `master` | `JeongJun-Lee/entry-hw` |
| `entry-tool` | 공용 React UI 컴포넌트, SCSS | `develop3` | `JeongJun-Lee/entry-tool` |

- 같은 상위 폴더(`entry/`) 아래에 나란히 클론해야 상대 경로가 맞습니다.
- 각 레포에서 `yarn install` 후 사용합니다. `node_modules`와 `dist/` 등 빌드 산출물은 공유하지 않습니다.
- `entry-offline_new`는 `entry-js`, `entry-hw`, `entry-tool`을 **node_modules의 패키지로 참조**합니다. 연관 레포를 고쳤다면 `node_modules`에 반영되었는지 확인해야 합니다.

---

## 2. 디렉토리 구조 (entry-offline_new)

```
src/
├── main/                  Electron 메인 프로세스
│   ├── main.ts            진입점, 로케일 결정, 창 생성
│   ├── ipcMainHelper.ts   IPC 핸들러 (파일, TTS, AI 모델 저장·불러오기)
│   ├── voskSTT.ts         오프라인 STT 서버 (127.0.0.1:4002)
│   └── views/             창 관리 (main, hardware, about 등)
├── preload/               프리로드 (ipcInvoke / ipcSend / ipcListen 노출)
├── renderer/
│   ├── helper/            AiLearningManager.ts, importToggleHelper.ts 등
│   ├── views/             AI 학습 독립 HTML 페이지 (ai_learning_*.html, 9종 + 선택·음성 팝업)
│   └── resources/lang/    앱 UI 언어팩 (ko, en, uz, ru, kaa, vn, jp, code, ebs)
├── main_build/            Webpack 산출물 (main)
├── preload_build/         Webpack 산출물 (preload)
└── renderer_build/        Webpack 산출물 (renderer)
webpack/                   main / preload / renderer 빌드 설정
scripts/prepare-native.js  Electron 18.3.0용 네이티브 모듈 리빌드 (x64, ia32, arm64)
build/                     NSIS 인스톨러 스크립트, macOS plist
```

---

## 3. 흐름 1: 오프라인 AI 학습과 모델 재사용

### 학습 완료 → 메인 창 반영

```
메인 창 → AiLearningManager.openModelSelectionWindow()
  → ipcInvoke('openAiLearningTrainWindow', lang)          [ipcMainHelper.ts]
  → ai_model_selection.html → ai_learning_<type>.html
      학습 완료 시 modelData 전달:
        window.ipcSend('trainComplete', modelData)          (Electron)
        window.opener.postMessage({type:'trainComplete'})   (웹)
  → ipcMainHelper 'trainComplete' → 메인 창에 'trainComplete-result' 전송
  → AiLearningManager.handleTrainComplete()                [AiLearningManager.ts]
      · weightDataBase64 → weightData(ArrayBuffer) 복원
      · Entry.aiLearning.load(modelData)                   [entry-js: AILearning.js]
      · 타입별 post-load 보정 (svm, regression, cluster)
      · 블록 메뉴 unban → reloadPlayground
```

### 학습 타입 9종

`text`, `number`(kNN), `cluster`(K-Means), `regression`, `image`, `speech`, `logisticRegression`, `decisionTree`, `svm`

- 저장 시 `type` 문자열과 `AILearning.load()`의 분기 문자열은 **모두 일치**합니다 (확인함).
- `AiLearningManager.patchSvm()`은 entry-js 코드를 고치지 않고 `Entry.aiLearning`의 `train`/`predict`를 런타임에 덮어씁니다. SVM 기본값 주입과 입력 정규화를 담당하므로, entry-js 쪽 변경과 함께 봐야 합니다.

### .entm 저장과 재사용

- 저장: 각 뷰의 `getExportModelData()` → `saveAiModel` → `.entm`(JSON 텍스트) 파일 + `my_ai_models.json`(userData) 목록 갱신
- 불러오기: 모델 선택 창 → `loadAiModel(path)` → `trainComplete` 전송 (메인 창의 로드 흐름과 동일)
- 삭제: `deleteMyModel`은 목록에서만 제거하고 `.entm` 파일은 남깁니다.

| 타입 | 재사용 판정 | 근거 |
|---|---|---|
| image | 가능성 높음 | `modelArtifacts.weightDataBase64`를 복원하는 경로 있음 |
| speech | 가능성 높음 | image와 같은 경로 |
| svm | 가능성 높음 | 모델이 문자열이고, post-load에서 libsvm 수동 복원 |
| decisionTree | 추정 [미검증] | 가중치가 없는 JSON 구조 |
| number, text, cluster | 추정 [미검증] | 가중치 직렬화 없음 |
| regression | 수정함 [실행 미검증] | export에서 `model.weightDataBase64`로 직렬화, `AiLearningManager`가 load 전에 ArrayBuffer로 복원. 수정 이전에 저장한 `.entm`은 가중치가 `{}`라 복구 불가(재학습 필요) |
| logisticRegression | 수정함 [실행 미검증] | `model.weightData`(base64 문자열)를 `AiLearningManager`가 load 전에 ArrayBuffer로 복원. entry-js 변경 없음. 기존 `.entm`도 그대로 재사용 가능 |

> 회귀·로지스틱 수정은 코드 수준 확인만 했고, 실제 저장→재로드 실행 테스트는 아직 하지 않았습니다. [미검증]
>
> 추가: 저장 대화상자 기본 파일명은 모델 이름을 사용하고, `loadAiModel`은 `type`이 없는 파일을 거부합니다.

---

### 온라인 전용 블록 처리 (entry-js `src/util/networkGuard.js`)

블록이 **서버 경로로 갈 때만** 검사합니다. 실패하면 원인에 따라 다른 토스트를 띄우고 `Entry.engine.toggleStop()`으로 실행을 중지합니다.

- 인터넷 미연결 → `Msgs.internet_required`
- 인터넷은 연결됐지만 서버가 오류로 응답 → `Msgs.server_error` (HTTP 상태 코드를 알면 `(500)`처럼 뒤에 붙임)

| 블록 | 오프라인 동작 (가드 안 탐) | 서버 필요 (가드 탐) | 가드 위치 |
|---|---|---|---|
| STT (`speech_to_text_convert`, `timed_…`) | 인식 언어 필드 `Uzb` → 로컬 Vosk | `Kor`/`Eng`/`Jpn` 등 그 외 | 블록 사전 검사 + `audioUtils.js` 서버 연결 실패 |
| TTS (`read_text`, `read_text_wait_with_block`) | Windows + 한글 아닌 텍스트 + (uz 모드 또는 라틴/키릴 문자) → RHVoice | Mac 전체, 한글 텍스트 → Clova | `playClova` 사전 검사 + 로드 실패 시 인터넷 도달 확인(`checkInternetReachable`) |
| 번역 (`get_translated_string`, `check_language`) | 없음 | 항상 | `common.callApi` |
| 확장: 날씨·축제·행동수칙(재난/생활안전) | 없음 | 항상 | `common.callApi` |

- 판정
  - 사전 판정: `navigator.onLine === false`이거나, Electron에서 외부 네트워크 인터페이스가 없으면 오프라인으로 봅니다.
  - LAN만 연결되고 인터넷이 없는 경우: `callApi`는 `fetch`가 네트워크 오류(TypeError)를 낼 때, Clova는 로드 실패 뒤 `Entry.baseUrl`에 HEAD 요청(3초)이 실패할 때 안내합니다.
  - 서버 오류: `callApi`는 4xx/5xx 응답이나 JSON 파싱 실패를 서버 오류로 봅니다. Clova와 서버 STT는 실패한 뒤 인터넷 도달 확인(`notifyRequestFailure`)으로 인터넷 미연결과 서버 오류를 구분합니다.
- `callApi`는 온라인 전용 블록에서만 쓰입니다. 그래서 가드를 이곳 한 군데에 두었고, 이후에 추가되는 온라인 블록에도 자동으로 적용됩니다.
- `callApi`의 memoize 캐시: 예전에는 네트워크 실패도 캐시에 남아서, 인터넷을 다시 연결해도 같은 요청이 계속 실패했습니다. 이제 실패하면 캐시를 비웁니다.
- 토스트는 2초 안에 한 번만 띄웁니다.
- **반영**: entry-js 변경이라, 빌드 산출물을 `dist/offline_v2.1.13` 브랜치에 올리고 오프라인 앱의 `node_modules/entry-js`를 갱신해야 앱에 반영됩니다.

---

## 4. 흐름 2: 시작 시 로케일 결정

- `main.ts`에서 순서는 `app.getLocale()` → `app.getLocaleCountryCode()` → 기본값 `'en'`입니다.
- `global.sharedObject.language`를 설정한 **뒤에** `new MainWindowManager()`를 호출합니다. 이 순서가 깨지면 미지원 로케일에서 빈 회색 화면이 뜹니다.
- `importToggleHelper.ts`는 지원 목록(`uz, ru, en, ko, jp, vn, kaa`)에 없는 값을 `'en'`으로 fallback합니다.
- 교과형(`practical_course`) 모드에서는 언어를 `ko`로 고정하고 `static_mini.js`를 씁니다.

---

## 5. 흐름 3: 하드웨어 연결과 펌웨어 업로드

### 연결 구조

- 오프라인 앱은 `hardwareWindowManager.ts`에서 `require('entry-hw/app/src/main/mainRouter.build')`로 **node_modules의 빌드본**을 불러옵니다.
- 개발 모드는 `node_modules/entry-hw/app`, 배포 모드는 `app.getAppPath()/..`를 읽습니다. 따라서 `../entry-hw`를 고쳐도 `node_modules`에 반영되지 않으면 앱은 옛 코드를 씁니다.
- `hardwareWindowManager.ts`에는 `import HardwareMainRouter ...` 줄이 **주석 처리**되어 있고 실제 로드는 `require`로 합니다. 혼동을 줄이려면 정리하는 편이 좋습니다.

### entry-hw 주요 모듈

- `mainRouter.ts`: IPC 라우팅 (`startScan`, `selectPort`, `requestFlash`, `requestDownloadModule` 등)
- `core/serial/connector.ts`: 시리얼·BT 연결과 타임아웃
- `core/serial/electPortFunction.ts`: 여러 포트 중 먼저 열리고 초기화되는 포트 선택
- `core/serial/compiler.ts`: arduino-cli 컴파일 (fqbn: `arduino:avr:uno`, `arduino:avr:nano:cpu=atmega328old`)
- `core/serial/flasher.ts`: avrdude(Arduino), esptool(ESP), `.uf2` 복사
- `app/modules/*.js` + `*.json`: 보드 드라이버와 메타데이터 쌍 (보드 100여 종)

---

## 6. 흐름 4: 블록 → 아두이노 (두 가지 방식)

### (A) 블록 모드: 실시간 제어

```
블록 실행 (block_arduino_ext.js 등)
  → Entry.hw.sendQueue.SET[port] = {type, data, time}   (센서 읽기는 sendQueue.GET)
  → Entry.hw.update()                                    [entry-js hw.ts]
  → socket.io → entry-hw
  → arduinoExt.js makeOutputBuffer() → 바이트 프레임
  → 시리얼 → 펌웨어 arduino_ext.ino
```

프레임 형식 (SET, DIGITAL 예):

| 인덱스 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7–8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| 값 | 0xFF | 0x55 | len | idx | action | device | port | value(LE) | 0x0A |

- action: GET=1, SET=2, RESET=3
- device: DIGITAL=1, ANALOG=2, PWM=3, TONE=5 등 (`sensorTypes`)
- 펌웨어는 `readBuffer(3)` = idx, `readBuffer(4)` = action, `readBuffer(7)` = 값으로 읽습니다.
- GET은 1회 구독 요청이며, 펌웨어가 이후 값을 계속 푸시합니다.

### (B) 텍스트 코딩 모드: C 코드 변환 후 업로드

```
텍스트 코딩 (Vim 에디터) → src/textcoding/parser.js
  → Entry.BlockToArParser  (src/textcoding/parser/core/block/blockToAr.js)
      · 블록 정의의 syntax.ar[0].syntax 템플릿을 채워 C 코드 생성
  → entry-hw handleFlashFirmware(source, hwName)            [mainRouter.ts]
      · firmwares/firmwares.ino 저장 → compile → flash
```

> 참고: 루트 CLAUDE.md는 `blockToAr.js`를 경로 없이 파일명만 적고 있어 위 경로를 추가했습니다. `entry-js_new/CLAUDE.md`의 디렉토리 트리는 이미 올바른 경로를 적고 있습니다.

---

## 7. 새 하드웨어 블록 추가 체크리스트 (`arduino_ext_toggle_led` 기준)

1. 블록 정의: `entry-js_new/src/playground/blocks/hardware/block_<보드>.js` (params, def, syntax js/py/ar, class, func)
2. 메뉴 등록: 같은 파일의 `Entry.<보드>.blockMenuBlocks` 배열에 추가
3. 번역: 파일 내 언어별 객체 + `extern/lang/*.js`. **uz 라벨은 extern/lang에서 확인되지 않았고 블록 파일에 인라인으로 있음** (이 키 기준)
4. C 변환: `blockToAr.js`의 `switch`에 `case` 추가. `ar` 템플릿만으로는 변환되지 않음
5. 블록 모드 사용 시: `sendQueue` 키, `arduinoExt.js`의 `makeOutputBuffer` 분기, 펌웨어 `case`를 **모두** 맞춤
6. 펌웨어를 바꿨다면 다시 플래시해야 함

---

## 8. 알려진 문제와 정리할 항목

| 번호 | 내용 | 위치 | 상태 |
|---|---|---|---|
| 1 | 회귀 모델 저장 시 가중치가 `{}`로 유실 | `ai_learning_regression.html` export | 수정함, 실행 미검증 |
| 2 | 로지스틱 회귀 base64 복원 분기 타입 불일치 (`logistic_regression`) | `AiLearningManager.ts` | 수정함, 실행 미검증 |
| 3 | 로지스틱 `weightData`를 base64로 두고 load에서 복원하지 않음 | `AiLearningManager.ts`에서 복원 | 수정함, 실행 미검증 |
| 4 | `deleteMyModel`은 목록만 지우고 `.entm`은 남김 | `ipcMainHelper.ts` | 의도된 동작인지 확인 필요 |
| 5 | 루트 CLAUDE.md의 `blockToAr.js`에 경로 없음 | CLAUDE.md | 경로 추가 완료 |
| 6 | `hardwareWindowManager.ts`의 주석 처리된 import | `src/main/views/` | 정리 권장 |
| 7 | `ArduinoExt_vs_ArduinoNanoExt.md`, `.claudes/`, `docs/`, CLAUDE.md 수정이 미커밋 (`package.json`은 되돌림) | 루트 | 커밋 여부 결정 필요 |
| 8 | `.claudes/settings.json`에 개인 PC 절대 경로 (`/Users/comseong/...`) | `.claudes/` | 공유 시 경로 수정 또는 제외 |
| 9 | 음성인식 실행 중 중지 버튼이 바로 안 먹힘. 모듈 싱글턴(`audioUtils`/`videoUtils`/`mediaPipeUtils`)은 무거운 초기화와 함께 `beforeStop`(video는 `run` 포함) 리스너를 한 번만 등록하는데(중복 방지 의도, 웹은 작품 이동 시 페이지 리로드), 오프라인 앱은 새 작품/작품 열기마다 `Entry.init()`을 재호출해 `events_`가 비워지며 리스너가 사라짐. entrylabs 원본 entry-offline에도 있는 잠재 버그 | entry-js `eventHandler.js`, `init.js`, 3개 utils | 수정함: `Entry.addPersistentEventListener`로 등록하고 `Entry.init()` 직후 `restorePersistentEventListeners()`로 중복 없이 복원. 실행 미검증 |

---

## 9. 작업자 체크리스트 (새 PC 설정)

1. 4개 레포를 같은 상위 폴더에 클론하고 위 표의 브랜치로 체크아웃
2. 각 레포에서 `yarn install`
3. 네이티브 모듈 준비: `node scripts/prepare-native.js <x64|ia32|arm64>`
4. entry-offline_new에서 `yarn start`로 실행 확인
5. 연관 레포를 수정했다면 `node_modules` 반영 여부 확인
6. Windows에서 `dist:win32` 빌드 후 64비트 실행 시 `node scripts/prepare-native.js x64`를 먼저 실행 (`Win32 error 193` 방지)
