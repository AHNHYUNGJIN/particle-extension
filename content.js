(function () {
  let canvas = null;
  let ctx = null;
  let particles = [];
  let mouse = { x: 0, y: 0, lastX: 0, lastY: 0, active: false };
  let animationFrameId = null;

  // 확장 프로그램 설정 상태
  let settings = {
    enabled: true,
    type: 'sparkle',
    color: '#a855f7',
    count: 50,
    size: 6,
    speed: 5
  };

  // 무지개 색상용 변수
  let hue = 0;

  // 초기 설정 읽어오기 및 동작 개시
  chrome.storage.local.get(settings, (data) => {
    Object.assign(settings, data);
    if (settings.enabled) {
      initCanvas();
    }
  });

  // 설정 실시간 변경 감지
  chrome.storage.onChanged.addListener((changes) => {
    let needsReinit = false;
    for (let key in changes) {
      settings[key] = changes[key].newValue;
      if (key === 'enabled') {
        needsReinit = true;
      }
    }
    if (needsReinit) {
      if (settings.enabled) {
        initCanvas();
      } else {
        destroyCanvas();
      }
    }
  });

  // Canvas 생성 및 이벤트 바인딩
  function initCanvas() {
    if (canvas) return;

    canvas = document.createElement('canvas');
    canvas.id = 'sparkle-page-canvas';
    // 웹사이트 스타일 충돌 방지 및 포인터 이벤트 통과 설정
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '2147483647';
    canvas.style.margin = '0';
    canvas.style.padding = '0';
    canvas.style.border = 'none';
    canvas.style.background = 'transparent';

    document.documentElement.appendChild(canvas);
    ctx = canvas.getContext('2d');

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseout', handleMouseOut);

    // 반딧불이 효과인 경우 초기에 바로 파티클을 흩뿌려줌
    if (settings.type === 'firefly') {
      createInitialFireflies();
    }

    startLoop();
  }

  // Canvas 삭제 및 이벤트 언바인딩
  function destroyCanvas() {
    stopLoop();
    window.removeEventListener('resize', resizeCanvas);
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mouseout', handleMouseOut);

    if (canvas && canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    canvas = null;
    ctx = null;
    particles = [];
  }

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  // 마우스 이동 처리
  function handleMouseMove(e) {
    mouse.lastX = mouse.x;
    mouse.lastY = mouse.y;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;

    if (!settings.enabled) return;

    // 움직임 강도 계산
    const dist = Math.hypot(mouse.x - mouse.lastX, mouse.y - mouse.lastY);
    
    // 마우스가 이동할 때 파티클 생성
    if (settings.type !== 'firefly' && dist > 2) {
      const spawnCount = Math.min(Math.ceil(dist / 5), 4);
      for (let i = 0; i < spawnCount; i++) {
        // 보간 처리를 통해 마우스 궤적을 채워줌
        const ratio = i / spawnCount;
        const x = mouse.lastX + (mouse.x - mouse.lastX) * ratio;
        const y = mouse.lastY + (mouse.y - mouse.lastY) * ratio;
        
        if (particles.length < settings.count * 3) {
          particles.push(new Particle(x, y, 'move'));
        }
      }
    }
  }

  // 마우스 클릭 시 폭발 효과
  function handleMouseDown(e) {
    if (!settings.enabled || settings.type === 'firefly') return;
    
    // 클릭 시 일시적으로 대량의 파티클 생성
    const burstCount = settings.type === 'heart' ? 25 : 15;
    for (let i = 0; i < burstCount; i++) {
      particles.push(new Particle(e.clientX, e.clientY, 'click'));
    }
  }

  function handleMouseOut() {
    mouse.active = false;
  }

  // 반딧불이 이펙트 초기화
  function createInitialFireflies() {
    const count = settings.count;
    for (let i = 0; i < count; i++) {
      const x = Math.random() * window.innerWidth;
      const y = Math.random() * window.innerHeight;
      particles.push(new Particle(x, y, 'static'));
    }
  }

  // 색상 헬퍼 함수
  function getParticleColor() {
    if (settings.color === 'rainbow') {
      return `hsl(${hue}, 85%, 65%)`;
    }
    return settings.color;
  }

  // 파티클 생성자/클래스
  class Particle {
    constructor(x, y, triggerType = 'move') {
      this.x = x;
      this.y = y;
      this.triggerType = triggerType;
      
      this.size = (Math.random() * 0.6 + 0.4) * settings.size;
      this.color = getParticleColor();
      
      const speedFactor = settings.speed * 0.4;
      
      // 수명 설정
      this.maxLife = 60 + Math.random() * 40;
      this.life = this.maxLife;
      this.alpha = 1;

      // 파티클 타입 및 유도 방식에 따른 움직임 설계
      if (settings.type === 'sparkle') {
        // 불꽃: 아래로 떨어지며 흩어짐
        const angle = Math.random() * Math.PI * 2;
        const velocity = (Math.random() * 2 + 0.5) * speedFactor;
        this.vx = Math.cos(angle) * velocity;
        this.vy = Math.sin(angle) * velocity - (triggerType === 'click' ? 2 : 0.5);
        this.gravity = 0.08 * (settings.speed / 5);
        this.decay = 0.015 + Math.random() * 0.01;
        this.angle = Math.random() * Math.PI * 2;
        this.spin = (Math.random() - 0.5) * 0.1;
      } 
      else if (settings.type === 'bubble') {
        // 버블: 좌우 흔들리며 상승
        this.vx = (Math.random() - 0.5) * 1 * speedFactor;
        this.vy = -(Math.random() * 1.5 + 0.5) * speedFactor;
        this.wobbleSpeed = Math.random() * 0.05 + 0.02;
        this.wobbleDistance = Math.random() * 2 + 1;
        this.wobbleAngle = Math.random() * Math.PI * 2;
        this.decay = 0.01 + Math.random() * 0.01;
      } 
      else if (settings.type === 'heart') {
        // 하트: 폭발하듯 사방으로
        const angle = Math.random() * Math.PI * 2;
        const velocity = (triggerType === 'click' ? (Math.random() * 4 + 1.5) : (Math.random() * 1.8 + 0.6)) * speedFactor;
        this.vx = Math.cos(angle) * velocity;
        this.vy = Math.sin(angle) * velocity;
        this.decay = 0.012 + Math.random() * 0.008;
        this.angle = Math.random() * 0.2 - 0.1; // 살짝 비뚤어지게
        this.spin = (Math.random() - 0.5) * 0.02;
      } 
      else if (settings.type === 'firefly') {
        // 반딧불이: 화면에 부유하며 마우스 회피
        this.vx = (Math.random() - 0.5) * 0.8 * speedFactor;
        this.vy = (Math.random() - 0.5) * 0.8 * speedFactor;
        this.decay = 0; // 사라지지 않음
        this.targetAlpha = Math.random() * 0.6 + 0.4;
        this.alpha = 0; // 부드럽게 페이드인
      } 
      else if (settings.type === 'grid') {
        // 사이버 격자
        const angle = Math.random() * Math.PI * 2;
        const velocity = (triggerType === 'click' ? (Math.random() * 3 + 1) : (Math.random() * 1.2 + 0.3)) * speedFactor;
        this.vx = Math.cos(angle) * velocity;
        this.vy = Math.sin(angle) * velocity;
        this.decay = 0.015 + Math.random() * 0.01;
      }
    }

    update() {
      const speedFactor = settings.speed * 0.4;

      if (settings.type === 'sparkle') {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += this.gravity; // 중력 적용
        this.vx *= 0.98; // 공기 저항
        this.angle += this.spin;
        this.alpha -= this.decay;
      } 
      else if (settings.type === 'bubble') {
        this.wobbleAngle += this.wobbleSpeed;
        this.x += this.vx + Math.sin(this.wobbleAngle) * this.wobbleDistance * 0.1;
        this.y += this.vy;
        this.alpha -= this.decay;
      } 
      else if (settings.type === 'heart') {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.97;
        this.vy *= 0.97;
        this.angle += this.spin;
        this.alpha -= this.decay;
      } 
      else if (settings.type === 'firefly') {
        // 부유
        this.x += this.vx;
        this.y += this.vy;

        // 벽 충돌 방지 및 튕기기
        if (this.x < 0 || this.x > window.innerWidth) this.vx *= -1;
        if (this.y < 0 || this.y > window.innerHeight) this.vy *= -1;

        // 마우스 회피 (척력)
        if (mouse.active) {
          const dx = this.x - mouse.x;
          const dy = this.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          const avoidRadius = 120;
          
          if (dist < avoidRadius) {
            const force = (avoidRadius - dist) / avoidRadius;
            const angle = Math.atan2(dy, dx);
            // 마우스로부터 도망치는 벡터 가속도 추가
            this.vx += Math.cos(angle) * force * 0.5 * speedFactor;
            this.vy += Math.sin(angle) * force * 0.5 * speedFactor;
          }
        }

        // 속도 제한
        const speed = Math.hypot(this.vx, this.vy);
        const maxSpeed = 2.5 * speedFactor;
        if (speed > maxSpeed) {
          this.vx = (this.vx / speed) * maxSpeed;
          this.vy = (this.vy / speed) * maxSpeed;
        }

        // 부드럽게 감속 (마우스 밀림 후 원상태 회복용)
        this.vx *= 0.95;
        this.vy *= 0.95;
        // 최소 속도 보장
        if (Math.abs(this.vx) < 0.1) this.vx = (Math.random() - 0.5) * 0.5;
        if (Math.abs(this.vy) < 0.1) this.vy = (Math.random() - 0.5) * 0.5;

        // 투명도 반짝임 애니메이션
        if (this.alpha < this.targetAlpha) {
          this.alpha += 0.02;
        } else {
          // 가끔씩 투명도 타겟을 변경하여 반짝이는 효과
          if (Math.random() < 0.01) {
            this.targetAlpha = Math.random() * 0.8 + 0.2;
          }
          this.alpha += (this.targetAlpha - this.alpha) * 0.05;
        }
      } 
      else if (settings.type === 'grid') {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.96;
        this.vy *= 0.96;
        this.alpha -= this.decay;
      }
    }

    draw() {
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.alpha);
      ctx.fillStyle = this.color;
      ctx.strokeStyle = this.color;
      ctx.shadowColor = this.color;
      
      // 네온 글로우 효과 설정
      ctx.shadowBlur = settings.type === 'grid' ? 0 : this.size * 1.5;

      if (settings.type === 'sparkle') {
        // 별 모양 그리기 (4포인트 스타)
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          ctx.lineTo(0, -this.size);
          ctx.rotate(Math.PI / 2);
          ctx.lineTo(0, -this.size * 0.25);
          ctx.rotate(Math.PI / 2);
        }
        ctx.closePath();
        ctx.fill();
      } 
      else if (settings.type === 'bubble') {
        // 비어있는 비눗방울 원
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        
        // 맺힌 반사 하이라이트 (원 내부 작은 점)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.arc(this.x - this.size * 0.3, this.y - this.size * 0.3, this.size * 0.15, 0, Math.PI * 2);
        ctx.fill();
      } 
      else if (settings.type === 'heart') {
        // 하트 모양 그리기
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.beginPath();
        const s = this.size * 1.2;
        ctx.moveTo(0, -s * 0.3);
        ctx.bezierCurveTo(-s * 0.5, -s * 0.8, -s * 1.1, -s * 0.5, -s * 1.1, 0);
        ctx.bezierCurveTo(-s * 1.1, s * 0.55, -s * 0.45, s * 0.9, 0, s * 1.3);
        ctx.bezierCurveTo(s * 0.45, s * 0.9, s * 1.1, s * 0.55, s * 1.1, 0);
        ctx.bezierCurveTo(s * 1.1, -s * 0.5, s * 0.5, -s * 0.8, 0, -s * 0.3);
        ctx.closePath();
        ctx.fill();
      } 
      else if (settings.type === 'firefly') {
        // 반짝이는 빛 원
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
      } 
      else if (settings.type === 'grid') {
        // 그리드 노드 그리기
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // 사이버 격자 전용 선 연결 그리기
  function drawGridConnections() {
    const maxDist = 90;
    const len = particles.length;
    for (let i = 0; i < len; i++) {
      for (let j = i + 1; j < len; j++) {
        const p1 = particles[i];
        const p2 = particles[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const dist = Math.hypot(dx, dy);

        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * Math.min(p1.alpha, p2.alpha) * 0.4;
          ctx.save();
          ctx.strokeStyle = p1.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  // 메인 애니메이션 루프
  function startLoop() {
    function loop() {
      if (!ctx || !canvas) return;

      // 화면 지우기 (투명도 유지)
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 무지개 색상 그라데이션 변화
      if (settings.color === 'rainbow') {
        hue = (hue + 1) % 360;
      }

      // 반딧불이 개수 동적 유지
      if (settings.type === 'firefly' && particles.length !== settings.count) {
        if (particles.length < settings.count) {
          const diff = settings.count - particles.length;
          for (let i = 0; i < diff; i++) {
            const x = Math.random() * window.innerWidth;
            const y = Math.random() * window.innerHeight;
            particles.push(new Particle(x, y, 'static'));
          }
        } else {
          particles.splice(settings.count);
        }
      }

      // 파티클 업데이트 및 렌더링
      particles = particles.filter(p => {
        p.update();
        if (p.alpha <= 0 && settings.type !== 'firefly') {
          return false; // 투명해진 일반 파티클 제거
        }
        p.draw();
        return true;
      });

      // 사이버 격자인 경우 노드 간 연결 선 그리기
      if (settings.type === 'grid') {
        drawGridConnections();
      }

      animationFrameId = requestAnimationFrame(loop);
    }
    loop();
  }

  function stopLoop() {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }
})();
