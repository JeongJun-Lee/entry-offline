# ArduinoExt vs ArduinoNanoExt 심층 비교 분석

대상 파일:
- `node_modules/entry-hw/app/modules/arduinoExt.json` / `arduinoExt.js`
- `node_modules/entry-hw/app/modules/arduinoNanoExt.json` / `arduinoNanoExt.js`

---

## 1. 메타데이터 / 연결 설정 비교 (`*.json`)

| 항목 | ArduinoExt (`arduinoExt.json`) | ArduinoNanoExt (`arduinoNanoExt.json`) |
| --- | --- | --- |
| **ID** | `010901` | `011301` |
| **표시 이름 (en / ko)** | `ArduinoExt Uno` / `아두이노 우노 확장` | `Kashfiyotchi Nano` / `Kashfiyotchi Nano` |
| **펌웨어 이름** | `arduino_ext` | `arduino_nano_ext` |
| **펌웨어 업로드 보드레이트** | 미지정 (기본값 사용) | `firmwareBaudRate: 57600` (구형 Nano 부트로더 대응) |
| **시리얼 통신 보드레이트** | `115200` | `115200` |
| **vendor 필터** | `Arduino`, `wch.cn`, `FTDI` | `Arduino`, `wch.cn`, `FTDI`, `Silicon Labs`, `Prolific` |
| **comName 필터** | 없음 | `["usbserial"]` |
| **duration / control / delimiter** | `32` / `slave` / `[13, 10]` | `32` / `slave` / `[13, 10]` |
| **BLE 지원 여부** | JS 내부에 `getProfiles()` 및 BLE 분기 포함 | 없음 (시리얼 전용) |

---

## 2. 센서 / 액추에이터 프로토콜 비교 (`sensorTypes` / `sensorData`)

### 공통 지원 타입 (`sensorTypes`)
`RESET(255)`, `ALIVE(0)`, `DIGITAL(1)`, `ANALOG(2)`, `PWM(3)`, `SERVO_PIN(4)`, `TONE(5)`, `PULSEIN(6)`, `ULTRASONIC(7)`, `TIMER(8)`, `STEPPER(9)`, `DHTINIT(10)`, `DHTTEMP(11)`, `DHTHUMI(12)`, `IRRINIT(13)`, `IRREMOTE(14)`, `LCD_INIT(15)`, `LCD_PRINT(16)`, `LCD_CLEAR(17)`

### `ArduinoNanoExt`에만 추가된 타입
- `MPU: 18` — 가속도(`accelX/Y/Z`), 자이로(`gyroX/Y/Z`), 오일러각(`roll/pitch/yaw`)
- `MOTOR: 19` — DC 모터 `M1`, `M2` (물리 핀 9, 10 매핑)
- `SOUND: 20` — 사운드 센서 (포트별 객체 저장)

### `sensorData` 구조 차이
| 항목 | ArduinoExt | ArduinoNanoExt |
| --- | --- | --- |
| **ANALOG 포트** | `0`~`5` (6개) | `0`~`7` (8개, `A4`/`A5`는 I2C 용도로 모니터링 출력 제외) |
| **ULTRASONIC** | 단일 숫자 (`0`) | 포트별 객체 (`{ [port]: value }`), 핀 14/15/16 → `a0`/`a1`/`a2` 매핑 |
| **SOUND** | 없음 | 포트별 객체 (`{ [port]: value }`), 핀 14/15/16 → `a0`/`a1`/`a2` 매핑 |
| **MPU / MOTOR** | 없음 | `accelX..yaw`, `M1`, `M2` 필드 추가 |
| **DIGITAL 8번 핀** | 원본 값 그대로 저장 | 조이스틱 버튼용 반전 처리 (`value === 0 ? 1 : 0`) |

---

## 3. 핸드셰이크 및 통신 안정성 비교

