/* =========================================================
   VelocityX — Stopwatch Engine
   Pure JavaScript · no libraries
   ========================================================= */

(() => {
  // ---------- Element references ----------
  const hhEl = document.getElementById('hh');
  const mmEl = document.getElementById('mm');
  const ssEl = document.getElementById('ss');
  const msEl = document.getElementById('ms');

  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const lapBtn   = document.getElementById('lapBtn');
  const resetBtn = document.getElementById('resetBtn');

  const lapList   = document.getElementById('lapList');
  const lapCount  = document.getElementById('lapCount');
  const bestLapEl = document.getElementById('bestLap');
  const lastLapEl = document.getElementById('lastLap');

  const ringFg    = document.getElementById('ringFg');
  const statusTag = document.getElementById('statusTag');

  const themeBtn  = document.getElementById('themeToggle');
  const menuBtn   = document.getElementById('menuToggle');
  const navLinks  = document.getElementById('navLinks');

  document.getElementById('year').textContent = new Date().getFullYear();

  // ---------- Stopwatch state ----------
  let startTime  = 0;     // epoch ms when current run started
  let elapsed    = 0;     // accumulated ms when paused
  let rafId      = null;
  let running    = false;

  const laps        = [];
  let bestLapIdx    = -1;
  let worstLapIdx   = -1;
  let lastLapTotal  = 0;  // total elapsed at previous lap (for split calc)

  const RING_CIRCUMFERENCE = 628; // 2πr where r=100

  // ---------- Formatters ----------
  function pad(n, len = 2) { return String(n).padStart(len, '0'); }

  function format(ms) {
    const h  = Math.floor(ms / 3600000);
    const m  = Math.floor((ms % 3600000) / 60000);
    const s  = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor(ms % 1000);
    return { h: pad(h), m: pad(m), s: pad(s), ms: pad(cs, 3) };
  }
  function formatString(ms) {
    const f = format(ms);
    return `${f.h}:${f.m}:${f.s}.${f.ms}`;
  }

  // ---------- Render loop ----------
  function render() {
    const now = running ? performance.now() - startTime + elapsed : elapsed;
    const f = format(now);
    hhEl.textContent = f.h;
    mmEl.textContent = f.m;
    ssEl.textContent = f.s;
    msEl.textContent = f.ms;

    // Animated ring: fills over a 60s cycle, loops smoothly
    const cyc = (now % 60000) / 60000;
    ringFg.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - cyc));

    if (running) rafId = requestAnimationFrame(render);
  }

  // ---------- Controls ----------
  function start() {
    if (running) return;
    running   = true;
    startTime = performance.now();
    document.body.classList.add('running');
    statusTag.textContent = 'ENGINE RUNNING';
    statusTag.style.color = 'var(--neon-green)';
    statusTag.style.borderColor = 'var(--neon-green)';

    startBtn.disabled = true;
    pauseBtn.disabled = false;
    lapBtn.disabled   = false;
    resetBtn.disabled = false;

    rafId = requestAnimationFrame(render);
  }

  function pause() {
    if (!running) return;
    running = false;
    elapsed += performance.now() - startTime;
    cancelAnimationFrame(rafId);
    document.body.classList.remove('running');
    statusTag.textContent = 'SYSTEM PAUSED';
    statusTag.style.color = 'var(--neon-orange)';
    statusTag.style.borderColor = 'var(--neon-orange)';

    startBtn.disabled = false;
    pauseBtn.disabled = true;
  }

  function reset() {
    running = false;
    cancelAnimationFrame(rafId);
    elapsed = 0;
    startTime = 0;
    lastLapTotal = 0;
    laps.length = 0;
    bestLapIdx = -1;
    worstLapIdx = -1;

    document.body.classList.remove('running');
    statusTag.textContent = 'SYSTEM IDLE';
    statusTag.style.color = '';
    statusTag.style.borderColor = '';

    hhEl.textContent = '00';
    mmEl.textContent = '00';
    ssEl.textContent = '00';
    msEl.textContent = '000';
    ringFg.style.strokeDashoffset = String(RING_CIRCUMFERENCE);

    lapCount.textContent = '0';
    bestLapEl.textContent = '--:--.---';
    lastLapEl.textContent = '--:--.---';
    renderLaps();

    startBtn.disabled = false;
    pauseBtn.disabled = true;
    lapBtn.disabled   = true;
    resetBtn.disabled = true;
  }

  function lap() {
    const total = running ? performance.now() - startTime + elapsed : elapsed;
    if (total <= 0) return;
    const split = total - lastLapTotal;
    lastLapTotal = total;

    laps.push({ split, total });
    recomputeBestWorst();

    lapCount.textContent = String(laps.length);
    lastLapEl.textContent = formatString(split);
    if (bestLapIdx >= 0) bestLapEl.textContent = formatString(laps[bestLapIdx].split);

    renderLaps();
  }

  function recomputeBestWorst() {
    if (laps.length === 0) { bestLapIdx = worstLapIdx = -1; return; }
    let bi = 0, wi = 0;
    for (let i = 1; i < laps.length; i++) {
      if (laps[i].split < laps[bi].split) bi = i;
      if (laps[i].split > laps[wi].split) wi = i;
    }
    bestLapIdx = bi;
    worstLapIdx = laps.length > 1 ? wi : -1;
  }

  // ---------- Lap render ----------
  function renderLaps() {
    if (laps.length === 0) {
      lapList.innerHTML =
        '<div class="lap-empty">No laps recorded. Hit <strong>SAVE LAP</strong> while running.</div>';
      return;
    }
    // newest first
    const html = laps.map((lap, i) => {
      const cls = i === bestLapIdx ? 'best' : (i === worstLapIdx ? 'worst' : '');
      return `
        <div class="lap-row ${cls}">
          <span class="num">LAP ${pad(i + 1)}</span>
          <span class="split">${formatString(lap.split)}</span>
          <span class="total">${formatString(lap.total)}</span>
        </div>`;
    }).reverse().join('');
    lapList.innerHTML = html;
  }

  // ---------- Event wiring ----------
  startBtn.addEventListener('click', start);
  pauseBtn.addEventListener('click', pause);
  resetBtn.addEventListener('click', reset);
  lapBtn.addEventListener('click', lap);

  // Keyboard shortcuts: Space = start/pause, L = lap, R = reset
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); running ? pause() : start(); }
    else if (e.key === 'l' || e.key === 'L') { if (!lapBtn.disabled) lap(); }
    else if (e.key === 'r' || e.key === 'R') { if (!resetBtn.disabled) reset(); }
  });

  // ---------- Theme toggle ----------
  const savedTheme = localStorage.getItem('velocityx-theme');
  if (savedTheme === 'light') {
    document.body.classList.remove('theme-dark');
    document.body.classList.add('theme-light');
  }
  themeBtn.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('theme-light');
    document.body.classList.toggle('theme-dark', !isLight);
    localStorage.setItem('velocityx-theme', isLight ? 'light' : 'dark');
  });

  // ---------- Mobile menu ----------
  menuBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
  navLinks.querySelectorAll('a').forEach(a =>
    a.addEventListener('click', () => navLinks.classList.remove('open'))
  );

  // initial paint
  ringFg.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
})();
