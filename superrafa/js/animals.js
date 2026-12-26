// Comportamento degli animali. Per aggiungerne uno: una voce in "kinds", un carattere nel parser
// e un modello in models.js.
//   hostile    toccarlo costa una vita
//   stompable  si elimina saltandogli sopra
//   washable   l'acqua lo fa scappare
//   solid      ci si sale sopra e non si attraversa
(function (SR) {
  'use strict';

  const { config, physics } = SR;

  function fall(world, a, dt) {
    const gravity = config.player.gravity * world.gravityScale;
    a.vy = Math.max(a.vy - gravity * dt, -config.player.maxFall);
    const hit = physics.moveY(world, a, a.vy * dt);
    a.onGround = hit.floor;
    if (hit.floor) a.vy = 0;
  }

  function safeGround(world, x, y) {
    const tx = Math.floor(x);
    return physics.isSupport(world, tx, Math.floor(y - 0.1)) && !physics.isHazard(world, tx, Math.floor(y + 0.1));
  }

  // Avanza girandosi a muri, bordi e spine. Restituisce true se ha dovuto fermarsi
  function walk(world, a, speed, dt) {
    let blocked = false;
    if (a.onGround && !safeGround(world, a.x + a.dir * (a.w / 2 + 0.05), a.y)) {
      a.dir = -a.dir;
      blocked = true;
    }
    a.vx = a.dir * speed;
    if (physics.moveX(world, a, a.vx * dt)) {
      a.dir = -a.dir;
      blocked = true;
    }
    return blocked;
  }

  // Come walk, ma senza allontanarsi troppo dal punto di partenza
  function patrol(world, a, speed, range, dt) {
    if ((a.x - a.homeX) * a.dir > range) a.dir = -a.dir;
    walk(world, a, speed, dt);
  }

  function flyTowards(a, x, y, speed, dt) {
    const dx = x - a.x;
    const dy = y - a.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    if (dist <= step) {
      a.x = x;
      a.y = y;
      return true;
    }
    a.x += (dx / dist) * step;
    a.y += (dy / dist) * step;
    a.dir = dx >= 0 ? 1 : -1;
    return false;
  }

  const kinds = {
    wolf: {
      hostile: true,
      stompable: true,
      washable: true,
      init(a, def) {
        a.speed = def.wolfSpeed || config.wolf.speed;
      },
      update(world, a, dt) {
        fall(world, a, dt);
        walk(world, a, a.speed, dt);
      },
    },

    cat: {
      hostile: true,
      stompable: true,
      washable: true,
      init(a) {
        Object.assign(a, { state: 'sit', timer: 0, cooldown: 0 });
      },
      // Aspetta seduto, soffia e poi balza verso Rafa
      update(world, a, dt, emit) {
        const C = config.cat;
        const p = world.player;
        fall(world, a, dt);
        if (a.state === 'sit') {
          a.cooldown = Math.max(0, a.cooldown - dt);
          const dx = p.x - a.x;
          a.dir = dx >= 0 ? 1 : -1;
          if (a.onGround && a.cooldown === 0 && Math.abs(dx) < C.sight && Math.abs(dx) > 0.5 && Math.abs(p.y - a.y) < 2.5) {
            a.state = 'crouch';
            a.timer = C.warn;
            emit('meow', { x: a.x, y: a.y });
          }
        } else if (a.state === 'crouch') {
          a.timer -= dt;
          if (a.timer > 0) return;
          a.dir = p.x >= a.x ? 1 : -1;
          const airtime = (2 * C.pounceJump) / (config.player.gravity * world.gravityScale);
          // Non salta se finirebbe nel vuoto
          if (safeGround(world, a.x + a.dir * C.pounceSpeed * airtime, a.y)) {
            a.state = 'pounce';
            a.vy = C.pounceJump;
            a.onGround = false;
          } else {
            a.state = 'sit';
            a.cooldown = C.cooldown;
          }
        } else {
          physics.moveX(world, a, a.dir * C.pounceSpeed * dt);
          if (a.onGround) {
            a.state = 'sit';
            a.cooldown = C.cooldown;
          }
        }
      },
    },

    piglet: {
      hostile: true,
      stompable: true,
      washable: true,
      init(a) {
        Object.assign(a, { state: 'roam', timer: 0, cooldown: 0 });
      },
      // Grufola, poi quando vede Rafa parte alla carica
      update(world, a, dt, emit) {
        const C = config.piglet;
        const p = world.player;
        fall(world, a, dt);
        if (a.state === 'roam') {
          a.cooldown = Math.max(0, a.cooldown - dt);
          patrol(world, a, C.speed, C.range, dt);
          const dx = p.x - a.x;
          if (a.onGround && a.cooldown === 0 && Math.abs(p.y - a.y) < 1 && Math.abs(dx) < C.sight) {
            a.state = 'charge';
            a.dir = dx >= 0 ? 1 : -1;
            a.timer = C.chargeTime;
            emit('oink', { x: a.x, y: a.y });
          }
        } else if (a.state === 'charge') {
          a.timer -= dt;
          if (walk(world, a, C.chargeSpeed, dt) || a.timer <= 0) {
            a.state = 'rest';
            a.timer = C.rest;
          }
        } else {
          a.timer -= dt;
          if (a.timer <= 0) {
            a.state = 'roam';
            a.cooldown = C.rest;
          }
        }
      },
    },

    sheep: {
      hostile: false,
      washable: false,
      init(a) {
        Object.assign(a, { wet: 0, fluffy: 0 });
      },
      // Sta ferma a brucare: un trampolino facile da centrare
      update(world, a, dt) {
        fall(world, a, dt);
        a.fluffy = Math.max(0, a.fluffy - dt);
        a.wet = Math.max(0, a.wet - dt);
        a.dir = world.player.x >= a.x ? 1 : -1;
      },
      // La lana lavata si gonfia: il rimbalzo diventa più alto
      onWater(world, a, drop, emit) {
        a.wet = config.sheep.wetTime;
        a.fluffy = config.sheep.fluffyTime;
        emit('baa', { x: a.x, y: a.y });
      },
      bounce(world, a, input, emit) {
        const C = config.sheep;
        const p = world.player;
        const held = input.jump;
        if (a.fluffy > 0) p.vy = held ? C.fluffyBounceHeld : C.fluffyBounce;
        else p.vy = held ? C.bounceHeld : C.bounce;
        p.launched = true;
        p.onGround = false;
        emit('bounce', { x: a.x, y: a.y + a.h });
      },
    },

    cow: {
      hostile: false,
      washable: false,
      solid: true,
      init(a, def) {
        Object.assign(a, { hurry: 0, hops: !!def.cowsHop, hopTimer: config.cow.hopEvery });
      },
      update(world, a, dt) {
        const C = config.cow;
        if (a.hops && a.onGround) {
          a.hopTimer -= dt;
          if (a.hopTimer <= 0) {
            a.vy = C.hop;
            a.hopTimer = C.hopEvery;
          }
        }
        fall(world, a, dt);
        if (a.hurry > 0) {
          a.hurry = Math.max(0, a.hurry - dt);
          walk(world, a, C.speed * C.hurryFactor, dt);
        } else {
          patrol(world, a, C.speed, C.range, dt);
        }
      },
      onWater(world, a, drop, emit) {
        a.dir = drop.vx >= 0 ? 1 : -1;
        a.hurry = config.cow.hurryTime;
        emit('moo', { x: a.x, y: a.y });
      },
    },

    eagle: {
      hostile: true,
      stompable: false,
      washable: true,
      flies: true,
      init(a) {
        Object.assign(a, { state: 'patrol', phase: 0, timer: 0, cooldown: 0 });
      },
      // Volo a onda, avvertimento, picchiata sul punto in cui si trovava Rafa, ritorno
      update(world, a, dt, emit) {
        const E = config.eagle;
        const p = world.player;
        if (a.state === 'patrol') {
          a.phase += dt;
          const x = a.homeX + Math.sin(a.phase * 1.4) * E.patrolRange;
          a.dir = x >= a.x ? 1 : -1;
          a.x = x;
          a.y = a.homeY + Math.sin(a.phase * 3) * 0.25;
          a.cooldown = Math.max(0, a.cooldown - dt);
          if (a.cooldown === 0 && Math.abs(p.x - a.x) < E.sightRange && p.y < a.y - 1) {
            a.state = 'warn';
            a.timer = E.warnTime;
            emit('screech', { x: a.x, y: a.y });
          }
        } else if (a.state === 'warn') {
          a.dir = p.x >= a.x ? 1 : -1;
          a.timer -= dt;
          if (a.timer <= 0) {
            a.state = 'dive';
            a.targetX = p.x;
            a.targetY = p.y + 0.4;
          }
        } else if (a.state === 'dive') {
          if (flyTowards(a, a.targetX, a.targetY, E.diveSpeed, dt)) a.state = 'return';
        } else if (flyTowards(a, a.homeX, a.homeY, E.returnSpeed, dt)) {
          a.state = 'patrol';
          a.phase = 0;
          a.cooldown = E.cooldown;
        }
      },
    },
  };

  function createAnimal(spawn, def) {
    const size = config[spawn.type];
    const animal = {
      type: spawn.type,
      x: spawn.x,
      y: spawn.y,
      w: size.width,
      h: size.height,
      homeX: spawn.x,
      homeY: spawn.y,
      vx: 0,
      vy: 0,
      dx: 0,
      dy: 0,
      dir: -1,
      onGround: false,
      active: false,
      alive: true,
    };
    kinds[spawn.type].init(animal, def);
    return animal;
  }

  function updateAnimal(world, a, dt, emit) {
    const kind = kinds[a.type];
    if (!a.active) {
      if (!kind.flies && a.x - world.player.x > config.activationRange) return;
      a.active = true;
    }
    const { x, y } = a;
    kind.update(world, a, dt, emit);
    a.dx = a.x - x;
    a.dy = a.y - y;
    if (a.y < -3) a.alive = false;
  }

  SR.animals = { kinds, createAnimal, updateAnimal };
})(globalThis.SR);
