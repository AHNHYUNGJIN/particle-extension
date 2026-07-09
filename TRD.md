# 📄 기술 설계서 (Technical Requirement Document - TRD)

## 1. 시스템 구조 및 흐름 (Architecture)

본 확장 프로그램은 Chrome Extension Manifest V3 표준을 따르며, 크게 **설정 영역(Popup UI)**과 **실행 영역(Content Script)**의 독립된 스레드로 작동합니다. 두 영역 간의 데이터 상태 공유 및 설정 동기화는 Chrome의 로컬 스토리지 엔진(`chrome.storage.local`)을 매개체로 수행됩니다.

```mermaid
graph TD
    User([사용자]) -->|설정 변경| Popup[popup.js]
    Popup -->|설정 저장| Storage[(chrome.storage.local)]
    Storage -->|상태 감지 변경| Content[content.js]
    Content -->|HTML5 Canvas 렌더링| Overlay[웹페이지 Overlay Canvas]
    User -->|마우스 무브 및 클릭| Overlay
```

---

## 2. 기술 스택 (Technology Stack)
- **개발 표준**: Chrome Extension Manifest V3
- **사용 언어**: Vanilla HTML5, Vanilla CSS3 (Custom Properties 적용), Vanilla JavaScript (ES6+)
- **그래픽 엔진**: HTML5 2D Canvas API
- **설정 보관**: Chrome Storage Local API

---

## 3. 세부 컴포넌트 설계

### 3.1 `manifest.json` (메타데이터 및 권한 설정)
- **Manifest Version**: 3
- **Permissions**: `["storage"]`만 요청하여 개인정보 권한 요청을 최소화하고 스토어 심사 시간을 단축합니다.
- **Content Scripts**: 모든 웹사이트(`<all_urls>`)에서 로드되도록 정하며, 페이지 로드 후 유휴 상태일 때(`document_idle`) 인젝션하여 웹사이트 본래의 로딩 속도를 방해하지 않습니다.

### 3.2 `popup.html / css / js` (설정 제어판)
- **Popup 크기**: 가로 `320px` 고정으로 구성하여 크롬 툴바에 컴팩트하게 탑재됩니다.
- **Glassmorphism UI**: CSS의 `backdrop-filter: blur(10px)`와 세련된 그라데이션 보더를 활용해 투명 유리를 얹은 듯한 프리미엄 다크 테마를 제공합니다.
- **설정 동기화**: 팝업이 켜질 때 `chrome.storage.local.get`을 통해 기존 설정을 복구하고, 조작이 가해질 때마다 `chrome.storage.local.set`을 호출해 저장합니다.
- **테마 바인딩**: 사용자가 선택한 파티클 색상(예: 초록)에 따라 팝업창 내부의 CSS `--accent-color` 변수가 실시간 변경되어 UI의 시각적 통일성을 유지합니다.

### 3.3 `content.js` (실제 렌더러 엔진)
- **Overlay Canvas**: 
  - `document.documentElement` 하단에 `<canvas>`를 동적으로 삽입합니다.
  - 브라우저 레이아웃을 해치지 않기 위해 아래 스타일 속성을 강제합니다.
    ```css
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    pointer-events: none; z-index: 2147483647; background: transparent;
    ```
- **실시간 반응**: `chrome.storage.onChanged` 이벤트 리스너를 바인딩하여 팝업 설정이 변경되는 즉시 렌더러 루프가 동적으로 재생되거나 정지되고 설정 매개변수가 실시간 갱신됩니다.

---

## 4. 물리 및 그래픽 연산 알고리즘

### 4.1 파티클의 상태 관리
각 파티클은 개별 인스턴스(`Particle` 클래스)로 관리되며, 매 프레임마다 다음과 같은 좌표 계산을 거칩니다.
- **기본 가속도/속도 모델**:
  $$\vec{x}_{t+1} = \vec{x}_t + \vec{v}_t$$
