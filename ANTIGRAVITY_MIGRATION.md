# Antigravity → Claude Code 마이그레이션 인수인계 문서 (`entry-offline`)

> 작성일: 2026-12-08  
> 이 문서는 Antigravity 에이전트가 `C:\dev\entry-offline` 저장소에서 수행한 작업 이력과 컨텍스트를 Claude Code가 이어받아 작업할 수 있도록 정리한 인수인계 문서입니다.

---

## 1. 프로젝트 개요 & 기술 스택
- **프로젝트**: **Entry Offline** (우즈베키스탄/다국어 오프라인 AI·하드웨어 확장 포크)
- **로컬 경로**: `C:\dev\entry-offline`
- **활성 브랜치**: `2.1.x_uz` (`origin/2.1.x_uz`)
- **연관 저장소**: `C:\dev\entryjs_new` (블록/엔진), `C:\dev\entry-hw` (하드웨어 통신)
- **기술 스택**:
  - Electron (`18.3.0`), TypeScript, Webpack, `electron-builder`
  - 오프라인 AI 학습: TensorFlow.js + MobileNet + kNN Classifier + Naive Bayes + libsvm + k-Means + Linear Regression (`src/renderer/views/ai_learning_*.html`, `src/renderer/resources/lib/tensorflow/`)
  - 오프라인 STT: **Vosk** (`vosk`, `ffi-napi`, `ref-napi`, 로컬 포트 `4002`, `src/main/voskSTT.ts`)
  - 오프라인 TTS: `say` 모듈 + **RHVoice** (우즈베크어 Sevinch/Islom/Dilnavoz, NSIS 설치 번들, `src/main/ipcMainHelper.ts`의 `run-tts` IPC)

---

## 2. 빌드·실행·배포 방법 (Windows / PowerShell)
```powershell
cd C:\dev\entry-offline
yarn start            # 로컬 개발 실행 (x64 Electron)
yarn dist:win32       # 32비트(ia32) Windows 패키징 (prepare-native.js ia32 자동 호출)
yarn dist:win64       # 64비트(x64) Windows 패키징 (prepare-native.js x64 자동 호출)
```
> **중요 (Win32 Error 193 방지)**: `dist:win32` 실행 후 로컬에서 `yarn start`(x64)를 다시 돌리면 32비트 `libvosk.dll`이 남아 `Win32 error 193`이 발생할 수 있습니다. 이때 아래 명령으로 64비트 바이너리를 복구하세요:
> ```powershell
> node scripts/prepare-native.js x64
> ```
> **중요 (`app.asar` 파일 잠금 에러)**: `electron-builder`가 `dist\...\app.asar` 삭제 실패 시, IDE/에디터에서 `dist` 하위 탭이 열려 있거나 File Watcher가 점유 중인지 확인 후 닫고 재빌드하세요.

---

## 3. Antigravity 수행 작업 이력

### 2026-02-25 (대화 `584cb74d`) — 오프라인 AI 모델 학습 UI 구축
- `src/renderer/views/`에 5종 오프라인 AI 학습 UI 구현 (`ai_learning_guide.html`, `ai_learning_text.html`, `ai_learning_speech.html`, `ai_learning_number_knn.html`, `ai_learning_regression.html`) 및 `ai_model_selection.html` 라우팅 연결.
- `src/renderer/helper/AiLearningManager.ts` 연동 (`file://` 상대 경로, `?lang=` i18n, `window.opener.postMessage` 기반 `trainComplete` 수신).
- CDN 의존 제거 및 TensorFlow.js/MobileNet/KNN 번들(`src/renderer/resources/lib/tensorflow/`).

### 2026-03-03 ~ 03-08 (대화 `aa793ebc`, `2d953a93`, `22da57e9`, `4a71861c`, `03ca4f60`) — 오프라인 STT(Vosk) & 우즈베크어 TTS(RHVoice)
- **Vosk STT 안정화 (`src/main/voskSTT.ts`)**:
  - 모델 초기화를 `setTimeout`으로 지연 로딩(Lazy Loading)해 로딩 토스트 전송 보장.
  - ASAR 내부 DLL 로드 불가 문제를 해결하기 위해 `ffi.Library` 런타임 패치(`.asar` → `.asar.unpacked`) 및 언팩 디렉토리를 `process.env.PATH` 최우선으로 prepend.
  - macOS는 `osx-universal/libvosk.dylib` 사용.
