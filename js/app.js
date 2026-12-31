/* =========================================================
   Светочке — 2027
   Editorial Mobile Greeting Card Engine
   ========================================================= */

(() => {
  'use strict';

  /* -------------------------------------------------------
     1. STATE & DOM REFERENCES
     ------------------------------------------------------- */
  const state = {
    currentScene: 0,
    totalScenes: 5,
    soundEnabled: false,
    soundManuallyToggled: false,
    frostInitialized: false,
    frostCleared: false,
    finaleFireworksActive: false,
    yearAnimated: false
  };

  const scenes = Array.from(document.querySelectorAll('.scene'));
  const progressSegs = Array.from(document.querySelectorAll('.progress-seg'));
  const backBtn = document.getElementById('backBtn');
  const hudStep = document.getElementById('hudStep');
  const soundBtn = document.getElementById('soundBtn');
  const soundState = document.getElementById('soundState');
  const bgMusic = document.getElementById('bgMusic');

  const snowCanvas = document.getElementById('snowCanvas');
  const snowCtx = snowCanvas.getContext('2d');
  const fwCanvas = document.getElementById('fireworksCanvas');
  const fwCtx = fwCanvas.getContext('2d');

  function vibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  /* -------------------------------------------------------
     2. LOVE CRIME AUDIO ENGINE (Trimmed from 2:49, iOS-Safe)
     ------------------------------------------------------- */
  class SoundtrackController {
    constructor(audioEl) {
      this.audio = audioEl;
      this.targetVolume = 0.78;
      this.fadeRaf = null;
      this.isPlaying = false;
      this.isPreviewingHold = false;

      this.audio.volume = 0;

      this.audio.addEventListener('timeupdate', () => {
        if (!this.isPlaying || this.isPreviewingHold || !this.audio.duration) return;
        const remaining = this.audio.duration - this.audio.currentTime;
        if (remaining < 2.2 && remaining > 0) {
          this.audio.volume = Math.max(0.02, this.targetVolume * (remaining / 2.2));
        } else if (this.audio.currentTime < 1.4 && !this.fadeRaf) {
          this.audio.volume = Math.min(this.targetVolume, this.targetVolume * (this.audio.currentTime / 1.4));
        }
      });
    }

    cancelFade() {
      if (this.fadeRaf) {
        cancelAnimationFrame(this.fadeRaf);
        this.fadeRaf = null;
      }
    }

    fadeTo(targetVol, durationMs = 1200, onDone = null) {
      this.cancelFade();
      const startVol = this.audio.volume;
      const startTime = performance.now();

      const step = (now) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        try {
          this.audio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));
        } catch (_) {}

        if (t < 1) {
          this.fadeRaf = requestAnimationFrame(step);
        } else {
          this.fadeRaf = null;
          if (onDone) onDone();
        }
      };
      this.fadeRaf = requestAnimationFrame(step);
    }

    startOnGesture(previewMode = false) {
      this.cancelFade();
      this.isPreviewingHold = previewMode;

      if (this.audio.paused) {
        this.audio.volume = previewMode ? 0.08 : 0.02;
        const playPromise = this.audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.then(() => {
            this.isPlaying = true;
            if (!previewMode) {
              updateSoundUI(true);
              this.fadeTo(this.targetVolume, 1500);
            } else {
              this.fadeTo(0.24, 900);
            }
          }).catch(() => {
            this.isPlaying = false;
            updateSoundUI(false);
          });
        }
      } else if (!previewMode) {
        this.isPlaying = true;
        updateSoundUI(true);
        this.fadeTo(this.targetVolume, 1200);
      }
    }

    commitFromHold() {
      this.isPreviewingHold = false;
      this.isPlaying = true;
      updateSoundUI(true);
      if (this.audio.paused) {
        this.startOnGesture(false);
      } else {
        this.fadeTo(this.targetVolume, 1400);
      }
    }

    cancelHoldPreview() {
      if (!this.isPreviewingHold) return;
      this.isPreviewingHold = false;
      if (!state.soundManuallyToggled) {
        this.fadeTo(0, 320, () => {
          this.audio.pause();
          this.audio.currentTime = 0;
          this.isPlaying = false;
          updateSoundUI(false);
        });
      }
    }

    stop() {
      this.isPreviewingHold = false;
      this.isPlaying = false;
      updateSoundUI(false);
      this.fadeTo(0, 360, () => {
        this.audio.pause();
      });
    }

    toggle() {
      state.soundManuallyToggled = true;
      if (this.isPlaying && !this.audio.paused) {
        this.stop();
      } else {
        this.startOnGesture(false);
      }
    }
  }

  const audioEngine = new SoundtrackController(bgMusic);

  function updateSoundUI(playing) {
    state.soundEnabled = playing;
    soundBtn.classList.toggle('playing', playing);
    soundState.textContent = playing ? 'ЗВУК: ВКЛ' : 'ЗВУК: ВЫКЛ';
  }

  soundBtn.addEventListener('click', () => {
    vibrate(10);
    audioEngine.toggle();
  });

  /* -------------------------------------------------------
     3. MINIMALIST FINE-GRAIN SNOW CANVAS (FLAT PIXEL SPECKS)
     ------------------------------------------------------- */
  let snowSpecks = [];
  let canvasW = window.innerWidth;
  let canvasH = window.innerHeight;

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;

    [snowCanvas, fwCanvas].forEach((c) => {
      c.width = Math.floor(canvasW * dpr);
      c.height = Math.floor(canvasH * dpr);
      c.style.width = canvasW + 'px';
      c.style.height = canvasH + 'px';
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    });

    initSnowSpecks();
  }

  function initSnowSpecks() {
    const count = Math.min(54, Math.max(30, Math.floor(canvasW / 10)));
    snowSpecks = Array.from({ length: count }, () => ({
      x: Math.random() * canvasW,
      y: Math.random() * canvasH,
      size: Math.random() > 0.72 ? 2 : 1.2,
      speedY: Math.random() * 0.45 + 0.14,
      drift: Math.random() * 0.24 - 0.12,
      phase: Math.random() * Math.PI * 2,
      alpha: Math.random() * 0.28 + 0.1,
      color: Math.random() > 0.9 ? '#b8232c' : '#ede6da'
    }));
  }

  function drawSnow() {
    snowCtx.clearRect(0, 0, canvasW, canvasH);
    const t = performance.now() * 0.0007;

    for (let i = 0; i < snowSpecks.length; i++) {
      const s = snowSpecks[i];
      s.y += s.speedY;
      s.x += Math.sin(t + s.phase) * 0.22 + s.drift;

      if (s.y > canvasH + 4) {
        s.y = -4;
        s.x = Math.random() * canvasW;
      }
      if (s.x < -4) s.x = canvasW + 4;
      if (s.x > canvasW + 4) s.x = -4;

      snowCtx.globalAlpha = s.alpha;
      snowCtx.fillStyle = s.color;
      snowCtx.fillRect(s.x, s.y, s.size, s.size);
    }
    snowCtx.globalAlpha = 1;
  }

  /* -------------------------------------------------------
     4. EDITORIAL FINE-LINE FIREWORKS (ANALOG STREAK STYLE)
     ------------------------------------------------------- */
  const sparks = [];
  const rockets = [];
  const fwPalette = ['#ede6da', '#c4a368', '#b8232c', '#d6cdc0'];

  function launchFirework(targetX, targetY) {
    const startX = targetX !== undefined
      ? targetX + (Math.random() - 0.5) * 32
      : canvasW * (0.2 + Math.random() * 0.6);
    const destX = targetX !== undefined ? targetX : startX + (Math.random() - 0.5) * 56;
    const destY = targetY !== undefined ? targetY : canvasH * (0.16 + Math.random() * 0.34);

    rockets.push({
      x: startX,
      y: canvasH + 8,
      prevX: startX,
      prevY: canvasH + 8,
      destY,
      vx: (destX - startX) / 26,
      vy: (destY - (canvasH + 8)) / 26,
      color: fwPalette[Math.floor(Math.random() * fwPalette.length)]
    });
  }

  function explodeRocket(x, y, mainColor) {
    const count = 38;
    const accent = fwPalette[Math.floor(Math.random() * fwPalette.length)];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const speed = Math.random() * 4.2 + 1.4;
      sparks.push({
        x,
        y,
        prevX: x,
        prevY: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: Math.random() * 0.013 + 0.011,
        color: i % 4 === 0 ? accent : mainColor
      });
    }
    vibrate(12);
  }

  let autoFwTimer = null;

  function startFinaleFireworks() {
    if (state.finaleFireworksActive) return;
    state.finaleFireworksActive = true;

    launchFirework(canvasW * 0.3, canvasH * 0.24);
    setTimeout(() => launchFirework(canvasW * 0.7, canvasH * 0.22), 260);
    setTimeout(() => launchFirework(canvasW * 0.5, canvasH * 0.18), 540);

    autoFwTimer = setInterval(() => {
      if (!state.finaleFireworksActive) return;
      launchFirework();
      if (Math.random() > 0.6) {
        setTimeout(() => launchFirework(), 300);
      }
    }, 1300);
  }

  function stopFinaleFireworks() {
    state.finaleFireworksActive = false;
    if (autoFwTimer) {
      clearInterval(autoFwTimer);
      autoFwTimer = null;
    }
  }

  function drawFireworks() {
    fwCtx.clearRect(0, 0, canvasW, canvasH);

    // Draw ascending rockets as fine lines
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.prevX = r.x;
      r.prevY = r.y;
      r.x += r.vx;
      r.y += r.vy;

      fwCtx.globalAlpha = 0.85;
      fwCtx.strokeStyle = r.color;
      fwCtx.lineWidth = 1.2;
      fwCtx.beginPath();
      fwCtx.moveTo(r.prevX, r.prevY);
      fwCtx.lineTo(r.x, r.y);
      fwCtx.stroke();

      if (r.y <= r.destY) {
        explodeRocket(r.x, r.y, r.color);
        rockets.splice(i, 1);
      }
    }

    // Draw explosion needles (sharp long-exposure streaks)
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.048;
      p.vx *= 0.982;
      p.vy *= 0.982;
      p.life -= p.decay;

      if (p.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      fwCtx.globalAlpha = Math.max(0, p.life);
      fwCtx.strokeStyle = p.color;
      fwCtx.lineWidth = 1.15;
      fwCtx.beginPath();
      fwCtx.moveTo(p.prevX, p.prevY);
      fwCtx.lineTo(p.x, p.y);
      fwCtx.stroke();
    }
    fwCtx.globalAlpha = 1;
  }

  function mainLoop() {
    drawSnow();
    drawFireworks();
    requestAnimationFrame(mainLoop);
  }

  document.addEventListener('pointerdown', (e) => {
    if (state.finaleFireworksActive && !e.target.closest('button')) {
      launchFirework(e.clientX, Math.min(e.clientY, canvasH * 0.65));
    }
  });

  /* -------------------------------------------------------
     5. SCENE NAVIGATION
     ------------------------------------------------------- */
  function goToScene(index) {
    if (index < 0 || index >= state.totalScenes || index === state.currentScene) return;

    const prevScene = scenes[state.currentScene];
    const nextScene = scenes[index];

    prevScene.classList.remove('active');
    prevScene.classList.add('leaving');
    setTimeout(() => prevScene.classList.remove('leaving'), 560);

    nextScene.classList.add('active');
    const scrollEl = nextScene.querySelector('.scroll-content');
    if (scrollEl) scrollEl.scrollTop = 0;

    state.currentScene = index;

    progressSegs.forEach((seg, idx) => {
      seg.classList.toggle('done', idx < index);
      seg.classList.toggle('active', idx === index);
    });

    hudStep.textContent = `${pad2(index)} / 04`;
    backBtn.classList.toggle('hidden', index === 0);

    if (index !== 4) {
      stopFinaleFireworks();
    }

    if (index === 2 && !state.yearAnimated) {
      animateYearCounter();
    }
    if (index === 3) {
      setTimeout(() => {
        if (!state.frostInitialized) {
          initFrostCanvas();
        }
      }, 100);
    }
  }

  backBtn.addEventListener('click', () => {
    vibrate(10);
    goToScene(state.currentScene - 1);
  });

  document.querySelectorAll('.next-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      vibrate(10);
      goToScene(parseInt(btn.dataset.next, 10));
    });
  });

  /* -------------------------------------------------------
     6. SCENE 0: FLAT LETTERPRESS HOLD BAR
     ------------------------------------------------------- */
  const holdBtn = document.getElementById('holdBtn');
  const holdFill = document.getElementById('holdFill');
  const holdText = document.getElementById('holdText');
  const holdPct = document.getElementById('holdPct');
  const holdHint = document.getElementById('holdHint');

  const HOLD_DURATION = 1000;
  let holdActive = false;
  let holdStart = 0;
  let holdProgress = 0;
  let holdRaf = null;

  function renderHoldUI(p) {
    const pct = Math.round(p * 100);
    holdFill.style.width = `${p * 100}%`;
    holdPct.textContent = `${pad2(pct)}%`;
  }

  function startHold(e) {
    e.preventDefault();
    if (holdActive || state.currentScene !== 0) return;

    holdActive = true;
    holdStart = performance.now() - holdProgress * HOLD_DURATION;
    holdBtn.classList.add('holding');
    holdText.textContent = 'ОТКРЫВАЕМ...';
    vibrate(15);

    if (!state.soundEnabled) {
      audioEngine.startOnGesture(true);
    }

    const tick = (now) => {
      if (!holdActive) return;
      holdProgress = Math.min(1, (now - holdStart) / HOLD_DURATION);
      renderHoldUI(holdProgress);

      if (holdProgress >= 1) {
        completeHold();
        return;
      }
      holdRaf = requestAnimationFrame(tick);
    };
    holdRaf = requestAnimationFrame(tick);
  }

  function cancelHold() {
    if (!holdActive) return;
    holdActive = false;
    holdBtn.classList.remove('holding');
    holdText.textContent = 'УДЕРЖИВАЙ, ЧТОБЫ ОТКРЫТЬ';
    if (holdRaf) cancelAnimationFrame(holdRaf);

    audioEngine.cancelHoldPreview();

    const rewind = () => {
      if (holdActive) return;
      holdProgress = Math.max(0, holdProgress - 0.065);
      renderHoldUI(holdProgress);
      if (holdProgress > 0) requestAnimationFrame(rewind);
    };
    requestAnimationFrame(rewind);
  }

  function completeHold() {
    holdActive = false;
    holdBtn.classList.remove('holding');
    vibrate([20, 35, 25]);

    audioEngine.commitFromHold();
    holdText.textContent = 'ОТКРЫТО';
    holdPct.textContent = '100%';
    holdHint.textContent = 'С НОВЫМ 2027 ГОДОМ';

    setTimeout(() => {
      goToScene(1);
      setTimeout(() => {
        holdProgress = 0;
        renderHoldUI(0);
        holdText.textContent = 'УДЕРЖИВАЙ, ЧТОБЫ ОТКРЫТЬ';
        holdHint.textContent = 'ВКЛЮЧИ ЗВУК НА ТЕЛЕФОНЕ';
      }, 650);
    }, 260);
  }

  holdBtn.addEventListener('pointerdown', startHold);
  window.addEventListener('pointerup', cancelHold);
  window.addEventListener('pointercancel', cancelHold);
  holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  /* -------------------------------------------------------
     7. SCENE 1: SUBTLE PHYSICAL PRINT TILT (NO PLASTIC GLARE)
     ------------------------------------------------------- */
  const tiltPrint = document.getElementById('tiltPrint');

  function handlePrintTilt(clientX, clientY) {
    const rect = tiltPrint.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 14;
    const rotateX = (0.5 - y) * 12;
    tiltPrint.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
  }

  function resetPrintTilt() {
    tiltPrint.style.transform = 'rotate(-1deg)';
  }

  tiltPrint.addEventListener('pointermove', (e) => handlePrintTilt(e.clientX, e.clientY));
  tiltPrint.addEventListener('pointerleave', resetPrintTilt);
  tiltPrint.addEventListener('pointerup', resetPrintTilt);

  /* -------------------------------------------------------
     8. SCENE 2: YEAR COUNTER + SHARP SWIPEABLE PHOTO STACK
     ------------------------------------------------------- */
  const yearCounterEl = document.getElementById('yearCounter');

  function animateYearCounter() {
    state.yearAnimated = true;
    const years = ['2024', '2025', '2026', '2027'];
    years.forEach((yr, idx) => {
      setTimeout(() => {
        yearCounterEl.textContent = yr;
      }, idx * 340 + 180);
    });
  }

  const deckPhotos = [
    { src: 'img/deck_shore.jpg', caption: 'Самая красивая', pos: '62% 58%' },
    { src: 'img/deck_bear1.jpg', caption: 'Уютные вечера', pos: 'center 25%' },
    { src: 'img/deck_bear2.jpg', caption: 'Тепло и нежность', pos: 'center 20%' },
    { src: 'img/deck_selfie_night.jpg', caption: 'Когда просто хорошо рядом', pos: 'center center' },
    { src: 'img/deck_bench.jpg', caption: 'Ночные прогулки', pos: 'center 48%' },
    { src: 'img/deck_babushka.jpg', caption: 'Люблю тебя любой', pos: 'center 28%' }
  ];

  const cardDeckEl = document.getElementById('cardDeck');
  const deckCounterEl = document.getElementById('deckCounter');
  const deckPrevBtn = document.getElementById('deckPrevBtn');
  const deckNextBtn = document.getElementById('deckNextBtn');

  let deckOrder = deckPhotos.map((item, i) => ({ ...item, id: i }));

  function renderDeck() {
    cardDeckEl.innerHTML = '';
    const visibleCount = Math.min(4, deckOrder.length);

    for (let i = visibleCount - 1; i >= 0; i--) {
      const item = deckOrder[i];
      const card = document.createElement('div');
      card.className = 'deck-card';
      card.dataset.pos = i;

      const scale = 1 - i * 0.038;
      const translateY = i * 9;
      const tilt = i === 0 ? 0 : (i % 2 === 1 ? -1.4 : 1.4);
      const opacity = i === 3 ? 0.45 : 1 - i * 0.14;

      card.style.transform = `translateY(${translateY}px) scale(${scale}) rotate(${tilt}deg)`;
      card.style.opacity = opacity;
      card.style.zIndex = 10 - i;

      card.innerHTML = `
        <div class="deck-photo-box">
          <img src="${item.src}" alt="${item.caption}" style="object-position: ${item.pos};" draggable="false" />
          <div class="deck-stamp">ДАЛЕЕ</div>
        </div>
        <div class="deck-footer-plate">
          <span class="deck-card-caption">${item.caption}</span>
          <span class="deck-card-idx">${pad2(item.id + 1)} / ${pad2(deckPhotos.length)}</span>
        </div>
      `;

      if (i === 0) {
        attachSwipeHandlers(card);
      }
      cardDeckEl.appendChild(card);
    }

    const currentNum = deckOrder[0].id + 1;
    deckCounterEl.textContent = `${pad2(currentNum)} / ${pad2(deckPhotos.length)}`;
  }

  function attachSwipeHandlers(card) {
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let dy = 0;
    let isDragging = false;
    const stamp = card.querySelector('.deck-stamp');

    const onDown = (e) => {
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      dy = 0;
      card.classList.add('dragging');
      card.setPointerCapture(e.pointerId);
    };

    const onMove = (e) => {
      if (!isDragging) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;
      const rot = dx * 0.045;
      card.style.transform = `translate(${dx}px, ${dy * 0.2}px) rotate(${rot}deg)`;

      const strength = Math.min(1, Math.abs(dx) / 80);
      stamp.style.opacity = strength;
      stamp.textContent = dx >= 0 ? 'ДАЛЕЕ →' : '← ДАЛЕЕ';
    };

    const onUp = () => {
      if (!isDragging) return;
      isDragging = false;
      card.classList.remove('dragging');

      if (Math.abs(dx) > 68) {
        flyCardAway(card, dx > 0 ? 1 : -1);
      } else {
        card.style.transform = 'translateY(0) scale(1) rotate(0deg)';
        stamp.style.opacity = 0;
      }
    };

    card.addEventListener('pointerdown', onDown);
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerup', onUp);
    card.addEventListener('pointercancel', onUp);
  }

  function flyCardAway(card, dir = 1) {
    vibrate(10);
    card.style.transition = 'transform 0.34s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.28s ease';
    card.style.transform = `translate(${dir * 400}px, -20px) rotate(${dir * 16}deg)`;
    card.style.opacity = '0';

    setTimeout(() => {
      const first = deckOrder.shift();
      deckOrder.push(first);
      renderDeck();
    }, 240);
  }

  deckNextBtn.addEventListener('click', () => {
    const topCard = cardDeckEl.querySelector('.deck-card[data-pos="0"]');
    if (topCard) flyCardAway(topCard, 1);
  });

  deckPrevBtn.addEventListener('click', () => {
    vibrate(10);
    const last = deckOrder.pop();
    deckOrder.unshift(last);
    renderDeck();
  });

  renderDeck();

  /* -------------------------------------------------------
     9. SCENE 3: MATTE FROSTED GLASS SCRATCH CANVAS (FLAT)
     ------------------------------------------------------- */
  const frostFrame = document.getElementById('frostFrame');
  const frostCanvas = document.getElementById('frostCanvas');
  const frostCtx = frostCanvas.getContext('2d', { willReadFrequently: true });
  const frostHint = document.getElementById('frostHint');
  const meltAllBtn = document.getElementById('meltAllBtn');
  const giftTextCard = document.getElementById('giftTextCard');

  let frostScratching = false;
  let lastPt = null;
  let strokeCounter = 0;

  function initFrostCanvas() {
    const rect = frostFrame.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    state.frostInitialized = true;
    state.frostCleared = false;

    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    frostCanvas.width = w;
    frostCanvas.height = h;
    frostCanvas.classList.remove('melted');
    frostFrame.classList.remove('cleared');
    giftTextCard.classList.add('dimmed');
    meltAllBtn.classList.remove('hidden');
    frostHint.textContent = 'ПРОТРИ СТЕКЛО ПАЛЬЦЕМ';

    // Flat matte frosted glass base (zero gradients)
    frostCtx.globalCompositeOperation = 'source-over';
    frostCtx.fillStyle = '#1c1918';
    frostCtx.fillRect(0, 0, w, h);

    // Fine matte analog ice grain texture
    for (let i = 0; i < 1900; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      const sz = Math.random() > 0.85 ? 2 : 1;
      const roll = Math.random();
      if (roll > 0.6) {
        frostCtx.fillStyle = 'rgba(237, 230, 218, 0.14)';
      } else if (roll > 0.2) {
        frostCtx.fillStyle = 'rgba(140, 130, 118, 0.12)';
      } else {
        frostCtx.fillStyle = 'rgba(11, 10, 10, 0.28)';
      }
      frostCtx.fillRect(rx, ry, sz, sz);
    }

    // Fine architectural hairline inner border
    frostCtx.strokeStyle = 'rgba(237, 230, 218, 0.14)';
    frostCtx.lineWidth = 1;
    frostCtx.strokeRect(12, 12, w - 24, h - 24);

    // Clean monospace center instruction
    frostCtx.fillStyle = '#ede6da';
    frostCtx.font = '500 11px "IBM Plex Mono", monospace';
    frostCtx.textAlign = 'center';
    frostCtx.fillText('ПРОТРИ СТЕКЛО ПАЛЬЦЕМ', w / 2, h / 2 - 4);
    frostCtx.fillStyle = '#847a6e';
    frostCtx.font = '400 10px "IBM Plex Mono", monospace';
    frostCtx.fillText('ГЛАВНЫЙ ПОДАРОК', w / 2, h / 2 + 16);
  }

  function eraseFrostAt(x, y) {
    frostCtx.globalCompositeOperation = 'destination-out';

    // Crisp multi-pass matte wipe (no gradients)
    frostCtx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    frostCtx.beginPath();
    frostCtx.arc(x, y, 27, 0, Math.PI * 2);
    frostCtx.fill();

    frostCtx.fillStyle = 'rgba(0, 0, 0, 0.92)';
    frostCtx.beginPath();
    frostCtx.arc(x, y, 18, 0, Math.PI * 2);
    frostCtx.fill();
  }

  function eraseLine(p1, p2) {
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.max(1, Math.ceil(dist / 7));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      eraseFrostAt(p1.x + (p2.x - p1.x) * t, p1.y + (p2.y - p1.y) * t);
    }
  }

  function checkFrostProgress() {
    if (state.frostCleared) return;
    const w = frostCanvas.width;
    const h = frostCanvas.height;
    const data = frostCtx.getImageData(0, 0, w, h).data;
    let cleared = 0;
    let sampled = 0;

    for (let y = 0; y < h; y += 12) {
      for (let x = 0; x < w; x += 12) {
        const alpha = data[(y * w + x) * 4 + 3];
        sampled++;
        if (alpha < 90) cleared++;
      }
    }

    if (sampled > 0 && cleared / sampled > 0.35) {
      meltFrostCompletely();
    }
  }

  function meltFrostCompletely() {
    if (state.frostCleared) return;
    state.frostCleared = true;

    frostCanvas.classList.add('melted');
    frostFrame.classList.add('cleared');
    giftTextCard.classList.remove('dimmed');
    meltAllBtn.classList.add('hidden');
    frostHint.textContent = 'МОЙ ГЛАВНЫЙ ПОДАРОК — ТЫ';
    vibrate([15, 25, 18]);
  }

  function getLocalFrostPoint(e) {
    const rect = frostCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * frostCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * frostCanvas.height
    };
  }

  frostCanvas.addEventListener('pointerdown', (e) => {
    if (state.frostCleared) return;
    e.preventDefault();
    frostScratching = true;
    frostCanvas.setPointerCapture(e.pointerId);
    lastPt = getLocalFrostPoint(e);
    eraseFrostAt(lastPt.x, lastPt.y);
  });

  frostCanvas.addEventListener('pointermove', (e) => {
    if (!frostScratching || state.frostCleared) return;
    e.preventDefault();
    const pt = getLocalFrostPoint(e);
    if (lastPt) {
      eraseLine(lastPt, pt);
    } else {
      eraseFrostAt(pt.x, pt.y);
    }
    lastPt = pt;

    strokeCounter++;
    if (strokeCounter % 10 === 0) {
      checkFrostProgress();
    }
  });

  const endFrostScratch = () => {
    if (!frostScratching) return;
    frostScratching = false;
    lastPt = null;
    checkFrostProgress();
  };

  frostCanvas.addEventListener('pointerup', endFrostScratch);
  frostCanvas.addEventListener('pointercancel', endFrostScratch);
  meltAllBtn.addEventListener('click', meltFrostCompletely);

  /* -------------------------------------------------------
     10. SCENE 4: PRANK -> SINCERE GRATITUDE -> FINALE
     ------------------------------------------------------- */
  const stagePrank = document.getElementById('stagePrank');
  const stageWarm = document.getElementById('stageWarm');
  const stageFinale = document.getElementById('stageFinale');
  const prankCard = document.getElementById('prankCard');
  const prankRevealBtn = document.getElementById('prankRevealBtn');
  const celebrateBtn = document.getElementById('celebrateBtn');
  const replayBtn = document.getElementById('replayBtn');

  prankRevealBtn.addEventListener('click', () => {
    prankRevealBtn.disabled = true;
    vibrate([20, 28, 35]);

    prankCard.classList.add('slashed');

    setTimeout(() => {
      prankCard.classList.add('dismissed');
    }, 420);

    setTimeout(() => {
      stagePrank.classList.remove('active');
      stageWarm.classList.add('active');
    }, 820);
  });

  celebrateBtn.addEventListener('click', () => {
    vibrate([25, 40, 25, 40, 50]);
    stageWarm.classList.remove('active');
    stageFinale.classList.add('active');

    startFinaleFireworks();
  });

  replayBtn.addEventListener('click', () => {
    vibrate(12);
    stopFinaleFireworks();

    stageFinale.classList.remove('active');
    stageWarm.classList.remove('active');
    stagePrank.classList.add('active');
    prankCard.classList.remove('slashed', 'dismissed');
    prankRevealBtn.disabled = false;

    state.frostInitialized = false;
    state.frostCleared = false;
    state.yearAnimated = false;
    yearCounterEl.textContent = '2024';

    goToScene(0);
  });

  /* -------------------------------------------------------
     11. BOOTSTRAP
     ------------------------------------------------------- */
  window.addEventListener('resize', resizeCanvases);
  resizeCanvases();
  requestAnimationFrame(mainLoop);
})();
