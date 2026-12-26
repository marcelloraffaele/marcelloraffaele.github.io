(function (SR) {
  'use strict';

  const THEMES = {
    meadow: { sky: 0x87ceff, soil: 0x9b5b2e, top: 0x4cb83d, pit: 0x2f8fe0 },
    mountain: { sky: 0xaebfe6, soil: 0x6f6a75, top: 0xf2f6ff, pit: 0x1c1a2b },
  };

  const FOV = 30;
  const MIN_VIEW_HEIGHT = 12.5;
  const MIN_VIEW_WIDTH = 18;

  SR.createRenderer = function (THREE, canvas) {
    const models = SR.createModels(THREE);
    const { mat, box, sphere, cylinder, cone, add } = models;

    const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
    gl.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    gl.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5a40, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2d8, 1.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 60 });
    scene.add(sun, sun.target);

    function canvasTexture(draw) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      draw(c.getContext('2d'));
      const texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    function questionTexture(background, symbol) {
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
    const questionMaterial = new THREE.MeshStandardMaterial({ map: questionTexture('#ffc21a', '?'), emissive: 0x3a2500 });
    const usedMaterial = new THREE.MeshStandardMaterial({ map: questionTexture('#8a6a4a', '') });

    const particles = Array.from({ length: 90 }, () => {
      const mesh = new THREE.Mesh(sphere(0.08), mat(0xffffff));
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, vx: 0, vy: 0, life: 0 };
    });
    let nextParticle = 0;

    function burst(x, y, color, count, speed = 4) {
      for (let i = 0; i < count; i++) {
        const p = particles[nextParticle++ % particles.length];
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        p.mesh.material = mat(color, { emissive: color, emissiveIntensity: 0.3 });
        p.mesh.position.set(x, y, 0.4);
        p.mesh.visible = true;
        p.vx = Math.cos(angle) * speed * (0.5 + Math.random() * 0.5);
        p.vy = Math.sin(angle) * speed * (0.5 + Math.random() * 0.5);
        p.life = 0.45;
      }
    }

    let view = null;
    let size = { width: 0, height: 0 };
    let clock = 0;

    function random(seed) {
      return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    }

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

    function buildScenery(group, world, theme) {
      const rnd = random(theme === 'mountain' ? 7 : 3);
      const pine = (x, z, y, s) => {
        const tree = new THREE.Group();
        add(tree, cylinder(0.15, 0.2, 0.8), mat(0x6b4423), 0, 0.4, 0);
        add(tree, cone(0.85, 1.6), mat(0x2e7d46), 0, 1.5, 0);
        add(tree, cone(0.65, 1.3), mat(0x37924f), 0, 2.2, 0);
        tree.position.set(x, y, z);
        tree.scale.setScalar(s);
        group.add(tree);
      };

      for (let x = -10; x < world.width + 15; x += 9) {
        const jitter = rnd() * 5;
        if (theme === 'mountain') {
          const h = 8 + rnd() * 7;
          const z = -14 - rnd() * 10;
          add(group, cone(1, 1, 7), mat(0x7b7f9e, { flatShading: true }), x + jitter, h / 2, z).scale.set(h * 0.65, h, 4);
          add(group, cone(1, 1, 7), mat(0xffffff, { flatShading: true }), x + jitter, h * 0.855, z).scale.set(h * 0.2, h * 0.3, 1.3);
        } else {
          const r = 3 + rnd() * 4;
          add(group, sphere(1), mat(rnd() > 0.5 ? 0x6fcf5a : 0x58b84a), x + jitter, 0, -12 - rnd() * 8).scale.set(r * 1.4, r, 2);
        }
        pine(x + rnd() * 8, -4 - rnd() * 3, theme === 'mountain' ? 1 : 0.8, 0.7 + rnd() * 0.6);

        const cloud = new THREE.Group();
        for (let i = -1; i <= 1; i++) {
          add(cloud, sphere(1), mat(0xffffff, { emissive: 0x555566 }), i * 0.9, i === 0 ? 0.25 : 0, 0).scale.setScalar(i === 0 ? 0.95 : 0.65);
        }
        cloud.children.forEach((c) => (c.castShadow = false));
        cloud.position.set(x + rnd() * 9, 8.5 + rnd() * 3, -9 - rnd() * 4);
        group.add(cloud);
      }

      // Base del paesaggio, così gli sfondi non fluttuano
      const base = add(group, box(1, 1, 1), mat(theme === 'mountain' ? 0x8b90a8 : 0x4f9e42), world.width / 2, -1.5, -12);
      base.scale.set(world.width + 80, 4, 22);
    }

    function buildTiles(group, world, theme) {
      const colors = THEMES[theme];
      const soil = [];
      const tops = [];
      const bricks = [];
      const platforms = [];
      const pits = [];
      const questions = new Map();
      const brickIndex = new Map();

      for (let x = -6; x < world.width + 6; x++) {
        const inside = x >= 0 && x < world.width;
        const column = inside ? x : x < 0 ? 0 : world.width - 1;
        if (world.tiles[0][column] === '#') {
          for (let y = -4; y < 0; y++) soil.push([x + 0.5, y + 0.5]);
        } else {
          pits.push([x + 0.5, -0.7]);
        }
        for (let y = 0; y < world.height; y++) {
          const tile = world.tiles[y][column];
          if (!inside && tile !== '#') continue;
          if (tile === '#') {
            soil.push([x + 0.5, y + 0.5]);
            if (y + 1 >= world.height || world.tiles[y + 1][column] !== '#') tops.push([x + 0.5, y + 0.91]);
          } else if (tile === 'B') {
            brickIndex.set(`${x},${y}`, bricks.length);
            bricks.push([x + 0.5, y + 0.5]);
          } else if (tile === '-') {
            platforms.push([x + 0.5, y + 0.85]);
          } else if (tile === '?') {
            const mesh = add(group, box(0.98, 0.98, 1.2), questionMaterial, x + 0.5, y + 0.5, 0);
            mesh.receiveShadow = true;
            questions.set(`${x},${y}`, mesh);
          }
        }
      }

      instances(group, box(1, 1, 1.5), mat(colors.soil), soil);
      instances(group, box(1.02, 0.2, 1.56), mat(colors.top), tops);
      const brickMesh = instances(group, box(0.98, 0.98, 1.2), brickMaterial, bricks);
      instances(group, box(0.98, 0.3, 1.2), mat(0xb9813f), platforms);
      instances(group, box(1, 1, 1.4), mat(colors.pit, { roughness: 0.3 }), pits);

      return { questions, brickIndex, brickMesh, bricks };
    }

    function dispose() {
      if (!view) return;
      view.group.traverse((o) => o.isInstancedMesh && o.dispose());
      scene.remove(view.group);
    }

    function loadLevel(world, def) {
      dispose();
      const theme = THEMES[def.theme] ? def.theme : 'meadow';
      const group = new THREE.Group();
      scene.add(group);
      scene.background = new THREE.Color(THEMES[theme].sky);
      scene.fog = new THREE.Fog(THEMES[theme].sky, 35, 80);

      buildScenery(group, world, theme);
      const tiles = buildTiles(group, world, theme);
      const place = (object, x, y, z = 0) => {
        object.position.set(x, y, z);
        group.add(object);
        return object;
      };

      const rafa = models.rafa();
      place(rafa.root, world.player.x, world.player.y);
      const enemies = world.enemies.map((e) => {
        const model = e.type === 'wolf' ? models.wolf() : models.eagle();
        place(model.root, e.x, e.y);
        if (model.alert) group.add(model.alert);
        model.fall = 0;
        return model;
      });
      const coins = world.coins.map((c) => place(models.coin(), c.x, c.y));
      const pickups = world.pickups.map((g) => {
        const gun = models.gun();
        gun.scale.setScalar(1.6);
        return place(gun, g.x, g.y + 0.5);
      });
      const flag = models.flag();
      place(flag.root, world.flag.x + 0.2, world.flag.y, -0.3);

      view = {
        group,
        rafa,
        enemies,
        coins,
        pickups,
        flag,
        ...tiles,
        drops: [],
        pops: [],
        bumps: [],
        cameraX: null,
        lookAhead: 2,
        walk: 0,
        ended: 0,
      };
    }

    function handleEvent(world, event) {
      if (event.type === 'coin') burst(event.x, event.y, 0xffd83a, 7, 3);
      else if (event.type === 'splash') burst(event.x, event.y, 0x4fc3ff, 10, 3.5);
      else if (event.type === 'enemyDown') burst(event.x, event.y, 0xffffff, 12, 5);
      else if (event.type === 'gun') burst(event.x, event.y + 0.6, 0x4fc3ff, 14, 4);
      else if (event.type === 'jump') burst(world.player.x, world.player.y + 0.05, 0xe8d8b8, 5, 2);
      else if (event.type === 'blockCoin' || event.type === 'bump') {
        view.bumps.push({ x: event.x, y: event.y, time: 0 });
        const block = view.questions.get(`${event.x},${event.y}`);
        if (event.type === 'blockCoin' && block) {
          block.material = usedMaterial;
          const coin = models.coin();
          coin.position.set(event.x + 0.5, event.y + 1.3, 0);
          view.group.add(coin);
          view.pops.push({ mesh: coin, time: 0 });
        }
      }
    }

    function animateBumps(dt) {
      const matrix = new THREE.Matrix4();
      view.bumps = view.bumps.filter((b) => {
        b.time += dt;
        const offset = Math.sin(Math.min(b.time / 0.18, 1) * Math.PI) * 0.22;
        const key = `${b.x},${b.y}`;
        const block = view.questions.get(key);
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

    function animateEnemies(world, dt) {
      world.enemies.forEach((e, i) => {
        const model = view.enemies[i];
        const { root } = model;
        if (!e.alive) {
          // Il nemico sconfitto si capovolge e cade fuori scena
          model.fall += dt;
          if (model.alert) model.alert.visible = false;
          root.rotation.z = Math.min(model.fall * 9, Math.PI);
          root.position.y += (4 - model.fall * 20) * dt;
          root.position.z = 1;
          root.visible = model.fall < 1.2;
          return;
        }
        root.position.set(e.x, e.y, 0);
        root.rotation.y = e.dir * (Math.PI / 2 - 0.25);
        if (e.type === 'wolf') {
          const swing = e.active ? Math.sin(clock * e.speed * 5) * 0.6 : 0;
          model.legs.forEach((leg, n) => (leg.rotation.x = n === 0 || n === 3 ? swing : -swing));
          model.tail.rotation.y = Math.sin(clock * 6) * 0.35;
        } else {
          const rate = e.state === 'warn' ? 30 : e.state === 'dive' ? 0 : 9;
          const flap = rate ? Math.sin(clock * rate) * 0.55 : 0.75;
          model.wings[0].rotation.z = -flap;
          model.wings[1].rotation.z = flap;
          root.rotation.x = e.state === 'dive' ? 0.45 : 0;
          model.alert.visible = e.state === 'warn';
          model.alert.position.set(e.x, e.y + 1.1, 0.5);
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

      const centerY = height / 2 - 1.2;
      camera.position.set(view.cameraX, centerY + distance * 0.1, distance);
      camera.lookAt(view.cameraX, centerY, 0);
      sun.position.set(view.cameraX - 8, 18, 14);
      sun.target.position.set(view.cameraX, 3, 0);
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
      animateEnemies(world, dt);
      animateBumps(dt);
      animateDrops(world);

      world.coins.forEach((c, i) => {
        view.coins[i].visible = !c.taken;
        view.coins[i].rotation.y = clock * 3 + c.x;
      });
      world.pickups.forEach((g, i) => {
        const mesh = view.pickups[i];
        mesh.visible = !g.taken;
        mesh.rotation.y = clock * 2;
        mesh.position.y = g.y + 0.55 + Math.sin(clock * 3) * 0.1;
      });
      view.flag.cloth.rotation.y = Math.sin(clock * 3) * 0.25;

      for (const p of particles) {
        if (!p.mesh.visible) continue;
        p.life -= dt;
        p.vy -= 9 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.scale.setScalar(Math.max(p.life / 0.45, 0.05));
        p.mesh.visible = p.life > 0;
      }

      updateCamera(world, dt);
      gl.render(scene, camera);
    }

    return { loadLevel, render };
  };
})(globalThis.SR);