- **32/64비트 네이티브 빌드 자동화 (`scripts/prepare-native.js`, `electron-builder.json`, `package.json`)**:
  - `ref-napi`, `ffi-napi`, `@serialport/bindings`, `node-hid` 아키텍처별 `electron-rebuild` 자동화.
  - `ia32` 빌드 시 `src/main/bins/ia32/` DLL 주입, `x64` 복구 시 32비트 잔여 DLL(`libgcc_s_sjlj-1.dll` 등) 자동 정리 및 바이너리 헤더 아키텍처 검증.
  - `electron-builder.json`의 `asarUnpack`에 `vosk`, `ref-napi`, `ffi-napi` 추가.
- **우즈베크어 TTS & 오픈소스 라이선스 (`src/main/ipcMainHelper.ts`, `LICENSE.txt`, `about.html`)**:
  - `run-tts` IPC 핸들러 추가 (Windows에서 `say`/RHVoice 실행, macOS는 로컬 TTS 우회하여 Naver Clova 사용).
  - NSIS 인스톨러에 RHVoice 번들 (`extraResources`), LGPL v2.1 고지(`LICENSE.txt`, `about.html`), 다국어 fallback 토스트 메시지 추가 (`ko.json`, `en.json`, `uz.json`).

### 2026-11-25 ~ 11-26 (대화 `4b7688d8`, `1e65eeb2`, 커밋 `32656fe91`, `3819cf04a`)
- `stash@{0}` 검토 및 적용: `src/renderer/resources/lang/ru.json`의 `AiLearning` / `AiModelSelection` 미번역 영어 문자열 210개 러시아어 번역 병합 및 충돌 2건 해결 (`32656fe91`).
- 미지원 OS 로케일 빈 회색 화면 버그(`2e29baaf9`) 과도한 수정 정리 (`3819cf04a`):
  - `src/main/main.ts`에서 `DEFAULT_LANGUAGE`를 `'uz'`에서 `'en'`으로 원복하고, `locale`(Windows UI 언어) → `countryCode` → `'en'` 순으로 fallback 우선순위 정리.
  - `dist\...\app.asar` 패키징 파일 잠금 원인 분석 (`4b7688d8`).

---

## 4. 주요 설계 결정·주의사항·알려진 이슈
- **로케일 초기화 순서**: `src/main/main.ts`에서 반드시 `new MainWindowManager()` 호출 **이전에** `global.sharedObject.language`가 설정되어야 미지원 OS 로케일에서 빈 회색 화면이 뜨지 않습니다.
- **32비트/64비트 전환 시 주의**: `prepare-native.js`가 `node_modules/vosk/lib/win-x86_64/` 내부 DLL을 교체하므로, 32비트 빌드 직후 64비트 개발 실행 시 `node scripts/prepare-native.js x64`를 꼭 실행해야 합니다.
- **macOS TTS 정책**: macOS에서는 오프라인 로컬 TTS를 타지 않고 항상 Clova 서버 TTS를 사용하도록 설계되어 있습니다.
- **저장소 내 `.instructions.md`**: 기존 프로젝트 지침 파일이 루트에 존재하므로 함께 참고하세요.

---

## 5. 미완료 작업 / 다음 할 일
- 우즈베크어 TTS(RHVoice NSIS 인스톨러 포함) 및 오프라인 STT(Vosk)의 32/64비트 패키징 최종 QA 검증.
- macOS 환경에서 Vosk(`libvosk.dylib`) 및 Clova TTS 실기기 검증.

---

## 6. 사용자 선호 및 작업 규칙
- **즉시 적용**: Fast 모드에서는 확인을 묻지 말고 수정 사항을 즉시 파일에 반영.
- **최소 변경 원칙**: `2e29baaf9` 정리 사례처럼 필요 이상으로 범위를 넓히지 않고 핵심 파일만 최소한으로 수정.
- **근본적·통합적 해결**: `entryjs_new`, `entry-hw`와 맞물린 이슈는 3개 레포를 통합적으로 보고 근본 원인을 해결.