| 항목 | ArduinoExt | ArduinoNanoExt |
| --- | --- | --- |
| **`checkInitialData` 길이 조건** | `data.length >= 9` | `data.length >= 7` (`byteDelimiter: [13, 10]` 제거 후 실제 7바이트 수신 반영) |
| **`init(handler, config)`** | `this.config = config` 저장 (BLE 분기용) | 빈 함수 |
| **`requestRemoteData` 모니터링** | `DIGITAL` 전체, `ANALOG` `a0`~`a5`, 나머지 키 그대로 | `DIGITAL` `0`~`13`, `ANALOG` `a4`/`a5` 제외, `SOUND`/`ULTRASONIC` 핀 매핑, `M1`/`M2` → 포트 `9`/`10` 매핑 |
| **`MPU` 상시 폴링** | 없음 | `handleRemoteData`에서 `500ms`(2Hz) 주기로 강제 GET 요청 |
| **Auto-Poll (`requestLocalData`)** | 활성 센서만 `20ms` 주기 재요청, 없으면 `1000ms` 하트비트(D0 GET) | D8, A3, A6, A7 상시 폴링 + 활성 센서 `20ms` 주기 재요청 |
| **시리얼 송신 방식** | `isDraing` 플래그 + `sp.drain()` 콜백으로 순차 송신 | `sendBuffers` 병합 후 즉시 `sp.write(outBuffer)` |
| **BLE 분기** | `getProfiles()` 및 `requestLocalData`/`handleLocalData` 내 BLE 처리 존재 | 없음 |

---

## 4. 상태 관리 및 `isRecentData` / `reset` / `setZero` 비교

### GET/SET 분리 및 Rate Limiting
- **두 모듈 공통**: `digitalPortTimeList`에 `'GET_' + port`, `'SET_' + port` 접두사를 사용해 GET/SET 타임스탬프를 분리하고, GET 20ms 중복 억제 및 SET 동일값 생략/20ms throttle을 지원합니다.
- **차이점**:
  - `ArduinoExt`는 `isRecentData`에 action 미전달 시 단순 `return false` 처리.
  - `ArduinoNanoExt`는 레거시 ULTRASONIC/TONE/MPU 예외 분기 코드가 남아 있음.

### `reset()` / `setZero()` 차이
| 항목 | ArduinoExt | ArduinoNanoExt |
| --- | --- | --- |
| **`reset()` 시 `sensorData` 초기화** | `TIMER`, `PULSEIN` 초기화 (`DIGITAL`/`ANALOG` 미초기화) | `DIGITAL`, `ANALOG`, `PULSEIN`, `SOUND` 초기화 + `lastMpuTime = 0` |
| **`setZero()` 디지털 핀 범위** | `2`~`12` OFF (13번 LED 제외) | `2`~`13` OFF + `MOTOR 1, 2` 정지 추가 |
| **버저 / LCD 정리** | 동일 (`TONE` pin 4 정지, `LCD_CLEAR`) | 동일 (`TONE` pin 4 정지, `LCD_CLEAR`) |

---

## 5. 패킷 포맷 (`makeSensorReadBuffer` / `makeOutputBuffer`) 차이

- **GET 요청 `idx` 필드**:
  - `ArduinoExt`: `sensorIdx` 값 기록
  - `ArduinoNanoExt`: `ULTRASONIC`, `DHTTEMP`, `DHTHUMI`, `IRREMOTE`, `ANALOG`, `DIGITAL`, `SOUND`에서 `0` 고정 (default 분기만 `sensorIdx`)
- **GET 요청 추가 지원**:
  - `ArduinoNanoExt`만 `SOUND` 포함
- **SET 요청 추가 지원**:
  - `ArduinoNanoExt`만 `MOTOR` 포함
- **기타 (`RESET`, `DIGITAL`, `PWM`, `SERVO_PIN`, `TONE`, `STEPPER`, `DHTINIT`, `IRRINIT`, `LCD_*`)**:
  - 패킷 구조 동일

---

## 6. 핵심 요약 및 주의할 버그/특이사항

