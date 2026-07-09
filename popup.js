// 기본 설정 값
const DEFAULT_SETTINGS = {
  enabled: true,
  type: 'sparkle',
  color: '#a855f7',
  count: 50,
  size: 6,
  speed: 5
};

document.addEventListener('DOMContentLoaded', () => {
  // DOM 요소 참조
  const enableSwitch = document.getElementById('enable-effect');
  const particleTypeSelect = document.getElementById('particle-type');
  const colorPicker = document.getElementById('particle-color');
  const countSlider = document.getElementById('particle-count');
  const sizeSlider = document.getElementById('particle-size');
  const speedSlider = document.getElementById('particle-speed');

  const countVal = document.getElementById('count-val');
  const sizeVal = document.getElementById('size-val');
  const speedVal = document.getElementById('speed-val');
  const presetBtns = document.querySelectorAll('.preset-btn');

  // 설정 로드 및 적용
  chrome.storage.local.get(DEFAULT_SETTINGS, (settings) => {
    enableSwitch.checked = settings.enabled;
    particleTypeSelect.value = settings.type;
    
    if (settings.color === 'rainbow') {
      setActivePreset(document.querySelector('[data-color="rainbow"]'));
    } else {
      colorPicker.value = settings.color;
      const matchedPreset = document.querySelector(`[data-color="${settings.color}"]`);
      if (matchedPreset) {
        setActivePreset(matchedPreset);
      } else {
        // 프리셋에 없는 개별 지정 컬러인 경우
        clearActivePresets();
      }
    }
    
    countSlider.value = settings.count;
    sizeSlider.value = settings.size;
    speedSlider.value = settings.speed;

    // 표시 값 갱신
    updateDisplayValues();
    updateThemeColor(settings.color);
  });

  // 이벤트 리스너 추가
  enableSwitch.addEventListener('change', saveSettings);
  particleTypeSelect.addEventListener('change', saveSettings);
  
  colorPicker.addEventListener('input', (e) => {
    clearActivePresets();
    updateThemeColor(e.target.value);
    saveSettings();
  });

  countSlider.addEventListener('input', () => {
    countVal.textContent = countSlider.value;
    saveSettings();
  });

  sizeSlider.addEventListener('input', () => {
    sizeVal.textContent = sizeSlider.value + 'px';
    saveSettings();
  });

  speedSlider.addEventListener('input', () => {
    speedVal.textContent = speedSlider.value;
    saveSettings();
  });

  // 프리셋 버튼 리스너
  presetBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      setActivePreset(e.target);
      const color = e.target.getAttribute('data-color');
      if (color !== 'rainbow') {
        colorPicker.value = color;
      }
      updateThemeColor(color);
      saveSettings();
    });
  });

  // 화면 값 표시 업데이트 함수
  function updateDisplayValues() {
    countVal.textContent = countSlider.value;
    sizeVal.textContent = sizeSlider.value + 'px';
    speedVal.textContent = speedSlider.value;
  }

  // 프리셋 버튼 활성화 처리
  function setActivePreset(targetBtn) {
    clearActivePresets();
    targetBtn.classList.add('active');
  }

  function clearActivePresets() {
    presetBtns.forEach(btn => btn.classList.remove('active'));
  }

  // 테마 UI 색상 업데이트 (네온 효과)
  function updateThemeColor(color) {
    const root = document.documentElement;
    if (color === 'rainbow') {
      root.style.setProperty('--accent-color', '#ec4899'); // 핑크를 메인 액센트로
      root.style.setProperty('--accent-glow', 'rgba(236, 72, 153, 0.4)');
    } else {
      root.style.setProperty('--accent-color', color);
      // hex 색상 코드에 투명도 40% (Hex 66) 추가하여 글로우 색상 지정
      root.style.setProperty('--accent-glow', color + '66');
    }
  }

  // 설정을 저장하는 함수
  function saveSettings() {
    const activePreset = document.querySelector('.preset-btn.active');
    let color = colorPicker.value;
    
    if (activePreset && activePreset.getAttribute('data-color') === 'rainbow') {
      color = 'rainbow';
    }

    const settings = {
      enabled: enableSwitch.checked,
      type: particleTypeSelect.value,
      color: color,
      count: parseInt(countSlider.value, 10),
      size: parseInt(sizeSlider.value, 10),
      speed: parseInt(speedSlider.value, 10)
    };

    chrome.storage.local.set(settings);
  }
});
