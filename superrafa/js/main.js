(async function (SR) {
  'use strict';

  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js';

  const ui = SR.createUI();
  ui.show({ title: 'Super Rafa', blocks: ['Caricamento…'], menu: true });

  let renderer;
  try {
    const THREE = await import(THREE_URL);
    renderer = SR.createRenderer(THREE, document.getElementById('game'));
  } catch (error) {
    console.error(error);
    ui.show({
      title: 'Ops!',
      blocks: ['Impossibile avviare la grafica 3D. Controlla la connessione internet (serve per scaricare Three.js) e che il browser supporti WebGL.'],
      buttons: [{ label: 'Riprova', primary: true, action: () => location.reload() }],
    });
    return;
  }

  const portrait = globalThis.matchMedia('(orientation: portrait) and (pointer: coarse)');
  const deathReasons = { enemy: 'Preso!', pit: 'Caduto!', time: 'Tempo scaduto!', hazard: 'Ahi, che punte!' };

  let data = SR.storage.load();
  let state = 'menu';
  let resumeState = 'playing';
  let run = SR.createRun(0);
  let world = null;
  let timer = 0;
  let accumulator = 0;

  const input = SR.createInput({
    touchRoot: document.getElementById('touch'),
    isPlaying: () => state === 'playing' || state === 'ready' || state === 'dying',
    onPause: togglePause,
  });

  function loadLevel(index) {
    const level = SR.levels[index];
    world = SR.createWorld(level);
    if (run.hearts.includes(level.id)) world.hearts.forEach((heart) => (heart.taken = true));
    renderer.loadLevel(world, level);
  }

  function showMenu() {
    state = 'menu';
    const latest = Math.min(data.unlocked, SR.levels.length) - 1;
    run = SR.createRun(latest);
    loadLevel(latest);
    ui.setHudVisible(false);
    ui.showBanner('');
    ui.show({
      title: 'Super Rafa',
      menu: true,
      blocks: [
        'Raccogli le monetine e raggiungi la bandiera prima che scada il tempo!',
        ui.element('p', 'help keyboard-help', '← → muovi · Shift corri · Spazio salta · X spara · P pausa'),
        ui.element('p', 'help touch-help', '▲ salta · 💧 spara · » attiva o disattiva la corsa'),
      ],
      buttons: SR.levels.map((level, index) => {
        const locked = index >= data.unlocked;
        const record = data.records[level.id];
        let detail = locked ? '🔒' : `⏱️ ${level.time || SR.config.levelTime} s`;
        if (record) detail = `${ui.stars(record.stars)} ${record.time.toFixed(1)} s`;
        return {
          label: `${index + 1}. ${level.name}`,
          detail,
          disabled: locked,
          primary: index === latest,
          action: () => startRun(index),
        };
      }),
    });
  }

  function startRun(index) {
    run = SR.createRun(index);
    startLevel(index);
  }

  function startLevel(index) {
    const level = SR.levels[index];
    run.levelIndex = index;
    loadLevel(index);
    input.releaseAll();
    accumulator = 0;
    timer = level.hint ? 2.4 : 1.5;
    state = 'ready';
    ui.hide();
    ui.setHudVisible(true);
    ui.showBanner(`${index + 1}. ${level.name} – ${world.time} secondi`, 0, level.hint);
  }

  function togglePause() {
    if (state === 'paused') resume();
    else if (state === 'playing' || state === 'ready') pause();
  }

  function pause() {
    resumeState = state;
    state = 'paused';
    input.releaseAll();
    ui.show({
      title: 'Pausa',
      buttons: [
        { label: 'Continua', primary: true, action: resume },
        { label: 'Menu', action: showMenu },
      ],
    });
  }

  function resume() {
    state = resumeState;
    ui.hide();
  }

  function finishLevel() {
    state = 'complete';
    ui.showBanner('Traguardo!', 1.2);

    const index = run.levelIndex;
    const level = SR.levels[index];
    const result = {
      score: world.score,
      time: Math.round(((level.time || SR.config.levelTime) - world.time) * 10) / 10,
      coins: world.coinsCollected,
      stars: SR.starsFor(world.coinsCollected, world.coinsTotal),
    };
    data = SR.storage.mergeResult(data, level.id, index, result);
    SR.storage.save(data);
    const last = index === SR.levels.length - 1;
    const total = world.coinsTotal;

    setTimeout(() => {
      ui.show({
        title: last ? 'Hai vinto!' : 'Livello completato!',
        blocks: [
          ui.element('p', 'stars', ui.stars(result.stars)),
          `Monete ${result.coins}/${total} · Tempo ${result.time.toFixed(1)} s · Punti ${result.score}`,
        ],
        buttons: [
          ...(last ? [] : [{ label: 'Livello successivo', primary: true, action: () => startLevel(index + 1) }]),
          { label: 'Rigioca', action: () => startLevel(index) },
          { label: 'Menu', primary: last, action: showMenu },
        ],
      });
    }, 1200);
  }

  function showGameOver() {
    state = 'gameover';
    ui.showBanner('');
    ui.show({
      title: 'Game Over',
      blocks: ['Rafa ha finito le vite.'],
      buttons: [
        { label: 'Riprova', primary: true, action: () => startRun(run.levelIndex) },
        { label: 'Menu', action: showMenu },
      ],
    });
  }

  function update(dt, events) {
    if (portrait.matches && (state === 'playing' || state === 'ready')) pause();

    if (state === 'ready') {
      timer -= dt;
      if (timer <= 0) {
        state = 'playing';
        ui.showBanner('Via!', 0.6);
      }
    } else if (state === 'playing') {
      accumulator += dt;
      while (accumulator >= SR.config.step && world.status === 'playing') {
        SR.stepWorld(world, input.read(), SR.config.step);
        input.consume();
        events.push(...world.events);
        accumulator -= SR.config.step;
      }
      if (events.some((e) => e.type === 'heart')) {
        SR.gainLife(run, world.id);
        ui.showBanner('Vita extra!', 1);
      }
      if (world.status === 'won') finishLevel();
      else if (world.status === 'dead') {
        SR.loseLife(run);
        state = 'dying';
        timer = 1.5;
        ui.showBanner(deathReasons[world.deathCause], 1.4);
      }
    } else if (state === 'dying') {
      timer -= dt;
      if (timer <= 0) {
        if (run.lives > 0) startLevel(run.levelIndex);
        else showGameOver();
      }
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    const events = [];
    update(dt, events);
    renderer.render(world, events, state === 'paused' ? 0 : dt);
    if (state !== 'menu') ui.updateHud(world, run);
    requestAnimationFrame(frame);
  }

  function autoPause() {
    input.releaseAll();
    if (state === 'playing' || state === 'ready') pause();
  }
  globalThis.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => document.hidden && autoPause());
  document.getElementById('pauseButton').addEventListener('click', togglePause);

  showMenu();
  requestAnimationFrame(frame);
})(globalThis.SR);