1. **초기 핸드셰이크 패킷 길이 차이**: `ArduinoExt`는 `data.length >= 9`를 검사하는 반면, `ArduinoNanoExt`는 `byteDelimiter: [13, 10]` 제거를 고려해 `data.length >= 7`로 수정되어 있습니다.
2. **시리얼 송신 백프레셔**: `ArduinoExt`는 `isDraing` + `sp.drain()`으로 순차 전송하지만, `ArduinoNanoExt`는 `sendBuffers`를 `Buffer.concat`하여 즉시 `sp.write()`합니다.
3. **하드웨어 특화 기능**: `ArduinoNanoExt`는 `Kashfiyotchi Nano` 전용으로 `MPU`, `MOTOR`, `SOUND`, 상시 폴링(D8/A3/A6/A7), D8 반전 로직이 결합되어 있습니다.
4. **BLE 잔재**: `ArduinoExt`는 `arduinoExt.json`상 `serial`이지만 JS 내부에 BLE 지원 코드가 남아 있습니다.

---

## 부록: 3개 레이어 종합 분석 (펌웨어 → entry-hw → entry-js)

> 아두이노 펌웨어(.ino) → entry-hw 모듈(.js) → entry-js 블록(.js) 3개 레이어 전체 비교

**[2차 업데이트]** entry-js 블록 레이어 비교 추가 (2026-04-01)

---

### A. 펌웨어 레이어 (`arduino_ext.ino` vs `arduino_nano_ext.ino`)

#### A-1. sensorTypes 정의

| sensorType | arduino_ext.ino | arduino_nano_ext.ino |
|---|---|---|
| DIGITAL (1) | ✅ | ✅ |
| ANALOG (2) | ✅ | ✅ |
| PWM, SERVO, TONE... | ✅ | ✅ |
| MPU (18) | ❌ 없음 | ✅ |
| MOTOR (19) | ❌ 없음 | ✅ |
| SOUND (20) | ❌ 없음 | ✅ |

**→ nano_ext 쪽이 지원 센서가 더 많다.**

#### A-2. 초기화 전략 (`setup()`)

```c
// arduino_ext.ino (수정 후)
// 아날로그 상시 ON 제거 → 구독 기반
// (디지털, 아날로그 모두 GET 요청 시에만 활성화)

// arduino_nano_ext.ino
digitals[8] = 1;        // 조이스틱 버튼 D8 상시 ON
isMpu = true;           // MPU6050 상시 모니터링
// 아날로그는 GET 요청 시에만 즉시 응답
```

| 항목 | arduino_ext | arduino_nano_ext |
|---|---|---|
| 디지털 초기화 | 전부 0 (구독 대기) | D8만 1 (조이스틱 고정) |
| 아날로그 초기화 | (수정후) 전부 0 (구독 대기) | GET 즉시 응답 방식 |
| MPU | 없음 | `isMpu=true` 상시 ON |

#### A-3. GET 처리 방식 — 가장 큰 차이

```c
// arduino_ext.ino — GET ANALOG
} else if (device == ANALOG) {
    analogs[port] = 1;          // 구독 등록 → loop마다 계속 전송

// arduino_nano_ext.ino — GET ANALOG
} else if (device == ANALOG) {
    sendAnalogValue(port);      // 즉시 1회 응답 → 구독 없음!

// arduino_nano_ext.ino — GET ULTRASONIC
} else if (device == ULTRASONIC) {
    sendUltrasonic();           // 즉시 1회 응답 → 구독 없음!
```

| GET 처리 | arduino_ext | arduino_nano_ext |
|---|---|---|
| **DIGITAL** | `digitals[port]=1` 영구 구독 | `digitals[port]=1` 영구 구독 ✅ 동일 |
| **ANALOG** | `analogs[port]=1` 영구 구독 | `sendAnalogValue()` 즉시 1회 |
| **ULTRASONIC** | `isUltrasonic=true` 영구 구독 | `sendUltrasonic()` 즉시 1회 |
| **SOUND** | 없음 | `sendSoundValue()` 즉시 1회 |
| **MPU** | 없음 | `isMpu=true` 영구 구독 (상시) |

> **즉시 응답 방식 장점**: 구독 상태 관리 불필요, 단순
> **즉시 응답 방식 단점**: entry-hw의 `isRecentData`가 중복 억제 안 하면 매 틱마다 전송 폭주

#### A-4. RESET 처리

