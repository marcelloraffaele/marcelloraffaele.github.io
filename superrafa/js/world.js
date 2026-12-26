(function (SR) {
  'use strict';

  const { config, physics, animals: zoo } = SR;

  function createWorld(def) {
    const level = SR.parseLevel(def);
    const P = config.player;
    const M = config.movingPlatform;

    return {
      id: def.id,
      width: level.width,
      height: level.height,
      tiles: level.tiles,
      player: {
        x: level.start.x,
        y: level.start.y,
        vx: 0,
        vy: 0,
        w: P.width,
        h: P.height,
        facing: 1,
        onGround: true,
        surface: null,
        riding: null,
        launched: false,
        coyote: 0,
        buffer: 0,
        prevJump: false,
        ammo: 0,
        shootCooldown: 0,
      },
      animals: level.animals.map((spawn) => zoo.createAnimal(spawn, def)),
      platforms: level.platforms.map((p) => ({
        axis: p.axis,
        homeX: p.x,
        homeY: p.y + 0.7,
        x: p.x,
        y: p.y + 0.7,
        w: M.width,
        h: 0.3,
        dx: 0,
        dy: 0,
      })),
      coins: level.coins.map((c) => ({ x: c.x, y: c.y, taken: false })),
      pickups: level.guns.map((g) => ({ x: g.x, y: g.y, w: 0.8, h: 0.9, taken: false })),
      hearts: level.hearts.map((h) => ({ x: h.x, y: h.y, w: 0.8, h: 0.9, taken: false })),
      drops: [],
      crumbling: [],
      flag: level.flag,
      gravityScale: def.gravityScale || 1,
      wind: def.wind || null,
      windNow: 0,
      elapsed: 0,
      time: def.time || config.levelTime,
      status: 'playing',
      deathCause: null,
      coinsCollected: 0,
      coinsTotal: level.coins.length + level.tiles.flat().filter((t) => t === '?').length,
      score: 0,
      events: [],
    };
  }

  function emitter(world) {
    return (type, data) => world.events.push({ type, ...data });
  }

  // La riga viene copiata prima di modificarla, così una copia del mondo può condividere le altre
  function setTile(world, x, y, tile) {
    world.tiles[y] = world.tiles[y].slice();
    world.tiles[y][x] = tile;
  }

  function die(world, cause) {
    if (world.status !== 'playing') return;
    world.status = 'dead';
    world.deathCause = cause;
    emitter(world)('death', { cause });
  }

  function collectCoin(world) {
    world.coinsCollected++;
    world.score += config.score.coin;
  }

  function defeat(world, animal, points) {
    animal.alive = false;
    world.score += points;
    emitter(world)('enemyDown', { x: animal.x, y: animal.y + animal.h / 2, enemy: animal.type });
  }

  function updatePlatforms(world) {
    const M = config.movingPlatform;
    const angle = (world.elapsed / M.period) * Math.PI * 2;
    for (const platform of world.platforms) {
      const x = platform.axis === 'x' ? platform.homeX + Math.sin(angle) * M.rangeX : platform.homeX;
      const y = platform.axis === 'y' ? platform.homeY + ((1 - Math.cos(angle)) / 2) * M.rangeY : platform.homeY;
      platform.dx = x - platform.x;
      platform.dy = y - platform.y;
      platform.x = x;
      platform.y = y;
    }
  }

  function carrier(world, riding) {
    return riding && world[riding.list][riding.index];
  }

  // Chi sta sopra una piattaforma o una mucca si muove con lei
  function carryPlayer(world) {
    const p = world.player;
    const c = carrier(world, p.riding);
    if (!c || c.alive === false) return;
    physics.moveX(world, p, c.dx);
    p.y = c.y + c.h;
  }

  function updatePlayer(world, input, dt) {
    const P = config.player;
    const p = world.player;
    const emit = emitter(world);
    const inMud = p.surface === 'm';
    const onIce = p.onGround && p.surface === 'i';

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const max = (input.run ? P.runSpeed : P.walkSpeed) * (inMud && p.onGround ? config.mud.speed : 1);
    let accel = dir === 0 ? P.friction : p.onGround ? P.groundAccel : P.airAccel;
    if (onIce) accel = dir === 0 ? config.ice.friction : config.ice.accel;
    const delta = dir * max - p.vx;
    p.vx += Math.sign(delta) * Math.min(Math.abs(delta), accel * dt);
    if (dir) p.facing = dir;

    const jumpPressed = input.jump && !p.prevJump;
    p.prevJump = !!input.jump;
    p.buffer = jumpPressed ? P.jumpBuffer : Math.max(0, p.buffer - dt);
    p.coyote = p.onGround ? P.coyoteTime : Math.max(0, p.coyote - dt);
    p.jumped = false;

    if (p.buffer > 0 && p.coyote > 0) {
      const base = Math.abs(p.vx) > P.walkSpeed + 1 ? P.runJumpVelocity : P.jumpVelocity;
      p.vy = base * (inMud ? config.mud.jump : 1);
      p.buffer = 0;
      p.coyote = 0;
      p.riding = null;
      p.jumped = true;
      emit('jump');
    }

    // Lasciando il tasto il salto si accorcia, ma non il rimbalzo sulle pecore
    if (p.vy <= 0) p.launched = false;
    const cut = p.vy > 0 && !input.jump && !p.launched ? P.shortJumpGravity : 1;
    p.vy = Math.max(p.vy - P.gravity * world.gravityScale * cut * dt, -P.maxFall);

    if (physics.moveX(world, p, p.vx * dt)) p.vx = 0;
    if (world.wind) {
      const gusting = world.elapsed % world.wind.period < world.wind.gust;
      world.windNow = gusting ? world.wind.speed : 0;
      physics.moveX(world, p, world.windNow * (p.onGround ? 0.4 : 1) * dt);
    }

    const prevBottom = p.y;
    const hit = physics.moveY(world, p, p.vy * dt);
    p.onGround = hit.floor;
    if (hit.floor) {
      p.vy = 0;
      p.surface = surfaceUnder(world);
    }
    if (hit.ceil) {
      p.vy = 0;
      const { x, y } = hit.ceil;
      if (world.tiles[y][x] === '?') {
        setTile(world, x, y, 'U');
        collectCoin(world);
        emit('blockCoin', { x, y });
      } else {
        emit('bump', { x, y });
      }
    }

    p.shootCooldown = Math.max(0, p.shootCooldown - dt);
    if (input.shoot && p.ammo > 0 && p.shootCooldown === 0) {
      p.ammo--;
      p.shootCooldown = config.water.cooldown;
      world.drops.push({
        x: p.x + p.facing * 0.6,
        y: p.y + 0.55,
        w: config.water.size,
        h: config.water.size,
        vx: p.facing * config.water.speed,
        vy: 0,
        life: config.water.life,
      });
      emit('shoot');
    }

    return prevBottom;
  }

  function columnsUnder(body) {
    const x0 = Math.floor(body.x - body.w / 2 + 1e-4);
    const x1 = Math.floor(body.x + body.w / 2 - 1e-4);
    return x0 === x1 ? [x0] : [x0, x1];
  }

  function surfaceUnder(world) {
    const p = world.player;
    const ty = Math.floor(p.y - 0.5);
    const center = physics.tileAt(world, Math.floor(p.x), ty);
    if (center !== '.') return center;
    return columnsUnder(p).map((tx) => physics.tileAt(world, tx, ty)).find((t) => t !== '.') || null;
  }

  // Appoggio su piattaforme mobili e mucche (che dai lati non si attraversano)
  function resolveCarriers(world, prevBottom) {
    const p = world.player;
    let riding = null;
    const check = (list, body, index) => {
      if (Math.abs(p.x - body.x) * 2 >= p.w + body.w) return;
      const top = body.y + body.h;
      if (p.vy <= 0 && p.y <= top && prevBottom >= top - body.dy - 0.1) {
        p.y = top;
        p.vy = 0;
        p.onGround = true;
        p.surface = null;
        riding = { list, index };
      } else if (list === 'animals' && physics.overlaps(p, body)) {
        const side = p.x < body.x ? -1 : 1;
        physics.moveX(world, p, body.x + (side * (p.w + body.w)) / 2 - p.x);
        p.vx = 0;
        body.dir = -side;
      }
    };
    world.platforms.forEach((platform, i) => check('platforms', platform, i));
    world.animals.forEach((a, i) => a.alive && zoo.kinds[a.type].solid && check('animals', a, i));
    p.riding = riding;
  }

  // Le assi fragili cadono poco dopo che Rafa ci ha messo piede
  function updateCrumbling(world, dt) {
    const p = world.player;
    if (p.onGround && !p.riding) {
      const ty = Math.floor(p.y - 0.5);
      for (const tx of columnsUnder(p)) {
        if (physics.tileAt(world, tx, ty) !== 'C' || world.crumbling.some((c) => c.x === tx && c.y === ty)) continue;
        world.crumbling.push({ x: tx, y: ty, timer: config.crumbleDelay });
        emitter(world)('crumble', { x: tx, y: ty });
      }
    }
    world.crumbling = world.crumbling.filter((block) => {
      if (world.tiles[block.y][block.x] !== 'C') return false;
      block.timer -= dt;
      if (block.timer > 0) return true;
      setTile(world, block.x, block.y, '.');
      emitter(world)('collapse', { x: block.x, y: block.y });
      return false;
    });
  }

  function updateDrops(world, dt) {
    const emit = emitter(world);
    for (const d of world.drops) {
      d.vy -= config.water.gravity * world.gravityScale * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      const animal = world.animals.find((a) => a.alive && physics.overlaps(d, a));
      if (animal) {
        d.life = 0;
        emit('splash', { x: d.x, y: d.y });
        const kind = zoo.kinds[animal.type];
        if (kind.washable) defeat(world, animal, config.score.splashKill);
        else kind.onWater(world, animal, d, emit);
      } else if (physics.isSolid(world, Math.floor(d.x), Math.floor(d.y + d.h / 2))) {
        d.life = 0;
        emit('splash', { x: d.x, y: d.y });
      }
    }
    world.drops = world.drops.filter((d) => d.life > 0);
  }

  function collectItems(world) {
    const p = world.player;
    const emit = emitter(world);
    for (const coin of world.coins) {
      if (!coin.taken && Math.abs(coin.x - p.x) < p.w / 2 + 0.3 && coin.y > p.y - 0.3 && coin.y < p.y + p.h + 0.3) {
        coin.taken = true;
        collectCoin(world);
        emit('coin', { x: coin.x, y: coin.y });
      }
    }
    for (const gun of world.pickups) {
      if (!gun.taken && physics.overlaps(p, gun)) {
        gun.taken = true;
        p.ammo = config.water.ammo;
        emit('gun', { x: gun.x, y: gun.y });
      }
    }
    for (const heart of world.hearts) {
      if (!heart.taken && physics.overlaps(p, heart)) {
        heart.taken = true;
        emit('heart', { x: heart.x, y: heart.y });
      }
    }
  }

  function touchesHazard(world) {
    const p = world.player;
    for (const tx of [Math.floor(p.x - 0.2), Math.floor(p.x + 0.2)]) {
      for (let ty = Math.floor(p.y + 0.05); ty <= Math.floor(p.y + p.h - 0.2); ty++) {
        if (physics.isHazard(world, tx, ty) && p.y < ty + 0.65) return true;
      }
    }
    return false;
  }

  function resolveContacts(world, input, prevBottom) {
    const p = world.player;
    const emit = emitter(world);

    for (const animal of world.animals) {
      const kind = zoo.kinds[animal.type];
      if (!animal.alive || kind.solid) continue;
      // Area di contatto ridotta per i pericoli (niente sfioramenti punitivi), generosa per le pecore
      const margin = kind.hostile ? -0.2 : 0.3;
      const hitbox = { x: animal.x, y: animal.y, w: animal.w + margin, h: animal.h - 0.1 };
      if (!physics.overlaps(p, hitbox)) continue;
      const fromAbove = p.vy < 0 && prevBottom >= animal.y + animal.h * (kind.hostile ? 0.6 : 0.25);
      if (!kind.hostile) {
        // Si rimbalza cadendoci sopra, oppure saltando quando le si è accanto
        if (fromAbove || p.jumped) kind.bounce(world, animal, input, emit);
      } else if (kind.stompable && fromAbove) {
        defeat(world, animal, config.score.stomp);
        p.vy = input.jump ? config.player.stompBounceHeld : config.player.stompBounce;
        p.onGround = false;
      } else {
        die(world, 'enemy');
      }
    }

    if (touchesHazard(world)) die(world, 'hazard');
    if (p.y < -2) die(world, 'pit');

    if (world.status === 'playing' && p.x >= world.flag.x - 0.2) {
      world.status = 'won';
      world.score += Math.ceil(world.time) * config.score.secondLeft;
      emit('win');
    }
  }

  // Avanza la simulazione di un passo; world.events contiene ciò che è successo
  function stepWorld(world, input, dt) {
    world.events = [];
    if (world.status !== 'playing') return world;

    world.time = Math.max(0, world.time - dt);
    world.elapsed += dt;
    updatePlatforms(world);
    const emit = emitter(world);
    for (const animal of world.animals) {
      if (animal.alive) zoo.updateAnimal(world, animal, dt, emit);
    }
    carryPlayer(world);
    const prevBottom = updatePlayer(world, input, dt);
    resolveCarriers(world, prevBottom);
    updateCrumbling(world, dt);
    updateDrops(world, dt);
    collectItems(world);
    resolveContacts(world, input, prevBottom);
    if (world.time <= 0) die(world, 'time');
    return world;
  }

  function starsFor(collected, total) {
    if (collected >= total) return 3;
    return collected >= total / 2 ? 2 : 1;
  }

  function createRun(levelIndex) {
    return { levelIndex, lives: config.lives, hearts: [] };
  }

  // true se restano vite e il livello va ripetuto
  function loseLife(run) {
    run.lives = Math.max(0, run.lives - 1);
    return run.lives > 0;
  }

  // Il cuore di un livello vale una sola volta per partita
  function gainLife(run, levelId) {
    if (run.hearts.includes(levelId)) return;
    run.hearts.push(levelId);
    run.lives = Math.min(config.maxLives, run.lives + 1);
  }

  SR.createWorld = createWorld;
  SR.stepWorld = stepWorld;
  SR.starsFor = starsFor;
  SR.createRun = createRun;
  SR.loseLife = loseLife;
  SR.gainLife = gainLife;
})(globalThis.SR);
