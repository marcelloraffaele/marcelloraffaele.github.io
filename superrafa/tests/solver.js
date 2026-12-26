'use strict';

// Cerca una sequenza di comandi che porta Rafa al traguardo senza farsi colpire
const SR = require('./load.js');

const STEPS_PER_ACTION = 12; // 0,1 s

const ACTIONS = [
  { right: true, run: true },
  { right: true, run: true, jump: true },
  { right: true, run: true, shoot: true },
  { right: true },
  { right: true, jump: true },
  {},
  { jump: true },
  { left: true },
  { left: true, jump: true },
];

function clone(world) {
  const copy = (list) => list.map((item) => ({ ...item }));
  return {
    ...world,
    tiles: world.tiles.slice(), // le righe vengono copiate dal gioco solo se cambiano
    player: { ...world.player },
    animals: copy(world.animals),
    platforms: copy(world.platforms),
    coins: copy(world.coins),
    pickups: copy(world.pickups),
    hearts: copy(world.hearts),
    drops: copy(world.drops),
    crumbling: copy(world.crumbling),
    events: [],
  };
}

function key(world) {
  const p = world.player;
  const periodic = world.platforms.length > 0 || world.wind;
  return [
    Math.round(p.x * 3),
    Math.round(p.y * 3),
    Math.round(p.vy / 4),
    Math.round(p.vx / 3),
    p.onGround ? 1 : 0,
    p.prevJump ? 1 : 0,
    p.ammo > 0 ? 1 : 0,
    p.riding ? 1 : 0,
    periodic ? Math.floor(world.elapsed * 2.5) : Math.round((world.flag.x - p.x) / 12 + world.time),
    world.animals.map((a) => (a.alive ? 1 : 0)).join(''),
  ].join(',');
}

class Heap {
  items = [];
  push(value, priority) {
    const a = this.items;
    a.push({ value, priority });
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent].priority >= a[i].priority) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let best = i;
        if (l < a.length && a[l].priority > a[best].priority) best = l;
        if (r < a.length && a[r].priority > a[best].priority) best = r;
        if (best === i) break;
        [a[best], a[i]] = [a[i], a[best]];
        i = best;
      }
    }
    return top.value;
  }
  get size() {
    return this.items.length;
  }
}

function solve(def, { maxNodes = 120000 } = {}) {
  const start = SR.createWorld(def);
  const open = new Heap();
  const seen = new Set();
  let furthest = { x: start.player.x, y: start.player.y };
  open.push({ world: start, path: null }, 0);

  for (let n = 0; n < maxNodes && open.size; n++) {
    const node = open.pop();
    for (const action of ACTIONS) {
      const world = clone(node.world);
      for (let i = 0; i < STEPS_PER_ACTION && world.status === 'playing'; i++) {
        SR.stepWorld(world, action, SR.config.step);
      }
      if (world.status === 'dead') continue;
      const path = { action, previous: node.path };
      if (world.status === 'won') {
        const actions = [];
        for (let step = path; step; step = step.previous) actions.push(step.action);
        return { solved: true, world, path: actions.reverse() };
      }
      const k = key(world);
      if (seen.has(k)) continue;
      seen.add(k);
      if (world.player.x > furthest.x) furthest = { x: world.player.x, y: world.player.y };
      open.push({ world, path }, world.player.x + world.time * 2);
    }
  }
  return { solved: false, furthest, explored: seen.size };
}

module.exports = { solve, STEPS_PER_ACTION };