```c
// arduino_ext.ino (수정 후)
case RESET: {
    digitals[pinNumber] = 0;  // 모두 초기화
    analogs[pinNumber] = 0;   // 구독 기반이므로 함께 초기화 (수정)
    isUltrasonic = false;
    ...

// arduino_nano_ext.ino
case RESET: {
    digitals[pinNumber] = 0;  // 모두 초기화
    digitals[8] = 1;          // ← 조이스틱 버튼 즉시 복원!
    isMpu = true;             // ← MPU 즉시 복원!
    ...
```

> **nano_ext 장점**: 상시 모니터링 필요 핀을 RESET 후 자동 복원 → 재연결 안정성 우수

#### A-5. loop() 타이밍 전략

```c
// arduino_ext.ino (수정 후)
void loop() {
    while (Serial.available()) { ... }
    sendPinValues();  // delay 제거, Rate Limit 내부에서 처리
}
void sendPinValues() {
    static unsigned long lastSendTime = 0;
    if (millis() - lastSendTime < 20) return;  // 50Hz 비차단
    lastSendTime = millis();
    ...
}

// arduino_nano_ext.ino
void loop() {
    while (Serial.available()) { ... }
    sendPinValues();  // no delay
}
void sendPinValues() {
    static unsigned long lastSendTime = 0;
    if (millis() - lastSendTime < 20) return;  // 50Hz 비차단
    lastSendTime = millis();
    ...
}
```

> **수정 후 arduino_ext가 nano_ext 방식과 동일해짐** ✅

#### A-6. 초음파 센서 단핀 지원

```c
// arduino_nano_ext.ino — 단핀(trigPin==echoPin) 지원
void sendUltrasonic() {
    if (trigPin == echoPin) {
        pinMode(trigPin, OUTPUT);  // 단핀 초음파: 핀 모드 전환
    }
    ...
    if (trigPin == echoPin) {
        pinMode(echoPin, INPUT);
    }
    float value = pulseIn(echoPin, HIGH, 30000) / 29.0 / 2.0;

// arduino_ext.ino — 단핀 지원 없음 (trigPin != echoPin 고정 가정)
void sendUltrasonic() {
    digitalWrite(trigPin, LOW);
    ...
    float value = pulseIn(echoPin, HIGH, 30000) / 29.0 / 2.0;
```

> **→ arduino_ext.ino에 nano_ext의 단핀 초음파 지원 체리픽 가능**

---

### B. entry-js 블록 레이어 (`block_arduino_ext.js` vs `block_arduino_nano_ext.js`)

#### B-1. 핵심 버그 수정 현황

| 항목 | ext (수정 후) | nano_ext |
|---|---|---|
| DIGITAL GET 키 충돌 | `'1_${port}'` composite key ✅ | 해당 블록 없음 (해당 없음) |
| ANALOG GET 키 충돌 | `'2_${port}'` composite key ✅ | `sensorTypes.ANALOG` 고정키 (잠재 버그) |

#### B-2. 파일 규모

| 항목 | block_arduino_ext.js | block_arduino_nano_ext.js |
|---|---|---|
| 총 라인 수 | **2,322 lines** | 1,826 lines |
| 블록 함수 수 (`func(sprite`) | **20개** | **20개** |
| 블록 정의 객체 수 | 더 많음 (드롭다운 목록 분리) | 적음 (옵션 인라인) |

> ext가 줄이 더 많은 이유: `arduino_ext_tone_list`, `arduino_ext_tone_value`, `arduino_ext_octave_list`, `arduino_ext_analog_list` 등 별도 Dropdown 정의 객체가 많음.

#### B-3. 블록 목록 비교

