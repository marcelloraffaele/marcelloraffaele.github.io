(function (SR) {
  'use strict';

  const FOV = 30;
  const MIN_VIEW_HEIGHT = 12.5;
  const MIN_VIEW_WIDTH = 18;

  SR.createRenderer = function (THREE, canvas) {
    const models = SR.createModels(THREE);
    const themes = SR.createThemes(THREE, models);
    const { mat, box, sphere, add } = models;

    const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
    gl.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    gl.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);

    const sky = new THREE.HemisphereLight(0xffffff, 0x6a5a40, 1.7);
    const sun = new THREE.DirectionalLight(0xfff2d8, 1.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 60 });
    // Lanterna che segue Rafa nei livelli notturni
    const lantern = new THREE.PointLight(0xffc56b, 0, 11, 1.5);
    scene.add(sky, sun, sun.target, lantern);

    function canvasTexture(draw) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      draw(c.getContext('2d'));
      const texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    function blockTexture(background, symbol) {
      return canvasTexture((ctx) => {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, 64, 64);
        ctx.strokeStyle = '#5a3200';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, 58, 58);
        ctx.fillStyle = '#5a3200';
        ctx.font = 'bold 46px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(symbol, 32, 35);
      });
    }

    const brickTexture = canvasTexture((ctx) => {
      ctx.fillStyle = '#c4622d';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#5d2a12';
      for (let row = 0; row < 4; row++) {
        ctx.fillRect(0, row * 16, 64, 3);
        for (let x = row % 2 ? 16 : 0; x < 64; x += 32) ctx.fillRect(x, row * 16, 3, 16);
      }
    });
    const brickMaterial = new THREE.MeshStandardMaterial({ map: brickTexture });
    const questionMaterial = new THREE.MeshStandardMaterial({ map: blockTexture('#ffc21a', '?'), emissive: 0x3a2500 });
    const usedMaterial = new THREE.MeshStandardMaterial({ map: blockTexture('#8a6a4a', '') });

    const particles = Array.from({ length: 110 }, () => {
      const mesh = new THREE.Mesh(sphere(0.08), mat(0xffffff));
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, vx: 0, vy: 0, gravity: 9, stretch: 1, life: 0 };
    });
    let nextParticle = 0;

    function particle(x, y, color, vx, vy, { life = 0.45, gravity = 9, stretch = 1 } = {}) {
      const p = particles[nextParticle++ % particles.length];
      p.mesh.material = mat(color, { emissive: color, emissiveIntensity: 0.3 });
      p.mesh.position.set(x, y, 0.4);
      p.mesh.visible = true;
      Object.assign(p, { vx, vy, life, gravity, stretch });
    }

    function burst(x, y, color, count, speed = 4) {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const v = speed * (0.5 + Math.random() * 0.5);
        particle(x, y, color, Math.cos(angle) * v, Math.sin(angle) * v);
      }
    }

    let view = null;
    let size = { width: 0, height: 0 };
    let clock = 0;

    function instances(parent, geometry, material, positions) {
      const mesh = new THREE.InstancedMesh(geometry, material, Math.max(positions.length, 1));
      const matrix = new THREE.Matrix4();
      positions.forEach(([x, y, z = 0], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, y, z)));
      mesh.count = positions.length;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function place(parent, object, x, y, z = 0) {
      object.position.set(x, y, z);
      parent.add(object);
      return object;
    }

    function buildTiles(group, world, theme) {
      const cells = { soil: [], tops: [], ice: [], mud: [], bricks: [], platforms: [], pits: [], windows: [] };
      const blocks = new Map(); // blocchi "?" e assi: hanno una mesh propria perché si muovono
      const brickIndex = new Map();
      const support = (t) => t === '#' || t === 'i' || t === 'm';

      for (let x = -6; x < world.width + 6; x++) {
        const inside = x >= 0 && x < world.width;
        const column = inside ? x : x < 0 ? 0 : world.width - 1;
        // Sotto il terreno il suolo continua, altrimenti si riempie il buco
        if (support(world.tiles[0][column])) {
          for (let y = -4; y < 0; y++) cells.soil.push([x + 0.5, y + 0.5]);
        } else if (theme.pit !== null && world.tiles[0][column] === '.') {
          cells.pits.push([x + 0.5, -0.7]);
        }
        for (let y = 0; y < world.height; y++) {
          const tile = world.tiles[y][column];
          if (!inside && !support(tile)) continue;
          const at = [x + 0.5, y + 0.5];
          const open = y + 1 >= world.height || !support(world.tiles[y + 1][column]);
          if (support(tile)) {
            cells.soil.push(at);
            if (tile === 'i') cells.ice.push([x + 0.5, y + 0.89]);
            else if (tile === 'm') cells.mud.push([x + 0.5, y + 0.9]);
            else if (open) cells.tops.push([x + 0.5, y + 0.91]);
            if (theme.windows && (x * 7 + y * 13) % 9 === 0) cells.windows.push([x + 0.5, y + 0.45, 0.76]);
          } else if (tile === 'B') {
            brickIndex.set(`${x},${y}`, cells.bricks.length);
            cells.bricks.push(at);
          } else if (tile === '-') {
            cells.platforms.push([x + 0.5, y + 0.85]);
          } else if (tile === '?') {
            const mesh = place(group, new THREE.Mesh(box(0.98, 0.98, 1.2), questionMaterial), x + 0.5, y + 0.5);
            mesh.castShadow = mesh.receiveShadow = true;
            blocks.set(`${x},${y}`, mesh);
          } else if (tile === 'C') {
            const plank = new THREE.Group();
            const wood = mat(theme.plank || 0xa56b34);
            add(plank, box(0.94, 0.3, 1.2), wood, 0, 0.35, 0);
            add(plank, box(0.14, 0.7, 0.14), mat(0x4a2c14), 0, -0.15, -0.45);
            blocks.set(`${x},${y}`, place(group, plank, x + 0.5, y + 0.5));
          } else if (tile === 'X') {
            const hazard = theme.cactus ? models.cactus() : models.spikes(theme.spikes || 0x9aa0b5);
            place(group, hazard, x + 0.5, y);
          }
        }
      }

      const glow = theme.glow ? { emissive: theme.pit, emissiveIntensity: 0.75 } : {};
      instances(group, box(1, 1, 1.5), mat(theme.soil), cells.soil);
      instances(group, box(1.02, 0.2, 1.56), mat(theme.top), cells.tops);
      instances(group, box(1.01, 0.24, 1.55), mat(0x8fdcff, { roughness: 0.05, metalness: 0.2 }), cells.ice);
      instances(group, box(1.01, 0.22, 1.55), mat(0x4a2e17, { roughness: 0.25 }), cells.mud);
      const brickMesh = instances(group, box(0.98, 0.98, 1.2), brickMaterial, cells.bricks);
      instances(group, box(0.98, 0.3, 1.2), mat(theme.cloudPlatforms ? 0xffffff : 0xb9813f), cells.platforms);
      instances(group, box(1, 1, 1.4), mat(theme.pit || 0x000000, { roughness: 0.3, ...glow }), cells.pits);
      instances(group, box(0.4, 0.5, 0.05), mat(0xffd46b, { emissive: 0xffa31a }), cells.windows);

      return { blocks, brickIndex, brickMesh };
    }

    function movingPlatform(theme, width) {
      const g = new THREE.Group();
      if (theme.cloudPlatforms) {
        const white = mat(0xffffff, { emissive: 0x555577 });
        for (let i = -2; i <= 2; i++) {
          add(g, sphere(0.36), white, (i * width) / 6, 0.1, 0).scale.set(1.1, i % 2 ? 0.85 : 0.6, 1.3);
        }
        add(g, box(width, 0.14, 1.1), white, 0, 0.23, 0);
      } else {
        add(g, box(width, 0.3, 1.2), mat(theme.plank || 0x8a8f9e), 0, 0.15, 0);
        for (const side of [-1, 1]) add(g, box(0.2, 0.34, 1.26), mat(0xffc400), (side * width) / 2.3, 0.15, 0);
      }
      return g;
    }

    function dispose() {
      if (!view) return;
      view.group.traverse((o) => o.isInstancedMesh && o.dispose());
      scene.remove(view.group);
      scene.remove(view.ambient);
    }

    function loadLevel(world, def) {
      dispose();
      const theme = themes[def.theme] || themes.meadow;
      const group = new THREE.Group();
      const ambient = new THREE.Group();
      scene.add(group, ambient);
      scene.background = new THREE.Color(theme.sky);
      scene.fog = new THREE.Fog(theme.sky, 35, 80);
      sky.intensity = theme.dark ? 0.85 : 1.7;
      sun.intensity = theme.dark ? 0.8 : 1.8;
      sun.color.set(theme.dark ? 0xa9bcff : theme.sun || 0xfff2d8);
      lantern.intensity = theme.dark ? 14 : 0;

      theme.build(ambient, world);
      ambient.traverse((o) => (o.receiveShadow = false));
      const tiles = buildTiles(group, world, theme);

      const rafa = models.rafa();
      place(group, rafa.root, world.player.x, world.player.y);
      const animals = world.animals.map((a) => {
        const model = models[a.type]();
        place(group, model.root, a.x, a.y);
        if (model.alert) group.add(model.alert);
        model.fall = 0;
        model.walk = 0;
        return model;
      });
      const platforms = world.platforms.map((p) => place(group, movingPlatform(theme, p.w), p.x, p.y));
      const coins = world.coins.map((c) => place(group, models.coin(), c.x, c.y));
      const pickups = world.pickups.map((g) => {
        const gun = models.gun();
        gun.scale.setScalar(1.6);
        return place(group, gun, g.x, g.y + 0.5);
      });
      const hearts = world.hearts.map((h) => place(group, models.heart(), h.x, h.y + 0.5));
      const flag = models.flag();
      place(group, flag.root, world.flag.x + 0.2, world.flag.y, -0.3);

      view = {
        group,
        ambient,
        rafa,
        animals,
        platforms,
        coins,
        pickups,
        hearts,
        flag,
        ...tiles,
        drops: [],
        pops: [],
        bumps: [],
        falling: [],
        cameraX: null,
        cameraY: null,
        lookAhead: 2,
        walk: 0,
        ended: 0,
      };
    }

    const BURSTS = {
      coin: [0xffd83a, 7, 3],
      splash: [0x4fc3ff, 10, 3.5],
      enemyDown: [0xffffff, 12, 5],
      gun: [0x4fc3ff, 14, 4],
      heart: [0xff4d6d, 14, 4],
      bounce: [0xffffff, 10, 3],
      baa: [0xffffff, 8, 2],
      moo: [0x4fc3ff, 8, 3],
    };

    function handleEvent(world, event) {
      if (BURSTS[event.type]) burst(event.x, event.y + 0.2, ...BURSTS[event.type]);
      else if (event.type === 'jump') burst(world.player.x, world.player.y + 0.05, 0xe8d8b8, 5, 2);
      else if (event.type === 'collapse') {
        const plank = view.blocks.get(`${event.x},${event.y}`);
        if (plank) view.falling.push({ mesh: plank, speed: 0 });
        burst(event.x + 0.5, event.y + 0.8, 0x8a5a2c, 8, 2);
      } else if (event.type === 'blockCoin' || event.type === 'bump') {
        view.bumps.push({ x: event.x, y: event.y, time: 0 });
        const block = view.blocks.get(`${event.x},${event.y}`);
        if (event.type === 'blockCoin' && block) {
          block.material = usedMaterial;
          const coin = place(view.group, models.coin(), event.x + 0.5, event.y + 1.3);
          view.pops.push({ mesh: coin, time: 0 });
        }
      }
    }

    function animateBlocks(world, dt) {
      const matrix = new THREE.Matrix4();
      view.bumps = view.bumps.filter((b) => {
        b.time += dt;
        const offset = Math.sin(Math.min(b.time / 0.18, 1) * Math.PI) * 0.22;
        const key = `${b.x},${b.y}`;
        const block = view.blocks.get(key);
        if (block) block.position.y = b.y + 0.5 + offset;
        else if (view.brickIndex.has(key)) {
          view.brickMesh.setMatrixAt(view.brickIndex.get(key), matrix.makeTranslation(b.x + 0.5, b.y + 0.5 + offset, 0));
          view.brickMesh.instanceMatrix.needsUpdate = true;
        }
        return b.time < 0.18;
      });
      view.pops = view.pops.filter((pop) => {
        pop.time += dt;
        pop.mesh.position.y += 4 * dt;
        pop.mesh.rotation.y += 18 * dt;
        if (pop.time < 0.45) return true;
        view.group.remove(pop.mesh);
        return false;
      });
      // Le assi che stanno per cedere tremano, poi precipitano
      for (const c of world.crumbling) {
        const plank = view.blocks.get(`${c.x},${c.y}`);
        if (plank) plank.rotation.z = Math.sin(clock * 60) * 0.07;
      }
      view.falling = view.falling.filter((f) => {
        f.speed += 20 * dt;
        f.mesh.position.y -= f.speed * dt;
        f.mesh.rotation.z += 3 * dt;
        f.mesh.visible = f.mesh.position.y > -4;
        return f.mesh.visible;
      });
    }

    function animateRafa(world, dt) {
      const p = world.player;
      const { root, legs, arms, weapon } = view.rafa;
      root.position.set(p.x, p.y, 0);
      root.rotation.set(0, p.facing * (Math.PI / 2 - 0.5), 0);
      weapon.visible = p.ammo > 0;

      view.walk += Math.abs(p.vx) * dt * 2.2;
      let swing = Math.abs(p.vx) > 0.3 ? Math.sin(view.walk) * 0.8 : 0;
      if (!p.onGround) swing = 0.7;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      arms[0].rotation.set(p.ammo > 0 ? -1.45 : -swing, 0, 0);
      arms[1].rotation.set(swing, 0, 0);
      if (!p.onGround && p.ammo === 0) arms[0].rotation.x = arms[1].rotation.x = -2.4;

      if (world.status === 'dead') {
        view.ended += dt;
        const t = view.ended;
        root.position.y = Math.max(p.y, -1) + 7 * t - 9 * t * t;
        root.position.z = 1;
        root.rotation.z = t * 8;
      } else if (world.status === 'won') {
        view.ended += dt;
        root.position.y = p.y * Math.max(0, 1 - view.ended * 3) + world.flag.y * Math.min(1, view.ended * 3);
        root.position.y += Math.abs(Math.sin(view.ended * 7)) * 0.6;
        root.rotation.y = 0;
        legs[0].rotation.x = legs[1].rotation.x = 0;
        arms[0].rotation.set(0, 0, -2.6);
        arms[1].rotation.set(0, 0, 2.6);
      }
    }

    // Sconfitti: lupi e aquile si capovolgono, gatti e maialini scappano a saltelli
    function animateDefeated(world, a, model, dt) {
      model.fall += dt;
      const { root } = model;
      if (model.alert) model.alert.visible = false;
      root.visible = model.fall < 1.2;
      root.position.z = 1;
      if (a.type === 'cat' || a.type === 'piglet') {
        const away = a.x >= world.player.x ? 1 : -1;
        root.rotation.y = (away * Math.PI) / 2;
        root.position.x += away * 9 * dt;
        root.position.y = a.y + Math.abs(Math.sin(model.fall * 14)) * 0.5;
      } else {
        root.rotation.z = Math.min(model.fall * 9, Math.PI);
        root.position.y += (4 - model.fall * 20) * dt;
      }
    }

    function animateAnimals(world, dt) {
      world.animals.forEach((a, i) => {
        const model = view.animals[i];
        const { root } = model;
        if (!a.alive) {
          animateDefeated(world, a, model, dt);
          return;
        }
        root.position.set(a.x, a.y, 0);
        root.rotation.y = a.dir * (Math.PI / 2 - 0.25);

        if (a.type === 'eagle') {
          const rate = a.state === 'warn' ? 30 : a.state === 'dive' ? 0 : 9;
          const flap = rate ? Math.sin(clock * rate) * 0.55 : 0.75;
          model.wings[0].rotation.z = -flap;
          model.wings[1].rotation.z = flap;
          root.rotation.x = a.state === 'dive' ? 0.45 : 0;
          model.alert.visible = a.state === 'warn';
          model.alert.position.set(a.x, a.y + 1.1, 0.5);
          return;
        }

        model.walk += dt > 0 ? Math.abs(a.dx) * 9 : 0;
        const swing = Math.sin(model.walk) * 0.6;
        model.legs.forEach((leg, n) => (leg.rotation.x = n === 0 || n === 3 ? swing : -swing));
        if (model.tail) model.tail.rotation.y = Math.sin(clock * 6 + i) * 0.35;

        if (a.type === 'cat') {
          model.body.scale.y = a.state === 'crouch' ? 0.65 : 1;
          model.body.rotation.x = a.state === 'pounce' ? -0.35 : 0;
          root.position.x += a.state === 'crouch' ? Math.sin(clock * 50) * 0.03 : 0;
        } else if (a.type === 'piglet') {
          root.rotation.x = a.state === 'charge' ? 0.18 : 0;
          model.head.rotation.x = a.state === 'rest' ? Math.sin(clock * 14) * 0.15 : 0;
        } else if (a.type === 'sheep') {
          // Bagnata si scuote, poi la lana lavata si gonfia
          const puff = a.wet > 0 ? 0.85 : a.fluffy > 0 ? 1.28 : 1;
          model.fleece.scale.setScalar(model.fleece.scale.x + (puff - model.fleece.scale.x) * Math.min(1, dt * 10));
          root.rotation.z = a.wet > 0 ? Math.sin(clock * 45) * 0.1 : 0;
        } else if (a.type === 'cow') {
          model.head.rotation.x = a.hurry > 0 ? -0.35 : Math.sin(clock * 2 + i) * 0.08;
        }
      });
    }

    function animateDrops(world) {
      while (view.drops.length < world.drops.length) {
        const drop = add(view.group, sphere(0.16), mat(0x39b7ff, { emissive: 0x0a4a80, roughness: 0.1 }));
        view.drops.push(drop);
      }
      view.drops.forEach((mesh, i) => {
        const d = world.drops[i];
        mesh.visible = !!d;
        if (!d) return;
        mesh.position.set(d.x, d.y + d.h / 2, 0.2);
        mesh.scale.set(1.5, 1, 1);
      });
    }

    function animateItems(world) {
      world.platforms.forEach((p, i) => view.platforms[i].position.set(p.x, p.y, 0));
      world.coins.forEach((c, i) => {
        view.coins[i].visible = !c.taken;
        view.coins[i].rotation.y = clock * 3 + c.x;
      });
      const floating = (items, meshes) =>
        items.forEach((item, i) => {
          meshes[i].visible = !item.taken;
          meshes[i].rotation.y = clock * 2;
          meshes[i].position.y = item.y + 0.55 + Math.sin(clock * 3) * 0.1;
        });
      floating(world.pickups, view.pickups);
      floating(world.hearts, view.hearts);
      view.flag.cloth.rotation.y = Math.sin(clock * 3) * 0.25;
    }

    function animateParticles(world, dt) {
      // Strisce di sabbia che mostrano la raffica
      if (world.windNow && dt > 0 && view.cameraX !== null && Math.random() < dt * 45) {
        particle(view.cameraX - Math.sign(world.windNow) * 14, Math.random() * 10 + 1, 0xfff1d0,
          world.windNow * 6, 0, { life: 1.4, gravity: 0, stretch: 9 });
      }
      for (const p of particles) {
        if (!p.mesh.visible) continue;
        p.life -= dt;
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        const s = Math.max(Math.min(p.life / 0.45, 1), 0.05);
        p.mesh.scale.set(s * p.stretch, p.stretch > 1 ? s * 0.3 : s, s);
        p.mesh.visible = p.life > 0;
      }
    }

    function updateCamera(world, dt) {
      const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const height = Math.max(MIN_VIEW_HEIGHT, MIN_VIEW_WIDTH / camera.aspect);
      const distance = height / (2 * tan);
      const halfWidth = (height * camera.aspect) / 2;
      const p = world.player;

      view.lookAhead += (p.facing * 2.5 - view.lookAhead) * Math.min(1, dt * 2);
      const clamped =
        halfWidth * 2 >= world.width
          ? world.width / 2
          : Math.min(Math.max(p.x + view.lookAhead, halfWidth), world.width - halfWidth);
      view.cameraX = view.cameraX === null ? clamped : view.cameraX + (clamped - view.cameraX) * Math.min(1, dt * 8);

      // La camera sale solo se Rafa rischia di uscire dall'alto (pecore, Luna)
      const targetY = Math.max(height / 2 - 1.2, p.y + 3.5 - height / 2);
      view.cameraY = view.cameraY === null ? targetY : view.cameraY + (targetY - view.cameraY) * Math.min(1, dt * 6);

      camera.position.set(view.cameraX, view.cameraY + distance * 0.1, distance);
      camera.lookAt(view.cameraX, view.cameraY, 0);
      sun.position.set(view.cameraX - 8, 18, 14);
      sun.target.position.set(view.cameraX, 3, 0);
      lantern.position.set(p.x, p.y + 1.8, 2);
      scene.fog.near = distance + 6;
      scene.fog.far = distance + 55;
    }

    function resize() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width === size.width && height === size.height) return;
      size = { width, height };
      gl.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    }

    // dt = 0 congela le animazioni (pausa)
    function render(world, events, dt) {
      resize();
      clock += dt;
      events.forEach((event) => handleEvent(world, event));
      animateRafa(world, dt);
      animateAnimals(world, dt);
      animateBlocks(world, dt);
      animateDrops(world);
      animateItems(world);
      animateParticles(world, dt);
      updateCamera(world, dt);
      gl.render(scene, camera);
    }

    return { loadLevel, render };
  };
})(globalThis.SR);
