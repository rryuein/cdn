/* 鼠标跟随烟花 —— 独立模块，不拦截任何页面交互 */
(function (global) {
  'use strict';

  const DEFAULTS = {
    zIndex: 9999,          // 层级，需高于页面内容；如有超高层弹窗可调大
    maxParticles: 900,     // 粒子上限，防止卡顿
    trailFade: 0.16,       // 拖尾衰减，越小拖尾越长
    idleDelay: 1600,       // 鼠标静止多久后自动放烟花(ms)
    autoInterval: 2000,    // 自动烟花间隔(ms)
    autoExplode: true,
    clickExplode: true,
    blend: 'source-over',      // 深色背景用 lighter；浅色背景建议 'source-over'
    particleScale: 1,
    maxDpr: 2              // 限制像素比，防高分屏卡顿
  };

  function createFireworks(options) {
    const opt = Object.assign({}, DEFAULTS, options || {});

    /* ---------- 1. 创建画布 ---------- */
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'width:100%',
      'height:100%',
      'pointer-events:none',   // ★ 核心：点击完全穿透到页面
      'z-index:' + opt.zIndex,
      'display:block',
      'background:transparent'
    ].join(';');
    (document.body || document.documentElement).appendChild(canvas);

    const ctx = canvas.getContext('2d', { alpha: true }); // alpha 必须为 true

    let W = 0, H = 0, DPR = 1;

    function resize() {
      DPR = Math.min(global.devicePixelRatio || 1, opt.maxDpr);
      W = canvas.clientWidth || global.innerWidth;
      H = canvas.clientHeight || global.innerHeight;
      canvas.width  = Math.max(1, Math.floor(W * DPR));
      canvas.height = Math.max(1, Math.floor(H * DPR));
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    global.addEventListener('resize', resize);

    /* ---------- 2. 粒子 ---------- */
    class Particle {
      constructor(x, y, cfg) {
        cfg = cfg || {};
        this.x = x; this.y = y;
        this.px = x; this.py = y;

        const angle = cfg.angle !== undefined ? cfg.angle : Math.random() * Math.PI * 2;
        const speed = cfg.speed !== undefined ? cfg.speed : Math.random() * 4 + 1;

        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;

        this.gravity  = cfg.gravity  !== undefined ? cfg.gravity  : 0.05;
        this.friction = cfg.friction !== undefined ? cfg.friction : 0.97;
        this.decay    = cfg.decay    !== undefined ? cfg.decay    : 0.012 + Math.random() * 0.012;
        this.size     = (cfg.size    !== undefined ? cfg.size     : 1.2 + Math.random() * 1.8) * opt.particleScale;
        this.hue      = cfg.hue      !== undefined ? cfg.hue      : Math.random() * 360;
        this.hueSpeed = cfg.hueSpeed !== undefined ? cfg.hueSpeed : (Math.random() - 0.5) * 1.5;
        this.life = 1;
      }

      update() {
        this.px = this.x;
        this.py = this.y;
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.vy += this.gravity;
        this.x += this.vx;
        this.y += this.vy;
        this.hue += this.hueSpeed;
        this.life -= this.decay;
      }

      draw(g) {
        const a = this.life > 0 ? this.life : 0;
        const hue = ((this.hue % 360) + 360) % 360;
        const r = Math.max(0.3, this.size * (0.35 + 0.65 * a));
        const dx = this.x - this.px;
        const dy = this.y - this.py;

        if (dx * dx + dy * dy > 0.36) {
          g.strokeStyle = 'hsla(' + (hue | 0) + ',100%,62%,' + a + ')';
          g.lineWidth = r;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(this.px, this.py);
          g.lineTo(this.x, this.y);
          g.stroke();
        } else {
          g.fillStyle = 'hsla(' + (hue | 0) + ',100%,62%,' + a + ')';
          g.beginPath();
          g.arc(this.x, this.y, r * 0.5, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    /* ---------- 3. 状态 ---------- */
    const particles = [];
    const mouse = { x: 0, y: 0, active: false };
    let lastSpawnX = 0, lastSpawnY = 0;
    let hueCursor = Math.random() * 360;
    let lastInteraction = performance.now();
    let lastAuto = 0;
    let running = true;
    let rafId = 0;

    /* ---------- 4. 生成：鼠标拖尾 ---------- */
    function spawnTrail(x, y, dx, dy, dist) {
      const backAngle = Math.atan2(dy, dx) + Math.PI;
      hueCursor = (hueCursor + dist * 0.6) % 360;

      const count = Math.min(5, 1 + Math.floor(dist / 6));
      const baseSpeed = Math.min(dist * 0.12, 5);

      for (let i = 0; i < count; i++) {
        if (particles.length >= opt.maxParticles) break;
        particles.push(new Particle(
          x + (Math.random() - 0.5) * 10,
          y + (Math.random() - 0.5) * 10,
          {
            angle: backAngle + (Math.random() - 0.5) * 1.6,
            speed: baseSpeed * Math.random() + Math.random() * 0.8,
            gravity: 0.015,
            friction: 0.94,
            decay: 0.018 + Math.random() * 0.02,
            size: 1 + Math.random() * 2,
            hue: hueCursor + (Math.random() - 0.5) * 50,
            hueSpeed: (Math.random() - 0.5) * 2
          }
        ));
      }
    }

    /* ---------- 5. 生成：爆炸 ---------- */
    function explode(x, y, power) {
      power = power || 1;
      const count = Math.floor(60 * power);
      const baseHue = Math.random() * 360;
      const isRing = Math.random() < 0.45;

      for (let i = 0; i < count; i++) {
        if (particles.length >= opt.maxParticles) break;
        const angle = isRing
          ? (i / count) * Math.PI * 2 + Math.random() * 0.08
          : Math.random() * Math.PI * 2;
        const speed = (isRing ? 3.5 + Math.random() * 1.2 : Math.random() * 6 + 0.5) * power;

        particles.push(new Particle(x, y, {
          angle: angle,
          speed: speed,
          gravity: 0.045,
          friction: 0.965,
          decay: 0.01 + Math.random() * 0.012,
          size: 1.2 + Math.random() * 1.8,
          hue: baseHue + (Math.random() - 0.5) * 40,
          hueSpeed: (Math.random() - 0.5) * 1.2
        }));
      }

      // 中心闪光
      for (let i = 0; i < 10; i++) {
        if (particles.length >= opt.maxParticles) break;
        particles.push(new Particle(x, y, {
          angle: Math.random() * Math.PI * 2,
          speed: Math.random() * 1.5,
          gravity: 0.01,
          friction: 0.9,
          decay: 0.06,
          size: 3 + Math.random() * 3,
          hue: baseHue,
          hueSpeed: 0
        }));
      }
    }

    /* ---------- 6. 事件：挂在 window 上，捕获阶段 ---------- */
    function onMove(e) {
      if (!mouse.active) {
        mouse.active = true;
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      lastInteraction = performance.now();
    }

    function onDown(e) {
      // 只响应主按钮（鼠标左键 / 触摸）
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      lastInteraction = performance.now();
      if (opt.clickExplode) explode(e.clientX, e.clientY, 1);
    }

    // passive: 不阻塞滚动；capture: 即使页面元素 stopPropagation 也能收到
    global.addEventListener('pointermove', onMove, { passive: true });
    global.addEventListener('pointerdown', onDown, { passive: true, capture: true });

    /* ---------- 7. 主循环 ---------- */
    function frame(now) {
      if (!running) return;
      rafId = requestAnimationFrame(frame);

      // ★ 关键：用 destination-out 擦除残影，保持 canvas 透明，不遮挡网页
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,' + opt.trailFade + ')';
      ctx.fillRect(0, 0, W, H);

      // 鼠标移动 → 拖尾粒子
      if (mouse.active) {
        const dx = mouse.x - lastSpawnX;
        const dy = mouse.y - lastSpawnY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          spawnTrail(mouse.x, mouse.y, dx, dy, dist);
          lastSpawnX = mouse.x;
          lastSpawnY = mouse.y;
        }
      }

      // 闲置自动放烟花
      if (opt.autoExplode && now - lastInteraction > opt.idleDelay && now - lastAuto > opt.autoInterval) {
        lastAuto = now;
        explode(
          W * (0.15 + Math.random() * 0.7),
          H * (0.12 + Math.random() * 0.5),
          0.85
        );
      }

      // 更新 + 绘制粒子
      ctx.globalCompositeOperation = opt.blend;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        if (p.life <= 0 || p.y > H + 120 || p.x < -120 || p.x > W + 120) {
          particles[i] = particles[particles.length - 1];
          particles.pop();
          continue;
        }
        p.draw(ctx);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    rafId = requestAnimationFrame(frame);

    /* ---------- 8. 省电：页面不可见时暂停 ---------- */
    function pause() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    }
    function resume() {
      if (running) return;
      running = true;
      lastInteraction = performance.now();
      rafId = requestAnimationFrame(frame);
    }
    function onVisibility() {
      if (document.hidden) pause(); else resume();
    }
    document.addEventListener('visibilitychange', onVisibility);

    /* ---------- 9. 对外 API ---------- */
    return {
      explode: explode,
      pause: pause,
      resume: resume,
      setOptions: function (o) { Object.assign(opt, o); },
      destroy: function () {
        running = false;
        cancelAnimationFrame(rafId);
        global.removeEventListener('resize', resize);
        global.removeEventListener('pointermove', onMove);
        global.removeEventListener('pointerdown', onDown, true);
        document.removeEventListener('visibilitychange', onVisibility);
        canvas.remove();
      }
    };
  }

  global.createFireworks = createFireworks;
})(window);
document.addEventListener('DOMContentLoaded', function () {
var fw = createFireworks({
});
});