| 카테고리 | arduino_ext | arduino_nano_ext |
|---|---|---|
| **아날로그 읽기** | `get_analog_value` (자유 포트) | `get_sensor_value` (IN1/IN2/IN3 고정) |
| **아날로그 맵핑** | `get_analog_value_map` ✅ | `get_analog_value_map` ✅ |
| **센서값 비교** | ❌ 없음 | `is_sensor_value_compare` ✅ |
| **디지털 읽기** | `get_digital` (자유 포트) ✅ | ❌ 없음 (조이스틱 버튼만 있음) |
| **디지털 출력** | `toggle_led` ✅ | `set_led` (Green/Yellow/Red 고정) |
| **PWM 출력** | `digital_pwm` ✅ | `set_led_pwm` (LED PWM 전용) |
| **서보모터** | `set_servo` (자유 포트) ✅ | `set_servo` (고정 핀) ✅ |
| **버저** | `set_tone` (포트+음계+박자) | `set_buzzer` (옥타브+음+시간) |
| **스텝모터** | `set_stepper` ✅ | ❌ 없음 |
| **DC 모터** | ❌ 없음 | `set_motor` / `stop_motor` ✅ |
| **초음파** | `get_ultrasonic_value` (Trig+Echo 2핀) | `get_ultrasonic_one_pin` (단핀) ✅ |
| **소리 센서** | ❌ 없음 | `get_sound_sensor` ✅ |
| **조이스틱** | ❌ 없음 | `get_joystick_value`, `get_joystick_button` ✅ |
| **가변저항** | ❌ 없음 | `get_potentiometer` ✅ |
| **MPU-6050** | ❌ 없음 | `get_mpu_angle`, `get_mpu_temp` ✅ |
| **온습도(DHT)** | `set_temp_humi_init` + `get_temp/humi_value` ✅ | ❌ 없음 |
| **IR 리모콘** | `set_irremote_init` + `get_irremote_value` ✅ | ❌ 없음 |
| **LCD** | `set_lcd_init/print/clear` ✅ | ❌ 없음 |

> **ext**: 자유도 높음. 포트 선택 가능, 고급 주변장치(LCD/IR/DHT/스텝모터) 지원
> **nano_ext**: 나노 전용 HW에 특화. 고정 핀 센서들을 추상화해 초보자 친화적

#### B-4. ANALOG GET 구현 방식 — 핵심 차이

```js
// block_arduino_ext.js — composite key 적용 (수정 완료)
func(sprite, script) {
    let port = script.getValue('PORT', script);  // 자유 포트 선택
    Entry.hw.sendQueue.GET[`${sensorTypes.ANALOG}_${port}`] = {
        port,                                    // '2_0', '2_1', ... 독립 키
        time: now,
    };
    return Entry.hw.portData[`a${port}`];       // a0, a1, ... 읽기
}

// block_arduino_nano_ext.js — 고정키 (잠재 버그!)
func(sprite, script) {
    const port = script.getField('PORT');        // IN1/IN2/IN3 드롭다운
    Entry.hw.sendQueue.GET[Entry.ArduinoNanoExt.sensorTypes.ANALOG] = {
        port: port,                              // ← 키=2 고정! 동시 사용 시 덮어씌워짐
        time: now,
    };
    return Entry.hw.portData[`a${port}`] || 0;
}
```

> **nano_ext의 잠재 버그**: `get_sensor_value(IN1)`과 `get_sensor_value(IN3)`를 동시에 사용하면, `sendQueue.GET[2]`가 마지막 실행된 포트로 계속 덮어씌워짐
> **ext의 수정된 방식(`2_0`, `2_1`)이 오히려 더 올바른 구현**

#### B-5. params 타입 전략 및 `portData` 읽기 패턴

| 항목 | ext | nano_ext |
|---|---|---|
| 포트 입력 방식 | Block (자유 입력/다른 블록 연결 가능) | Dropdown (고정 선택지) |
| 유연성 | ✅ 높음 | ❌ 낮음 |
| 실수 방지 | ❌ 잘못된 포트 입력 가능 | ✅ 유효한 값만 선택 가능 |
| 초보자 친화성 | 낮음 | ✅ 높음 |
| `portData` 읽기 | `Entry.hw.portData['a' + port]` (null/undefined 가능) | `Entry.hw.portData['a' + port] \|\| 0` (null-safe) |

#### B-6. `is_sensor_value_compare` 블록 (nano_ext only)

