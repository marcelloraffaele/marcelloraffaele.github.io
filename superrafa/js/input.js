(function (SR) {
  'use strict';

  const KEYS = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ShiftLeft: 'run',
    ShiftRight: 'run',
    Space: 'jump',
    ArrowUp: 'jump',
    KeyW: 'jump',
    KeyX: 'shoot',
    KeyJ: 'shoot',
  };

  SR.createInput = function ({ touchRoot, isPlaying, onPause }) {
    const keys = new Set();
    const pointers = new Map();
    // Ricorda i tocchi brevissimi, finiti tra un fotogramma e l'altro
    const latched = new Set();
    // Su touch la corsa è un interruttore: coi pollici non si può tenere anche quel tasto
    let touchRun = true;

    const runButton = touchRoot.querySelector('[data-key="run"]');
    const buttons = [...touchRoot.querySelectorAll('[data-key]')];

    function paint() {
      const active = new Set(pointers.values());
      for (const button of buttons) {
        const on = button === runButton ? touchRun : active.has(button.dataset.key);
        button.classList.toggle('active', on);
      }
    }

    function showTouch() {
      document.body.classList.add('touch');
    }
    if (globalThis.matchMedia('(pointer: coarse)').matches) showTouch();
    globalThis.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && showTouch());

    globalThis.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) onPause();
        return;
      }
      const key = KEYS[e.code];
      if (!key || !isPlaying()) return;
      e.preventDefault();
      keys.add(e.code);
      if (!e.repeat) latched.add(key);
    });
    globalThis.addEventListener('keyup', (e) => keys.delete(e.code));

    const keyAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('#touch [data-key]')?.dataset.key;

    touchRoot.addEventListener('pointerdown', (e) => {
      const key = keyAt(e);
      if (!key) return;
      e.preventDefault();
      if (key === 'run') touchRun = !touchRun;
      else {
        pointers.set(e.pointerId, key);
        latched.add(key);
      }
      paint();
    });
    // Il dito può scivolare da un pulsante all'altro
    globalThis.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const key = keyAt(e);
      pointers.set(e.pointerId, key === 'run' ? undefined : key);
      paint();
    });
    for (const type of ['pointerup', 'pointercancel']) {
      globalThis.addEventListener(type, (e) => {
        if (pointers.delete(e.pointerId)) paint();
      });
    }
    touchRoot.addEventListener('contextmenu', (e) => e.preventDefault());
    paint();

    return {
      read() {
        const held = new Set([...latched, ...pointers.values()]);
        for (const code of keys) held.add(KEYS[code]);
        return {
          left: held.has('left'),
          right: held.has('right'),
          run: held.has('run') || (touchRun && document.body.classList.contains('touch')),
          jump: held.has('jump'),
          shoot: held.has('shoot'),
        };
      },
      consume() {
        latched.clear();
      },
      releaseAll() {
        keys.clear();
        pointers.clear();
        latched.clear();
        paint();
      },
    };
  };
})(globalThis.SR);
