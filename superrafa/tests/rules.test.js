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
  stomp.animals[0].speed = 0;
  run(stomp, {}, 0.5);
  assert.equal(stomp.animals[0].alive, false);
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
  assert.equal(armed.animals[0].alive, false);
  assert.equal(armed.player.ammo, 0);
});

test('l’aquila avverte, picchia e ritorna se Rafa si sposta', () => {
  const world = arena(['....E', '', '', '.P.................F']);
  const events = run(world, {}, 0.1);
  assert.equal(count(events, 'screech'), 1);
  run(world, { right: true, run: true }, 1.2);
  run(world, {}, 2.5);
  assert.equal(world.status, 'playing');
  assert.equal(world.animals[0].state, 'patrol');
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

// Spruzza acqua verso destra contro il primo animale dell'arena
function splash(char) {
  const world = arena([`.P..${char}..............F`]);
  world.player.ammo = 1;
  const events = run(world, { shoot: true }, 0.4);
  return { world, events, animal: world.animals[0] };
}

test('l’acqua fa scappare gatti e maialini, ma non pecore e mucche', () => {
  for (const char of ['K', 'O']) assert.equal(splash(char).animal.alive, false, char);

  const sheep = splash('S');
  assert.equal(sheep.animal.alive, true);
  assert.ok(sheep.animal.fluffy > 0);
  assert.equal(count(sheep.events, 'baa'), 1);

  const cow = splash('V');
  assert.equal(cow.animal.alive, true);
  assert.equal(cow.animal.dir, 1);
  assert.ok(cow.animal.hurry > 0);
});

test('la pecora fa rimbalzare più in alto di un salto, ancora di più se lavata', () => {
  const peak = (fluffy) => {
    const world = arena(['.....P', '', '', '.....S.............F']);
    Object.assign(world.animals[0], { fluffy, wet: 10 });
    let top = 0;
    let bounced = false;
    for (let i = 0; i < 240; i++) {
      SR.stepWorld(world, {}, DT);
      bounced ||= world.events.some((e) => e.type === 'bounce');
      if (bounced) top = Math.max(top, world.player.y);
    }
    assert.ok(bounced);
    assert.equal(world.status, 'playing');
    return top;
  };
  assert.ok(peak(0) > 6);
  assert.ok(peak(5) > peak(0) + 0.8);
});

test('premendo salto accanto a una pecora si rimbalza, camminandole contro no', () => {
  const walking = arena(['.P.S...............F']);
  assert.equal(count(run(walking, { right: true }, 1), 'bounce'), 0);

  const jumping = arena(['..PS...............F']);
  run(jumping, {}, 0.1);
  assert.equal(count(run(jumping, { jump: true }, 0.2), 'bounce'), 1);
  assert.equal(jumping.animals[0].x, 3.5);
});

test('sulla mucca si sta in piedi e ci si muove con lei; di lato non si passa', () => {
  const riding = arena(['.....P', '', '.....V.............F']);
  run(riding, {}, 1.5);
  assert.equal(riding.status, 'playing');
  assert.equal(riding.player.y, riding.animals[0].y + riding.animals[0].h);
  assert.ok(Math.abs(riding.player.x - riding.animals[0].x) < 0.2);

  const blocked = arena(['.P...V.............F']);
  run(blocked, { right: true }, 2);
  assert.equal(blocked.status, 'playing');
  assert.ok(blocked.player.x < blocked.animals[0].x);
});

test('il gatto soffia e balza; il maialino carica', () => {
  const cat = arena(['.P..K..............F']);
  assert.equal(count(run(cat, {}, 1.5), 'meow'), 1);
  assert.equal(cat.deathCause, 'enemy');

  const pig = arena(['.P....O............F']);
  assert.equal(count(run(pig, {}, 1.5), 'oink'), 1);
  assert.equal(pig.deathCause, 'enemy');
});

test('le spine feriscono', () => {
  const world = arena(['.P.X...............F']);
  run(world, { right: true }, 1);
  assert.equal(world.deathCause, 'hazard');
});

test('il fango rallenta e sul ghiaccio si scivola', () => {
  const travel = (surface) => {
    const world = SR.createWorld({ id: 't', segments: [['P..................F', surface.repeat(20)]] });
    run(world, { right: true }, 1.5);
    const released = world.player.x;
    run(world, {}, 0.6);
    return { run: released - 0.5, slide: world.player.x - released };
  };
  assert.ok(travel('m').run < travel('#').run * 0.75);
  assert.ok(travel('i').slide > travel('#').slide * 3);
});

test('le assi fragili crollano poco dopo esserci saliti', () => {
  const world = SR.createWorld({ id: 't', segments: [['P..F', 'CCCC', '....']] });
  run(world, {}, 0.2);
  assert.equal(world.status, 'playing');
  const events = run(world, {}, 1.5);
  assert.equal(count(events, 'collapse'), 1);
  assert.equal(world.deathCause, 'pit');
});

test('la piattaforma mobile trasporta Rafa', () => {
  const world = SR.createWorld({ id: 't', segments: [['.....P....F', '...........', '.....>.....', '...........']] });
  run(world, {}, 0.4);
  const offset = world.player.x - world.platforms[0].x;
  run(world, {}, 0.8);
  assert.equal(world.status, 'playing');
  assert.ok(world.platforms[0].x > 7.5);
  assert.ok(Math.abs(world.player.x - world.platforms[0].x - offset) < 0.05);
});

test('vento e bassa gravità cambiano il movimento', () => {
  const walk = (extra) => {
    const world = arena(['.P.................F'], extra);
    run(world, { right: true }, 1);
    return world.player.x;
  };
  assert.ok(walk({ wind: { speed: -3, period: 4, gust: 2 } }) < walk({}) - 1);

  const peak = (extra) => {
    const world = arena(['.P.................F'], extra);
    let top = 0;
    for (let i = 0; i < 240; i++) {
      SR.stepWorld(world, { jump: true }, DT);
      top = Math.max(top, world.player.y);
    }
    return top;
  };
  assert.ok(peak({ gravityScale: 0.6 }) > peak({}) + 1.5);
});

test('il cuore dà una vita una sola volta per partita', () => {
  const world = arena(['.PH................F']);
  assert.equal(count(run(world, { right: true }, 0.3), 'heart'), 1);
  const game = SR.createRun(0);
  SR.gainLife(game, 'a');
  SR.gainLife(game, 'a');
  assert.equal(game.lives, SR.config.lives + 1);
  for (const id of 'bcdef') SR.gainLife(game, id);
  assert.equal(game.lives, SR.config.maxLives);
});

