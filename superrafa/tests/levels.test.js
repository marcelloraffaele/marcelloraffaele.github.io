'use strict';

const test = require('node:test');
const assert = require('node:assert');
const SR = require('./load.js');
const { solve } = require('./solver.js');

for (const def of SR.levels) {
  test(`"${def.name}" si completa entro il tempo senza farsi colpire`, () => {
    const result = solve(def);
    assert.ok(result.solved, `bloccato a x=${result.furthest} (${result.explored} stati)`);
    assert.ok(result.world.time > 0);
  });

  test(`"${def.name}": monete, lupi e partenza poggiano correttamente`, () => {
    const world = SR.createWorld(def);
    const solidAt = (x, y) => SR.physics.isSolid(world, Math.floor(x), Math.floor(y));
    for (const coin of world.coins) assert.ok(!solidAt(coin.x, coin.y), `moneta nel muro a ${coin.x},${coin.y}`);
    const grounded = [world.player, ...world.enemies.filter((e) => e.type === 'wolf')];
    for (const body of grounded) {
      assert.ok(SR.physics.isSupport(world, Math.floor(body.x), body.y - 1), `senza appoggio a x=${body.x}`);
    }
  });
}
