'use strict';

const test = require('node:test');
const assert = require('node:assert');
const SR = require('./load.js');
const { solve } = require('./solver.js');

for (const def of SR.levels) {
  test(`"${def.name}" si completa senza farsi colpire e con margine sul tempo`, () => {
    const result = solve(def);
    assert.ok(result.solved, `bloccato vicino a ${JSON.stringify(result.furthest)} (${result.explored} stati)`);
    // Un giocatore è più lento del bot: deve avere almeno il doppio del tempo
    const used = SR.createWorld(def).time - result.world.time;
    assert.ok(used <= result.world.time, `al bot servono ${used.toFixed(1)} s`);
  });

  test(`"${def.name}": righe allineate e tutto poggia correttamente`, () => {
    def.segments.forEach((segment, i) => {
      assert.equal(new Set(segment.map((row) => row.length)).size, 1, `segmento ${i} con righe disuguali`);
    });
    const world = SR.createWorld(def);
    const solidAt = (x, y) => SR.physics.isSolid(world, Math.floor(x), Math.floor(y));
    for (const coin of world.coins) assert.ok(!solidAt(coin.x, coin.y), `moneta nel muro a ${coin.x},${coin.y}`);
    const grounded = [world.player, ...world.animals.filter((a) => !SR.animals.kinds[a.type].flies)];
    for (const body of grounded) {
      assert.ok(SR.physics.isSupport(world, Math.floor(body.x), body.y - 1), `senza appoggio a x=${body.x}`);
    }
  });
}

test('ci sono dieci livelli con identificativi diversi', () => {
  assert.equal(SR.levels.length, 10);
  assert.equal(new Set(SR.levels.map((l) => l.id)).size, 10);
});
