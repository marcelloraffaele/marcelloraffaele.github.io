(function (SR) {
  'use strict';

  const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  SR.createUI = function () {
    const $ = (id) => document.getElementById(id);
    const screen = $('screen');
    const panel = $('panel');
    const hud = $('hud');
    const banner = $('banner');
    const cache = {};
    let bannerTimer = null;
    let focusTimer = null;

    function set(id, value) {
      if (cache[id] === value) return;
      cache[id] = value;
      $(id).textContent = value;
    }

    // blocks: stringhe (paragrafi) o nodi; buttons: { label, action, primary, disabled, detail }
    function show({ title, blocks = [], buttons = [], menu = false }) {
      clearTimeout(focusTimer);
      panel.classList.toggle('menu', menu);
      panel.replaceChildren(element('h1', menu ? 'logo' : '', title));
      for (const block of blocks) panel.append(typeof block === 'string' ? element('p', '', block) : block);

      const row = element('div', menu ? 'levels' : 'buttons');
      let primary = null;
      for (const spec of buttons) {
        const button = element('button', spec.primary ? 'primary' : '', spec.label);
        button.type = 'button';
        button.disabled = !!spec.disabled;
        if (spec.detail) button.append(element('small', '', spec.detail));
        button.addEventListener('click', spec.action);
        if (spec.primary) primary = button;
        row.append(button);
      }
      panel.append(row);
      screen.hidden = false;
      // Il focus arriva in ritardo: un salto ancora premuto non deve attivare il pulsante
      focusTimer = setTimeout(() => primary?.focus(), 600);
    }

    function hide() {
      clearTimeout(focusTimer);
      document.activeElement?.blur();
      screen.hidden = true;
    }

    function showBanner(text, seconds, hint) {
      clearTimeout(bannerTimer);
      banner.textContent = text;
      if (hint) banner.append(element('small', '', hint));
      banner.hidden = !text;
      if (text && seconds) bannerTimer = setTimeout(() => (banner.hidden = true), seconds * 1000);
    }

    function updateHud(world, run) {
      set('lives', String(run.lives));
      set('coins', `${world.coinsCollected}/${world.coinsTotal}`);
      set('time', String(Math.ceil(world.time)));
      set('score', String(world.score));
      set('ammo', String(world.player.ammo));
      $('ammoBox').hidden = world.player.ammo === 0;
      $('time').classList.toggle('low', world.time <= 10);
    }

    return {
      show,
      hide,
      showBanner,
      updateHud,
      stars,
      element,
      setHudVisible(visible) {
        hud.hidden = !visible;
        document.body.classList.toggle('in-game', visible);
      },
    };
  };
})(globalThis.SR);
