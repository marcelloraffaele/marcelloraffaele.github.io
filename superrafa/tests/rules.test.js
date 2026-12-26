'use strict';

const test = require('node:test');
const assert = require('node:assert');
const SR = require('./load.js');

const DT = SR.config.step;

// Arena piatta: il terreno occupa la riga più bassa
function arena(rows, extra = {}) {
  const ground = '#'.repeat(20);
  const sky = '.'.repeat(20);
  const body = rows.map((r) => r.padEnd(20, '.'));
  while (body.length < 7) body.unshift(sky);
  return SR.createWorld({ id: 'test', segments: [[...body, ground]], ...extra });
}

function run(world, input, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    SR.stepWorld(world, input, DT);
    events.push(...world.events);
  }
  return events;
}

const count = (events, type) => events.filter((e) => e.type === type).length;

test('Rafa resta a terra e la corsa è più veloce della camminata', () => {
  const walk = arena(['.P.................F']);
  const sprint = arena(['.P.................F']);
  run(walk, { right: true }, 1);
  run(sprint, { right: true, run: true }, 1);
  assert.equal(walk.player.y, 1);
  assert.ok(sprint.player.x > walk.player.x + 2);
});

test('il salto lungo è più alto del salto breve e non si ripete tenendo premuto', () => {
  const peak = (holdSeconds) => {
    const world = arena(['.P.................F']);
    let top = world.player.y;
    for (let t = 0; t < 1; t += DT) {
      SR.stepWorld(world, { jump: t < holdSeconds }, DT);
      top = Math.max(top, world.player.y);
    }
    return top;
  };
  assert.ok(peak(1) > peak(0.05) + 1);
  const world = arena(['.P.................F']);
  assert.equal(count(run(world, { jump: true }, 3), 'jump'), 1);
});

test('il blocco "?" colpito da sotto dà una sola moneta', () => {
  const world = arena(['.?', '..', '..', '.P.................F']);
  run(world, { jump: true }, 1);
  run(world, {}, 0.2);
  run(world, { jump: true }, 1);
  assert.equal(world.coinsCollected, 1);
  assert.equal(world.coinsTotal, 1);
});

test('la piattaforma si attraversa dal basso e regge dall’alto', () => {
  const world = arena(['.-', '..', '.P.................F']);
  run(world, { jump: true }, 1.5);
  assert.equal(world.player.y, 4);
});

test('il tempo scade dopo 30 secondi', () => {
  const world = arena(['.P.................F']);
  run(world, {}, 30.1);
  assert.equal(world.status, 'dead');
  assert.equal(world.deathCause, 'time');
});

test('cadere in un buco costa la vita', () => {
  const world = SR.createWorld({ id: 't', segments: [['....', 'P..F', '..##']] });
  run(world, {}, 1);
  assert.equal(world.deathCause, 'pit');
});

test('toccare un lupo di lato è fatale, saltargli sopra lo elimina', () => {
  const side = arena(['.P.....W...........F']);
  run(side, {}, 4);
  assert.equal(side.deathCause, 'enemy');

  const stomp = arena(['.....P', '', '.....W.............F']);
  stomp.enemies[0].speed = 0;
  run(stomp, {}, 0.5);
  assert.equal(stomp.enemies[0].alive, false);
  assert.equal(stomp.status, 'playing');
});

test('la pistola spara solo dopo il power-up, con munizioni limitate, e ferma i lupi', () => {
  const unarmed = arena(['.P.................F']);
  assert.equal(count(run(unarmed, { shoot: true }, 1), 'shoot'), 0);

  const armed = arena(['.PG......W.........F']);
  run(armed, { right: true }, 0.2);
  assert.equal(armed.player.ammo, SR.config.water.ammo);
  const events = run(armed, { shoot: true }, 4);
  assert.equal(count(events, 'shoot'), SR.config.water.ammo);
  assert.equal(armed.enemies[0].alive, false);
  assert.equal(armed.player.ammo, 0);
});

test('l’aquila avverte, picchia e ritorna se Rafa si sposta', () => {
  const world = arena(['....E', '', '', '.P.................F']);
  const events = run(world, {}, 0.1);
  assert.equal(count(events, 'screech'), 1);
  run(world, { right: true, run: true }, 1.2);
  run(world, {}, 2.5);
  assert.equal(world.status, 'playing');
  assert.equal(world.enemies[0].state, 'patrol');
});

test('raggiungere il traguardo vince e premia il tempo rimasto', () => {
  const world = arena(['.P.o..F']);
  run(world, { right: true }, 2);
  assert.equal(world.status, 'won');
  assert.ok(world.score > SR.config.score.coin);
});

test('stelle, vite e record', () => {
  assert.deepEqual([SR.starsFor(0, 10), SR.starsFor(5, 10), SR.starsFor(10, 10)], [1, 2, 3]);

  const game = SR.createRun(0);
  assert.deepEqual([SR.loseLife(game), SR.loseLife(game), SR.loseLife(game)], [true, true, false]);

  let data = { unlocked: 1, records: {} };
  data = SR.storage.mergeResult(data, 'a', 0, { score: 500, time: 20, coins: 5, stars: 2 });
  data = SR.storage.mergeResult(data, 'a', 0, { score: 300, time: 15, coins: 2, stars: 1 });
  assert.equal(data.unlocked, 2);
  assert.deepEqual(data.records.a, { score: 500, time: 15, coins: 5, stars: 2 });
});
