# CLAUDE.md — Antigravity → Claude Code 통합 인수인계 문서

- **최종 통합일**: 2026-12-09 (macOS `CLAUDE.md` + Windows `ANTIGRAVITY_MIGRATION.md` 통합)
- **대상 레포지토리**:
  - **macOS**: `/Users/comseong/dev/entry/entry-offline_new`
  - **Windows**: `C:\dev\entry-offline`
- **활성 브랜치 / 최근 커밋**: `2.1.x_uz` (`origin/2.1.x_uz`), 최근 커밋 `598af274d` (`docs: add Antigravity to Claude Code migration guide`, 직전 코드 커밋 `3819cf04a` 2026-11-26)
- **Antigravity 이력 통계**:
  - **macOS 워크스페이스**: 총 대화 수 61건 / 총 스텝 수 69,702 (최근 대화 `f2f7f372`, 2026-11-25)
  - **Windows 워크스페이스**: 주요 작업 이력 `2026-02-25` ~ `2026-12-08` (`584cb74d`, `aa793ebc`~`03ca4f60`, `4b7688d8`, `1e65eeb2` 등)

---

## 1. 프로젝트 개요

### 목적
[entrylabs/entry-offline](https://github.com/entrylabs/entry-offline)을 포크하여 **우즈베키스탄어(`uz`)를 비롯한 다국어(`ru`, `kaa`, `vn`, `jp`, `en`, `ko`) 코딩 교육**을 지원하도록 확장한 Entry 오프라인 데스크톱 애플리케이션(`version: 2.1.20`)입니다.
주요 커스텀 기능은 다음과 같습니다:
- 다국어 UI·블록·도움말·전통 오브젝트 및 기초 교재 내장
- **오프라인 AI 모델 학습** (이미지, 음성, 텍스트, SVM, 로지스틱 회귀, 선형 회귀, 숫자 kNN, 결정 트리, K-Means 군집)
- **오프라인 TTS(`RHVoice` 우즈베크어 Sevinch/Islom/Dilnavoz, Windows) 및 STT(`vosk`, `vosk-model-uz`, 로컬 포트 `4002`)** 지원
- **아두이노 C++ 코드 변환 및 하드웨어 펌웨어 업로드** 연계 (Arduino Uno/Nano 확장, BT 모듈, Raspberry Pi Pico 등)

### 기술 스택
- **데스크톱 셸 / 런타임**: Electron `18.3.0`, Node.js 네이티브 모듈 (`ref-napi`, `ffi-napi`, `node-hid`, `@serialport/bindings`, `vosk`)
- **언어 / UI**: TypeScript `4.3.2`, React `16.7.0`, Redux / `redux-persist`, Styled-components, SASS/SCSS
- **번들러 / 패키징**: Webpack `4.41.3` (`webpack/webpack.main|preload|renderer.config.js`), `electron-builder` `22.8.0`, NSIS (`build/entryx86.nsi`, `build/entryx64.nsi`)
- **오프라인 ML 라이브러리** (`src/renderer/resources/lib/`): TensorFlow.js (`tf.min.js`, `mobilenet.min.js`, `speech-commands.min.js`, `knn-classifier.min.js`, `tensorflow/`), Naive Bayes, `libsvm.js` (WASM), `ml-cart.min.js`, k-Means, Linear Regression
- **오프라인 STT / TTS**:
  - STT: `vosk` (`ffi-napi`, `ref-napi`, 로컬 포트 `4002`, `src/main/voskSTT.ts`)
  - TTS: `say` 모듈 + `RHVoice` (Windows NSIS 번들, `src/main/ipcMainHelper.ts`의 `run-tts` IPC) / macOS는 Naver Clova 서버 TTS 사용
- **테스트**: Mocha + Chai + `ts-node`

### 환경별 경로 및 연관 레포 (멀티 레포 워크스페이스)
macOS에서는 상위 폴더의 `../entry-offline_new.code-workspace` 아래 4개 레포가 함께 묶여 개발되었고, Windows에서도 `C:\dev\` 아래 연관 레포와 함께 개발되었습니다:

| 역할 | `package.json` 패키지명 | macOS 경로 | Windows 경로 | 주요 담당 범위 |
| :--- | :--- | :--- | :--- | :--- |
| **본 레포 (앱)** | — | `/Users/comseong/dev/entry/entry-offline_new` | `C:\dev\entry-offline` | Electron 메인/프리로드/렌더러, 오프라인 AI 학습 HTML 뷰(`src/renderer/views/`), `AiLearningManager.ts`, 다국어 JSON(`src/renderer/resources/lang/`), 오프라인 TTS/STT 에셋, 패키징 설정 |
| **블록/엔진** | `entry-js` | `/Users/comseong/dev/entry/entry-js_new` (`../entry-js_new`) | `C:\dev\entryjs_new` | 블록 정의, AI 학습 코어 클래스(`src/class/learning/*`), 아두이노 C 코드 변환기(`src/textcoding/parser/core/block/blockToAr.js`) |
| **하드웨어** | `entry-hw` | `/Users/comseong/dev/entry/entry-hw` (`../entry-hw`) | `C:\dev\entry-hw` | 하드웨어 브리지, 보드 모듈(`app/modules/arduinoExt.js`, `arduinoNanoExt.js`, `pico.js` 등), 펌웨어 컴파일러/플래셔 |
| **공용 UI** | `entry-tool` | `/Users/comseong/dev/entry/entry-tool` (`../entry-tool`) | (필요 시 동일 Git 리모트 참조) | 차트·툴팁 등 공용 UI 컴포넌트 및 스타일 |

> **참고**: `entry-offline_new/package.json`은 `entry-js`, `entry-hw`, `entry-tool`을 Git 리모트 브랜치/태그로 참조합니다. 로컬에서 연관 레포를 수정한 경우 `node_modules/` 내 해당 패키지 빌드/에셋과 동기화되었는지 반드시 확인하세요.

---

## 2. 디렉토리 구조 및 핵심 파일

```text
entry-offline_new/ (Windows: C:\dev\entry-offline)
├── .instructions.md              # 저장소 루트 프로젝트 지침
├── ANTIGRAVITY_MIGRATION.md      # Windows 측 Antigravity 인수인계 원문 (598af274d)
├── CLAUDE.md                     # macOS + Windows 통합 인수인계 문서 (본 파일)
├── LICENSE.txt                   # 오픈소스 라이선스 (RHVoice LGPL v2.1 고지 포함)
├── package.json                  # 스크립트, Electron 18.3.0 및 의존성 정의
├── electron-builder.json         # macOS(pkg) / Windows(dir+NSIS) 패키징 및 asarUnpack 설정
├── tsconfig.json                 # TypeScript 설정
├── webpack/                      # main / preload / renderer 웹팩 설정
├── scripts/
│   └── prepare-native.js         # x64/ia32/arm64 네이티브 모듈 리빌드 및 Windows vosk DLL 주입
├── build/                        # NSIS 인스톨러 스크립트(entryx64.nsi, entryx86.nsi), macOS plist/entitlements
└── src/
    ├── main/
    │   ├── main.ts               # Electron 메인 프로세스 엔트리, 로케일/윈도우 초기화
    │   ├── ipcMainHelper.ts      # IPC 핸들러 (`run-tts` 등)
    │   ├── voskSTT.ts            # 오프라인 우즈베크어 STT 연동 (로컬 포트 4002)
    │   ├── blockConverter.ts     # 블록 변환 보조
    │   ├── bins/ia32/            # Windows 32-bit용 네이티브 DLL
    │   ├── dataTable/            # 데이터 테이블 관리
    │   ├── utils/                # hardwareModuleManager.ts, serverProcessManager.ts 등
    │   └── views/                # main.html, about.html, capture.html 등
    ├── preload/
    │   ├── preload.ts
    │   └── nativeMenu.ts
    ├── renderer/
    │   ├── initEntry.ts          # Entry 워크스페이스 초기화
    │   ├── components/           # workspace.tsx, header.tsx, modeSelectModal.tsx 등
    │   ├── helper/
    │   │   ├── AiLearningManager.ts   # 오프라인 AI 학습 창/모델 로드/post-load 복구 총괄
    │   │   ├── importToggleHelper.ts  # 지원 언어 검증, fallback 및 EntryStatic 전환
    │   │   ├── rendererUtils.ts
    │   │   ├── ipcRendererHelper.ts
    │   │   └── databaseManager.ts / storageManager.ts
    │   ├── views/                # 오프라인 AI 학습 UI (독립 HTML 페이지)
    │   │   ├── ai_model_selection.html
    │   │   ├── ai_learning_image.html / _speech.html / _text.html
    │   │   ├── ai_learning_svm.html / _logistic.html / _regression.html
    │   │   ├── ai_learning_number_knn.html / _tree.html / _cluster.html
    │   │   └── ai_learning_popup_speech.html
    │   └── resources/
    │       ├── lang/             # ko, en, uz, ru, kaa, vn, jp, code, ebs.json 및 Excel 변환 스크립트
    │       ├── lib/              # libsvm.js, ml-cart.min.js, tensorflow/*
    │       ├── RHVoice/          # 오프라인 TTS 엔진 (Windows)
    │       └── vosk-model-uz/    # 오프라인 우즈베크어 STT 모델
    ├── main_build/               # Webpack 빌드 산출물 (main.bundle.js)
    ├── preload_build/            # Webpack 빌드 산출물 (preload.bundle.js)
    └── renderer_build/           # Webpack 빌드 산출물 (render.bundle.js, init.bundle.js, bundle.css)
```

---

## 3. Antigravity 통합 작업 이력 (macOS + Windows)

### 3.1 오프라인 AI 학습 모델 9종 구축 및 안정화 (`2026-02` ~ `2026-04`)
- **초기 AI 학습 UI·매니저 연동 및 CDN 제거** (`2026-02-25`, Windows 대화 `584cb74d`):
  - `src/renderer/views/`에 초기 오프라인 AI 학습 UI 및 `ai_model_selection.html` 라우팅 연결.
  - `src/renderer/helper/AiLearningManager.ts` 연동 (`file://` 상대 경로, `?lang=` i18n, `window.opener.postMessage` 기반 `trainComplete` 수신).
  - 외부 CDN 의존을 제거하고 TensorFlow.js/MobileNet/kNN 라이브러리를 `src/renderer/resources/lib/tensorflow/`로 로컬 번들링.
- **아키텍처 확장 및 카메라/마이크 연동** (`bf09bed7f` ~ `e9d2381fd`):
  - `src/renderer/views/ai_*.html` 기반 오프라인 학습 화면 및 IPC 완료 처리(`7eee7cb17`) 구축.
  - 결정 트리(`ml-cart.min.js`), 이미지 분류(TF.js + MobileNet 특징 추출), macOS 카메라/마이크 장치 선택 및 권한 대응.
- **분류·회귀·군집 모델 순차 구현** (`2800ab325` ~ `f1d51a108`):
  - **로지스틱 회귀 / SVM**: TF.js `tf.sequential()` 기반 로지스틱 회귀 및 `libsvm.js`(WASM) 기반 실제 학습 전환(`fd073371c`).
  - **텍스트 / 음성 분류**: TF.js CNN 텍스트 분류 및 `speech-commands.min.js` 기반 오디오 분류 완성(`f9ee545a7`).
  - **숫자 kNN**: 순수 JS kNN 학습 및 예측 구현(`7cd8751ba`), `entry-js_new`의 `NumberClassification.js` 반환 배열 형식 및 블록 템플릿(`get_number_learning_predict_param_1~6`) 정합성 수정.
  - **선형 회귀**: Mock 학습을 TF.js(`Dense(1)`, `linear`, `meanSquaredError`, Min-Max `normResult` 직렬화)로 교체(`b8f3a88a3`), 1-속성 학습 시 평가 탭 산점도 + 회귀선 + 회귀식 시각화 추가.
  - **K-Means 군집**: `Cluster.js` 알고리즘 및 `kmpp` 초기화 포팅(`f1d51a108`), 2-속성일 때만 2D 산점도 표시(1개 또는 3개 이상일 때 안내 메시지), 테스트/평가 탭 분리, 아이리스 샘플 데이터 통일.
- **후속 기능 추가 및 버그 수정** (`826949076` ~ `1806ef4b4`):
  - **상태 불일치(`apply-btn`) 버그 일괄 수정 (`826949076`)**: 이미지 학습에서 발견된 `headModel === null` 직렬화 오류 분석 후, 음성·텍스트(`invalidateModel()`) 및 테이블 기반 6종(`resetResult()`)에서 데이터·속성·하이퍼파라미터 변경 시 모델 무효화 및 `적용하기` 버튼 비활성화를 통일.
  - **모델 저장 기능(`93548fd19`)** 및 **이미지/음성 다중 파일 업로드(`1806ef4b4`)** 구현 (`multiple` 선택 및 이미지 로딩 레이스 컨디션 방지).

### 3.2 오프라인 STT(Vosk) · 우즈베크어 TTS(RHVoice) · 네이티브 빌드 자동화 (`2026-03` ~ `2026-04`)
- **Vosk STT 안정화 (`src/main/voskSTT.ts`, Windows 대화 `aa793ebc`~`03ca4f60`, macOS 커밋 `ce361464b`, `32fcc2678`)**:
  - `vosk-model-uz` 기반 오프라인 STT 연동(로컬 포트 `4002`).
  - 모델 초기화를 `setTimeout`으로 지연 로딩(Lazy Loading)해 로딩 토스트 전송 보장.
  - ASAR 내부 DLL 로드 불가 문제를 해결하기 위해 `ffi.Library` 런타임 패치(`.asar` → `.asar.unpacked`) 적용 및 언팩 디렉토리를 `process.env.PATH` 최우선으로 prepend.
  - macOS는 `osx-universal/libvosk.dylib` 사용.
- **32/64비트 네이티브 빌드 자동화 (`scripts/prepare-native.js`, `electron-builder.json`, `package.json`, 커밋 `50d9edce2` 등)**:
  - Electron `18.3.0` 대상으로 `ref-napi`, `ffi-napi`, `@serialport/bindings`, `node-hid` 아키텍처별(`ia32` / `x64` / `arm64`) `electron-rebuild` 자동화.
  - Windows `ia32` 빌드 시 `src/main/bins/ia32/`의 DLL을 `vosk` 경로에 주입하고, `x64` 복구 시 32비트 잔여 DLL(`libgcc_s_sjlj-1.dll` 등) 자동 정리 및 바이너리 헤더 아키텍처 검증 수행.
  - `electron-builder.json`의 `asarUnpack`에 `vosk`, `ref-napi`, `ffi-napi` 추가.
- **우즈베크어 TTS & 오픈소스 라이선스 (`src/main/ipcMainHelper.ts`, `LICENSE.txt`, `about.html`, 커밋 `1caf90937`, `534f2340d`)**:
  - `run-tts` IPC 핸들러 추가: Windows에서 `say`/RHVoice(우즈베크어 Sevinch/Islom/Dilnavoz) 실행, macOS는 로컬 TTS 미지원/우회 분기(`534f2340d`)를 타서 Naver Clova 서버 TTS 사용.
  - NSIS 인스톨러에 RHVoice 번들(`extraResources`), LGPL v2.1 고지(`LICENSE.txt`, `src/main/views/about.html`), 다국어 fallback 토스트 메시지(`ko.json`, `en.json`, `uz.json`) 추가.

### 3.3 다국어(i18n) 및 비지원 로케일 빈 화면 방어 (`2026-04` ~ `2026-11`)
- **오프라인 AI 다국어 적용**: `uz.json` 1차 번역(`bad3e711a`), `AiModelSelection.no_models` 등 전 언어(`ko`, `en`, `uz`, `jp`, `ru`, `vn`, `kaa`) 키 동기화.
- **러시아어 오프라인 AI 번역 병합 (`2026-11-25`, Windows 대화 `4b7688d8`, `1e65eeb2`, 커밋 `32656fe91`)**:
  - `stash@{0}` 검토 및 적용: `src/renderer/resources/lang/ru.json`의 `AiLearning` / `AiModelSelection` 미번역 영어 문자열 210개 러시아어 번역 병합 및 충돌 2건 해결.
- **Windows 비지원 로케일 회색 빈 화면 크래시 수정 (`2e29baaf9`, `3819cf04a`)**:
  - Windows 지역 포맷이 우즈벡어 키릴(`UB`) 등 Entry 미지원 코드로 전달될 때 `Cannot find module './UB.json'` → `ReferenceError: Lang is not defined`로 회색 화면이 뜨는 문제 해결.
  - 커밋 `3819cf04a`(2026-11-26)에서 과도한 기본 언어 강제 구현을 정리/롤백: `src/main/main.ts`에서 `DEFAULT_LANGUAGE`를 `'uz'`에서 `'en'`으로 원복하고 `locale`(Windows UI 언어) → `countryCode` → `'en'` 순으로 fallback 우선순위를 정리했으며, `src/renderer/helper/importToggleHelper.ts`에 `SUPPORTED_LANGUAGES = ['uz', 'ru', 'en', 'ko', 'jp', 'vn', 'kaa']` 검증 및 `DEFAULT_LANGUAGE = 'en'` fallback 방어 코드를 유지함.
  - `dist\...\app.asar` 패키징 파일 잠금 원인 분석 (`4b7688d8`).

### 3.4 멀티 레포 연계 하드웨어·블록 디버깅 (`2026-11`, macOS 대화 `f2f7f372`, `fbe626fd`, `884889e8`, `eff9d994`)
- 본 워크스페이스의 최근 하드웨어/블록 대화는 주로 연관 레포에 대한 작업이었음:
  - `../entry-hw`: Raspberry Pi Pico 연결 안정화, `arduinoExt`/`arduinoNanoExt`/`arduinoNanoExt_bt` 펌웨어 플래싱 및 `avrdude`/HC-05 BT 타임아웃 이슈
  - `../entry-js_new`: `blockToAr.js` 아두이노 비교 연산 따옴표/캐스팅 이슈
  - `../entry-tool`: 차트 툴팁 줄바꿈(`_tooltip.scss`) 이슈

---

## 4. 현재 Git 상태, 연관 저장소 동기화 체크리스트 및 다음 할 일

### 현재 Git 상태 (2026-12-09 기준)
- **현재 Git 브랜치**: `2.1.x_uz` (`origin/2.1.x_uz`와 동기화, `upstream`은 `entrylabs/entry-offline.git`)
- **최근 동기화 내역**: `git pull`을 통해 Windows 측에서 생성된 `ANTIGRAVITY_MIGRATION.md`가 추가됨 (커밋 `598af274d`, `docs: add Antigravity to Claude Code migration guide`)
- **워킹 트리 상태**: `CLAUDE.md` 통합 갱신 외 소스 코드 변경사항 없음 (기존 코드 워킹 트리 clean)

### 연관 저장소 동기화 체크리스트 (릴리스·패키징 전 필수)
1. **Git 리모트 참조 정합성 확인**: `entry-offline_new/package.json`의 `entry-js`, `entry-hw`, `entry-tool` Git 리모트 커밋/태그가 각 로컬 연관 레포(`entry-js_new` / `C:\dev\entryjs_new`, `entry-hw` / `C:\dev\entry-hw`, `entry-tool`)의 최신 수정과 일치하는지 확인.
2. **연관 레포 미완료/진행 중 이슈 반영 점검**:
   - `entry-hw`: `arduinoNanoExt_bt` 안내 분기(`011302`), Pico 연결 안정화, `avrdude`/HC-05 BT 타임아웃 수정 커밋 반영 여부 확인.
   - `entry-js_new`: `blockToAr.js` 비교 연산 따옴표/캐스팅 및 `NumberClassification.js` 반환 형식 반영 여부 확인.
   - `entry-tool`: `_tooltip.scss` 차트 툴팁 줄바꿈 수정 반영 여부 확인.
3. **`node_modules/` 산출물 동기화**: 의존성 설치/갱신 후 `node_modules/entry-js`, `node_modules/entry-hw`, `node_modules/entry-tool` 내부에 최신 빌드 산출물 및 에셋이 실제로 반영되었는지 확인.
4. **번들·네이티브 사전 준비**: 패키징 전 `yarn webpack:prod` 및 대상 OS/아키텍처에 맞는 `scripts/prepare-native.js` 실행 여부 확인.

### 이어서 확인할 작업 / 알려진 이슈
1. **비지원 로케일 fallback 및 Windows 설치본 검증**:
   - 커밋 `3819cf04a` 이후 `importToggleHelper.ts` 및 `main.ts`의 fallback 언어는 `'en'`으로 설정되어 있음(사용자 초기 요청은 `'uz'`였으나 과도한 기본 언어 구현 롤백 과정에서 `'en'`으로 정리됨). 우즈베키스탄 배포 기준에서 `'en'` 유지 vs `'uz'` 변경 여부가 확정 필요한 경우 `importToggleHelper.ts`와 `main.ts`를 함께 재검토할 것.
   - Windows 비정규/키릴 로케일(`UB` 등) 환경에서 최종 NSIS 인스톨러(`build/entryx86.nsi`, `build/entryx64.nsi`) 빌드 후 실행 검증 필요 (`PRODUCT_VERSION` 베타 표기 포함).
2. **우즈베크어 TTS / 오프라인 STT 패키징 및 실기기 QA**:
   - Windows: RHVoice NSIS 인스톨러 번들 및 Vosk STT의 32/64비트(`ia32` / `x64`) 패키징 최종 QA 검증.
   - macOS: Vosk(`libvosk.dylib`) 및 Naver Clova 서버 TTS 실기기 동작 검증.
3. **오프라인 AI 학습 E2E 수동 테스트**:
   - 선형 회귀(`ai_learning_regression.html`), K-Means 군집(`ai_learning_cluster.html`), 다중 파일 업로드(`ai_learning_image.html`, `ai_learning_speech.html`), 모델 저장/재로드(`AiLearningManager.ts`)의 전체 Electron 실행 환경 검증.

---

## 5. 개발·빌드·테스트 명령어 (macOS / Windows)

### 공통 명령어 (`package.json` 기준)
```bash
# 개발 실행 (Electron 개발 모드) / 디버그 실행
yarn start
yarn debug

# Webpack 번들링
yarn webpack:dev
yarn webpack:prod
yarn webpack:watch

# 단위 테스트 (Mocha + ts-node)
yarn test

# 네이티브 모듈 리빌드 (Electron 18.3.0 대상)
yarn rebuild
node scripts/prepare-native.js x64    # 또는 ia32 / arm64
```

### macOS (`zsh`, `/Users/comseong/dev/entry/entry-offline_new`)
```bash
cd /Users/comseong/dev/entry/entry-offline_new

# 네이티브 모듈 준비 (Apple Silicon / Intel)
node scripts/prepare-native.js arm64   # 또는 x64

# macOS 배포 패키징 (webpack:prod 및 네이티브 준비 포함)
yarn dist:mac
yarn dist:mac:notarize                 # Apple 공증 포함 (환경변수 설정 필요)
```

### Windows (`PowerShell`, `C:\dev\entry-offline`)
```powershell
cd C:\dev\entry-offline

yarn start            # 로컬 개발 실행 (x64 Electron)
yarn dist:win32       # 32비트(ia32) Windows 패키징 (prepare-native.js ia32 자동 호출)
yarn dist:win64       # 64비트(x64) Windows 패키징 (prepare-native.js x64 자동 호출)
yarn dist:win         # Windows 통합 패키징
```

> **중요 (Windows `Win32 error 193` 방지)**: `scripts/prepare-native.js`가 `node_modules/vosk/lib/win-x86_64/` 내부 DLL을 교체하므로, `dist:win32` 실행 직후 로컬에서 `yarn start`(x64)를 다시 돌리면 32비트 `libvosk.dll`이 남아 `Win32 error 193`이 발생할 수 있습니다. 반드시 아래 명령으로 64비트 바이너리를 복구하세요:
> ```powershell
> node scripts/prepare-native.js x64
> ```
> **중요 (Windows `app.asar` 파일 잠금 에러)**: `electron-builder`가 `dist\...\app.asar` 삭제에 실패하면 IDE/에디터에서 `dist` 하위 탭이 열려 있거나 File Watcher가 파일을 점유 중인지 확인해 닫은 뒤 재빌드하세요.

---

## 6. 설계 주의사항·컨벤션 및 사용자 작업 규칙

### 주요 설계 결정 및 주의사항
- **로케일 초기화 순서 (`src/main/main.ts`)**: 반드시 `new MainWindowManager()` 호출 **이전에** `global.sharedObject.language`가 설정되어야 미지원 OS 로케일에서 빈 회색 화면이 뜨지 않습니다.
- **AI 학습 뷰 수정 시**: `src/renderer/views/ai_learning_*.html`은 독립 HTML 페이지로 동작하며, 다국어는 `data-i18n` 속성 및 `getMsg()`를 통해 `src/renderer/resources/lang/*.json`을 참조합니다. 모델/데이터/하이퍼파라미터 변경 시 반드시 `invalidateModel()` 또는 `resetResult()`를 호출해 `apply-btn` 상태를 잠가야 직렬화 에러(`null.save()`)를 방지할 수 있습니다.
- **플랫폼 분기 및 TTS/네이티브 정책**:
  - `RHVoice` 오프라인 TTS는 Windows 전용이며, macOS에서는 오프라인 로컬 TTS를 타지 않고 항상 Naver Clova 서버 TTS를 사용하도록 설계되어 있습니다.
  - `scripts/prepare-native.js`는 Electron `18.3.0`에 맞춰 `ref-napi`, `ffi-napi`, `node-hid`, `@serialport/bindings`를 리빌드하고, Windows `ia32` 빌드 시 `src/main/bins/ia32/`의 DLL을 `vosk` 경로에 복사하며, `x64` 복구 시 32비트 잔여 DLL 정리 및 바이너리 헤더 검증을 수행합니다.
- **프로젝트 지침 및 이력 문서 참조**:
  - 저장소 루트의 `.instructions.md`와 `ANTIGRAVITY_MIGRATION.md`를 함께 참고하세요.
  - macOS 상위 워크스페이스의 `.gemini_history/INDEX.md`에 이전 세션 요약 문서들이 색인화되어 있어 세부 히스토리 조회 시 활용할 수 있습니다.
- **보안 주의**: API 키·인증서 비밀번호·Apple 공증 자격증명 등 민감 정보는 코드나 문서에 하드코딩하지 않고 환경변수(예: `NOTARIZE` 및 공증/서명 관련 환경변수)로만 관리합니다.

### 사용자 선호 및 작업 규칙
- **즉시 적용**: Fast 모드에서는 확인이나 리뷰를 묻지 말고 수정 사항을 즉시 파일에 반영합니다.
- **최소 변경 원칙**: `2e29baaf9` 정리 사례처럼 필요 이상으로 변경 범위를 넓히지 않고 핵심 파일만 최소한으로 수정합니다.
- **근본적·통합적 해결**: `entry-js_new`(`C:\dev\entryjs_new`), `entry-hw`, `entry-tool`과 맞물린 이슈는 단편적 우회가 아니라 연관 레포를 통합적으로 보고 근본 원인을 해결합니다.