```js
// block_arduino_nano_ext.js — 비교 블록 (ext에 없음)
arduino_nano_ext_is_sensor_value_compare: {
    // "%1 센서값 %2 %3" 형태
    // 센서 포트 선택 + 비교 연산자(>, <, =, ≠) + 기준값 입력
    func(sprite, script) {
        const port = script.getField('PORT');
        const operator = script.getField('OPERATOR');  // '>', '<', '=', '!='
        const compareValue = script.getNumberValue('VALUE');
        const sensorValue = Entry.hw.portData[`a${port}`] || 0;
        // 비교 연산 수행
    }
}
```

---

### C. 체리픽 권장 사항 및 최종 요약

#### `block_arduino_ext.js` → nano_ext에서 가져올 것
| 우선순위 | 항목 | 내용 |
|---|---|---|
| ⭐⭐⭐ | `portData` null-safe 읽기 | `portData[key]` → `portData[key] \|\| 0` 전환 |
| ⭐⭐ | `is_analog_compare` 블록 추가 | 센서값 비교 원스텝 블록 (nano_ext의 `is_sensor_value_compare` 참고) |

#### `block_arduino_nano_ext.js` → ext에서 가져올 것
| 우선순위 | 항목 | 내용 |
|---|---|---|
| ⭐⭐⭐ | ANALOG GET composite key | `sendQueue.GET[sensorTypes.ANALOG]` → `sendQueue.GET[sensorTypes.ANALOG + '_' + port]` |
| ⭐⭐ | ULTRASONIC composite key | `sendQueue.GET[sensorTypes.ULTRASONIC]` 도 동일 잠재 버그 (`get_ultrasonic_one_pin`) |

#### `arduinoExt.js` → nano_ext에서 가져올 것
| 우선순위 | 항목 | 내용 |
|---|---|---|
| ⭐⭐⭐ | `digitalPortTimeList` 객체화 + GET/SET prefix | 배열→객체, `GET_port`/`SET_port` 키 분리 (현재 소스에는 반영됨) |
| ⭐⭐⭐ | SET Rate Limiting + throttle | 20ms 이내 SET 중복 억제 (현재 소스에는 반영됨) |
| ⭐⭐⭐ | SET 루프백 모니터링 | `sensorData` 즉시 반영 (현재 소스에는 반영됨) |
| ⭐⭐ | `isRecentData` action 파라미터화 | GET/SET 별도 체크 로직 통합 (현재 소스에는 반영됨) |
| ⭐⭐ | `setSerialPort` 에러 핸들러 | 시리얼 오류 이벤트 처리 (현재 소스에는 반영됨) |
| ⭐ | `setZero()` 구현 | 연결 종료 시 모든 출력 0 초기화 (현재 소스에는 반영됨) |
| ⭐ | `activeSensorTimers` + 센서 만료 | 블록 미사용 센서 1초 후 자동 해제 (현재 소스에는 반영됨) |

#### `arduino_ext.ino` → nano_ext에서 가져올 것
| 우선순위 | 항목 | 내용 |
|---|---|---|
| ⭐⭐ | 단핀 초음파 지원 | `trigPin==echoPin` 처리 로직 추가 |
| ⭐ | RESET 시 상시 포트 복원 | 현재 없음 (arduino_ext는 상시 모니터링 핀 없으므로 해당 없음) |

#### 최종 요약
```
[파일 크기]
ext: 2,322줄 / nano_ext: 1,826줄 (ext가 더 많음 — 드롭다운 목록 객체 때문)

[기능 차이]
ext: 자유도 높음, 포트 직접 지정, LCD/IR/DHT/스텝모터 등 고급 주변장치
nano_ext: 나노 전용 HW 특화, MPU/모터/소리/조이스틱 등 나노 실드 최적화

[버그 현황]
ext: DIGITAL/ANALOG composite key 수정 완료 ✅
nano_ext: ANALOG/ULTRASONIC composite key 미적용 — 잠재 버그 존재 ⚠️

[체리픽 방향]
ext → nano_ext: portData null-safe 읽기
nano_ext → ext: 센서값 비교 블록(is_analog_compare) 추가
nano_ext 자체 수정: ANALOG composite key 적용 필요
```