- **중력 및 공기 저항 (마법 불꽃 모드)**:
  $$v_{x, t+1} = v_{x, t} \times 0.98$$
  $$v_{y, t+1} = (v_{y, t} + g) \times 0.98$$
  *(단, $g$는 속도 설정값에 비례하는 중력 상수)*
- **사인 흔들림 수식 (네온 방울 모드)**:
  비눗방울이 부드럽게 지그재그로 떠오르도록 삼각함수 파동을 속도에 더합니다.
  $$x_{t+1} = x_t + v_{x, t} + \sin(\theta) \times A$$
  *(단, $\theta$는 wobbleSpeed로 계속 누적되는 각도, $A$는 좌우 흔들림 진폭)*

### 4.2 하트(Heart) 렌더링 수식
HTML5 Canvas 2D 컨텍스트 상에 Bezier 커브 4개를 사용해 하트 모양의 매끄러운 곡선 패스를 그립니다.
```javascript
ctx.moveTo(0, -s * 0.3);
ctx.bezierCurveTo(-s * 0.5, -s * 0.8, -s * 1.1, -s * 0.5, -s * 1.1, 0);
ctx.bezierCurveTo(-s * 1.1, s * 0.55, -s * 0.45, s * 0.9, 0, s * 1.3);
ctx.bezierCurveTo(s * 0.45, s * 0.9, s * 1.1, s * 0.55, s * 1.1, 0);
ctx.bezierCurveTo(s * 1.1, -s * 0.5, s * 0.5, -s * 0.8, 0, -s * 0.3);
```

### 4.3 반딧불이(Fireflies)의 마우스 척력(避) 알고리즘
마우스가 반딧불이 무리에 다가갈 때 물리적인 힘으로 반딧불이를 밀쳐내는 척력 벡터 연산입니다.
1. 마우스 좌표 $(mx, my)$와 반딧불이 좌표 $(px, py)$ 사이의 유클리드 거리 $d$를 구합니다.
   $$d = \sqrt{(px - mx)^2 + (py - my)^2}$$
2. 밀어내는 반경 임계값(예: $120px$) 이내에 들어온 경우, 척력 강도 $f$를 계산합니다.
   $$f = \frac{120 - d}{120}$$
3. 반발 가속도를 속도 벡터에 누적하여 마우스 바깥 방향으로 도망치게 합니다.
   $$v_{x} \leftarrow v_{x} + \cos(\phi) \times f \times S_{factor}$$
   $$v_{y} \leftarrow v_{y} + \sin(\phi) \times f \times S_{factor}$$
   *(단, $\phi = \text{atan2}(py - my, px - mx)$)*

### 4.4 사이버 격자(Cyber Grid) 연결망 구축
파티클 간의 연결 거리를 비교하여 얇은 빛의 와이어 프레임을 그리는 2차 탐색을 수행합니다. 성능 저하를 방지하기 위해 최대 거리($90px$)를 초과하는 노드는 루프 연산 중 빠르게 제외하며, 파티클 인스턴스의 잔존 투명도($\alpha$)를 선의 투명도에 곱하여 부드러운 페이드아웃 효과를 보장합니다.
- 복잡도: 최대 입자 수 $N \le 150$ 수준으로 조절하여 브라우저 CPU 병목을 사전 예방합니다.

---

## 5. 최적화 및 안정성 고려사항
- **가비지 컬렉션(GC) 예방**: 수명(life)이 소멸하여 투명도(alpha)가 0 이하가 된 파티클은 `Array.prototype.filter()`를 거쳐 매 루프 프레임마다 배열에서 완벽하게 탈락시킵니다.
- **Debounced Window Resize**: 브라우저 창 크기가 조절될 때 캔버스 해상도도 동적으로 재조정되며, 화면 비율이 깨지지 않도록 즉시 조절하되 연산을 최소화했습니다.
- **성능 경고 차단**: 윈도우 스레드 점유 문제를 회피하기 위해 `requestAnimationFrame` 스케줄러 내에서만 그리기를 수행합니다.
