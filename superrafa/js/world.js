(function (SR) {
  'use strict';

  const { config, physics } = SR;

  function createWorld(def) {
    const level = SR.parseLevel(def);
    const P = config.player;
    const enemies = [
      ...level.wolves.map((w) => ({
        type: 'wolf',
        x: w.x,
        y: w.y,
        vx: 0,
        vy: 0,
        w: config.wolf.width,
        h: config.wolf.height,
        dir: -1,
        speed: def.wolfSpeed || config.wolf.speed,
        onGround: false,
        active: false,
        alive: true,
      })),
      ...level.eagles.map((e) => ({
        type: 'eagle',
        x: e.x,
        y: e.y,
        w: config.eagle.width,
        h: config.eagle.height,
        dir: -1,
        homeX: e.x,
        homeY: e.y,
        vx: 0,
        vy: 0,
        state: 'patrol',
        phase: 0,
        timer: 0,
        cooldown: 0,
        alive: true,
      })),
    ];

    return {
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
        coyote: 0,
        buffer: 0,
        prevJump: false,
        ammo: 0,
        shootCooldown: 0,
      },
      enemies,
      coins: level.coins.map((c) => ({ x: c.x, y: c.y, taken: false })),
      pickups: level.guns.map((g) => ({ x: g.x, y: g.y, w: 0.8, h: 0.9, taken: false })),
      drops: [],
      flag: level.flag,
      time: def.time || config.levelTime,
      status: 'playing',
      deathCause: null,
      coinsCollected: 0,
      coinsTotal: level.coins.length + level.tiles.flat().filter((t) => t === '?').length,
      score: 0,
      events: [],
    };
  }

  function emit(world, type, data) {
    world.events.push({ type, ...data });
  }

  function die(world, cause) {
    if (world.status !== 'playing') return;
    world.status = 'dead';
    world.deathCause = cause;
    emit(world, 'death', { cause });
  }

  function collectCoin(world) {
    world.coinsCollected++;
    world.score += config.score.coin;
  }

  function killEnemy(world, enemy, points) {
    enemy.alive = false;
    world.score += points;
    emit(world, 'enemyDown', { x: enemy.x, y: enemy.y + enemy.h / 2, enemy: enemy.type });
  }

  function updatePlayer(world, input, dt) {
    const P = config.player;
    const p = world.player;

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * (input.run ? P.runSpeed : P.walkSpeed);
    const accel = dir === 0 ? P.friction : p.onGround ? P.groundAccel : P.airAccel;
    const delta = target - p.vx;
    p.vx += Math.sign(delta) * Math.min(Math.abs(delta), accel * dt);
    if (dir) p.facing = dir;

    const jumpPressed = input.jump && !p.prevJump;
    p.prevJump = !!input.jump;
    p.buffer = jumpPressed ? P.jumpBuffer : Math.max(0, p.buffer - dt);
    p.coyote = p.onGround ? P.coyoteTime : Math.max(0, p.coyote - dt);

    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = Math.abs(p.vx) > P.walkSpeed + 1 ? P.runJumpVelocity : P.jumpVelocity;
      p.buffer = 0;
      p.coyote = 0;
      emit(world, 'jump', {});
    }

    const gravity = P.gravity * (p.vy > 0 && !input.jump ? P.shortJumpGravity : 1);
    p.vy = Math.max(p.vy - gravity * dt, -P.maxFall);

    if (physics.moveX(world, p, p.vx * dt)) p.vx = 0;
    const prevBottom = p.y;
    const hit = physics.moveY(world, p, p.vy * dt);
    p.onGround = hit.floor;
    if (hit.floor) p.vy = 0;
    if (hit.ceil) {
      p.vy = 0;
      const { x, y } = hit.ceil;
      if (world.tiles[y][x] === '?') {
        world.tiles[y][x] = 'U';
        collectCoin(world);
        emit(world, 'blockCoin', { x, y });
      } else {
        emit(world, 'bump', { x, y });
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
      emit(world, 'shoot', {});
    }

    return prevBottom;
  }

  function updateWolf(world, wolf, dt) {
    if (!wolf.active) {
      if (wolf.x - world.player.x > config.wolf.activationRange) return;
      wolf.active = true;
    }
    wolf.vy = Math.max(wolf.vy - config.player.gravity * dt, -config.player.maxFall);
    const hit = physics.moveY(world, wolf, wolf.vy * dt);
    wolf.onGround = hit.floor;
    if (hit.floor) wolf.vy = 0;

    if (wolf.onGround) {
      const ahead = wolf.x + wolf.dir * (wolf.w / 2 + 0.05);
      if (!physics.isSupport(world, Math.floor(ahead), Math.floor(wolf.y - 0.1))) wolf.dir = -wolf.dir;
    }
    wolf.vx = wolf.dir * wolf.speed;
    if (physics.moveX(world, wolf, wolf.vx * dt)) wolf.dir = -wolf.dir;
    if (wolf.y < -3) wolf.alive = false;
  }

  function flyTowards(eagle, x, y, speed, dt) {
    const dx = x - eagle.x;
    const dy = y - eagle.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    if (dist <= step) {
      eagle.x = x;
      eagle.y = y;
      return true;
    }
    eagle.x += (dx / dist) * step;
    eagle.y += (dy / dist) * step;
    eagle.dir = dx >= 0 ? 1 : -1;
    return false;
  }

  // Volo a onda, avvertimento, picchiata sul punto in cui si trovava Rafa, ritorno
  function updateEagle(world, eagle, dt) {
    const E = config.eagle;
    const p = world.player;

    if (eagle.state === 'patrol') {
      eagle.phase += dt;
      const x = eagle.homeX + Math.sin(eagle.phase * 1.4) * E.patrolRange;
      eagle.dir = x >= eagle.x ? 1 : -1;
      eagle.x = x;
      eagle.y = eagle.homeY + Math.sin(eagle.phase * 3) * 0.25;
      eagle.cooldown = Math.max(0, eagle.cooldown - dt);
      if (eagle.cooldown === 0 && Math.abs(p.x - eagle.x) < E.sightRange && p.y < eagle.y - 1) {
        eagle.state = 'warn';
        eagle.timer = E.warnTime;
        emit(world, 'screech', { x: eagle.x, y: eagle.y });
      }
    } else if (eagle.state === 'warn') {
      eagle.dir = p.x >= eagle.x ? 1 : -1;
      eagle.timer -= dt;
      if (eagle.timer <= 0) {
        eagle.state = 'dive';
        eagle.targetX = p.x;
        eagle.targetY = p.y + 0.4;
      }
    } else if (eagle.state === 'dive') {
      if (flyTowards(eagle, eagle.targetX, eagle.targetY, E.diveSpeed, dt)) eagle.state = 'return';
    } else if (flyTowards(eagle, eagle.homeX, eagle.homeY, E.returnSpeed, dt)) {
      eagle.state = 'patrol';
      eagle.phase = 0;
      eagle.cooldown = E.cooldown;
    }
  }

  function updateDrops(world, dt) {
    for (const d of world.drops) {
      d.vy -= config.water.gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      const enemy = world.enemies.find((e) => e.alive && physics.overlaps(d, e));
      if (enemy) {
        d.life = 0;
        emit(world, 'splash', { x: d.x, y: d.y });
        killEnemy(world, enemy, config.score.splashKill);
      } else if (physics.isSolid(world, Math.floor(d.x), Math.floor(d.y + d.h / 2))) {
        d.life = 0;
        emit(world, 'splash', { x: d.x, y: d.y });
      }
    }
    world.drops = world.drops.filter((d) => d.life > 0);
  }

  function resolveContacts(world, input, prevBottom) {
    const p = world.player;

    for (const coin of world.coins) {
      if (!coin.taken && Math.abs(coin.x - p.x) < p.w / 2 + 0.3 && coin.y > p.y - 0.3 && coin.y < p.y + p.h + 0.3) {
        coin.taken = true;
        collectCoin(world);
        emit(world, 'coin', { x: coin.x, y: coin.y });
      }
    }

    for (const gun of world.pickups) {
      if (!gun.taken && physics.overlaps(p, gun)) {
        gun.taken = true;
        p.ammo = config.water.ammo;
        emit(world, 'gun', { x: gun.x, y: gun.y });
      }
    }

    for (const enemy of world.enemies) {
      if (!enemy.alive) continue;
      // Area di contatto leggermente ridotta, per non punire gli sfioramenti
      const hitbox = { x: enemy.x, y: enemy.y, w: enemy.w - 0.2, h: enemy.h - 0.1 };
      if (!physics.overlaps(p, hitbox)) continue;
      const stomp = enemy.type === 'wolf' && p.vy < 0 && prevBottom >= enemy.y + enemy.h * 0.6;
      if (stomp) {
        killEnemy(world, enemy, config.score.stomp);
        p.vy = input.jump ? config.player.stompBounceHeld : config.player.stompBounce;
        p.onGround = false;
      } else {
        die(world, 'enemy');
      }
    }

    if (p.y < -2) die(world, 'pit');

    if (world.status === 'playing' && p.x >= world.flag.x - 0.2) {
      world.status = 'won';
      world.score += Math.ceil(world.time) * config.score.secondLeft;
      emit(world, 'win', {});
    }
  }

  // Avanza la simulazione di un passo; world.events contiene ciò che è successo
  function stepWorld(world, input, dt) {
    world.events = [];
    if (world.status !== 'playing') return world;

    world.time = Math.max(0, world.time - dt);
    const prevBottom = updatePlayer(world, input, dt);
    for (const enemy of world.enemies) {
      if (!enemy.alive) continue;
      if (enemy.type === 'wolf') updateWolf(world, enemy, dt);
      else updateEagle(world, enemy, dt);
    }
    updateDrops(world, dt);
    resolveContacts(world, input, prevBottom);
    if (world.time <= 0) die(world, 'time');
    return world;
  }

  function starsFor(collected, total) {
    if (collected >= total) return 3;
    return collected >= total / 2 ? 2 : 1;
  }

  function createRun(levelIndex) {
    return { levelIndex, lives: config.lives };
  }

  // true se restano vite e il livello va ripetuto
  function loseLife(run) {
    run.lives = Math.max(0, run.lives - 1);
    return run.lives > 0;
  }

  SR.createWorld = createWorld;
  SR.stepWorld = stepWorld;
  SR.starsFor = starsFor;
  SR.createRun = createRun;
  SR.loseLife = loseLife;
})(globalThis.SR);
