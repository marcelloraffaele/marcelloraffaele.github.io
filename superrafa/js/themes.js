(function (SR) {
  'use strict';

  // Generatore ripetibile: ogni livello ha sempre lo stesso paesaggio
  function random(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  // Ambientazioni: colori, luci e sfondo. top/soil = terreno, pit = riempimento dei buchi (null = vuoto)
  SR.createThemes = function (THREE, models) {
    const { mat, box, sphere, cylinder, cone, add } = models;

    function group(parent, x, y, z, scale = 1) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);
      parent.add(g);
      return g;
    }

    function every(world, spacing, rnd, fn) {
      for (let x = -12; x < world.width + 18; x += spacing) fn(x + rnd() * spacing * 0.6);
    }

    function ground(parent, world, color) {
      add(parent, box(1, 1, 1), mat(color), world.width / 2, -1.5, -13).scale.set(world.width + 80, 4, 22);
    }

    function clouds(parent, world, rnd, color = 0xffffff, low = 8.5, spread = 3, spacing = 10) {
      every(world, spacing, rnd, (x) => {
        const cloud = group(parent, x, low + rnd() * spread, -9 - rnd() * 5);
        for (let i = -1; i <= 1; i++) {
          const puff = add(cloud, sphere(1), mat(color, { emissive: 0x333344 }), i * 0.9, i === 0 ? 0.25 : 0, 0);
          puff.scale.setScalar(i === 0 ? 0.95 : 0.65);
          puff.castShadow = false;
        }
      });
    }

    function pine(parent, x, y, z, s, leaves = 0x2e7d46) {
      const tree = group(parent, x, y, z, s);
      add(tree, cylinder(0.15, 0.2, 0.8), mat(0x6b4423), 0, 0.4, 0);
      add(tree, cone(0.85, 1.6), mat(leaves), 0, 1.5, 0);
      add(tree, cone(0.65, 1.3), mat(leaves), 0, 2.2, 0);
    }

    function hills(parent, world, rnd, colors) {
      every(world, 9, rnd, (x) => {
        const r = 3 + rnd() * 4;
        const color = colors[Math.floor(rnd() * colors.length)];
        add(parent, sphere(1), mat(color), x, 0, -12 - rnd() * 8).scale.set(r * 1.4, r, 2);
      });
    }

    function peaks(parent, world, rnd, color, cap, spacing = 9) {
      every(world, spacing, rnd, (x) => {
        const h = 7 + rnd() * 7;
        const z = -15 - rnd() * 9;
        add(parent, cone(1, 1, 7), mat(color, { flatShading: true }), x, h / 2, z).scale.set(h * 0.65, h, 4);
        add(parent, cone(1, 1, 7), mat(cap.color, { flatShading: true, emissive: cap.emissive || 0 }), x, h * 0.855, z)
          .scale.set(h * 0.2, h * 0.3, 2.7);
      });
    }

    function stars(parent, world, rnd, count) {
      for (let i = 0; i < count; i++) {
        const star = add(parent, sphere(0.06), mat(0xffffff, { emissive: 0xffffff, fog: false }),
          rnd() * (world.width + 40) - 20, 1 + rnd() * 18, -24);
        star.scale.setScalar(0.5 + rnd());
        star.castShadow = false;
      }
    }

    return {
      meadow: {
        sky: 0x87ceff, soil: 0x9b5b2e, top: 0x4cb83d, pit: 0x2f8fe0,
        build(parent, world) {
          const rnd = random(3);
          ground(parent, world, 0x4f9e42);
          hills(parent, world, rnd, [0x6fcf5a, 0x58b84a]);
          every(world, 7, rnd, (x) => pine(parent, x, 0.8, -4 - rnd() * 3, 0.7 + rnd() * 0.6));
          clouds(parent, world, rnd);
        },
      },

      mountain: {
        sky: 0xaebfe6, soil: 0x6f6a75, top: 0xf2f6ff, pit: 0x1c1a2b,
        build(parent, world) {
          const rnd = random(7);
          ground(parent, world, 0x8b90a8);
          peaks(parent, world, rnd, 0x7b7f9e, { color: 0xffffff });
          every(world, 7, rnd, (x) => pine(parent, x, 1, -4 - rnd() * 3, 0.7 + rnd() * 0.6));
          clouds(parent, world, rnd);
        },
      },

      farm: {
        sky: 0xffc58a, soil: 0x8a5a2c, top: 0x8dbb3a, pit: 0x3b7fb8, sun: 0xffd09a,
        build(parent, world) {
          const rnd = random(11);
          ground(parent, world, 0x9a8a35);
          hills(parent, world, rnd, [0xb7b341, 0x8ea53c, 0xcfa23c]);
          every(world, 26, rnd, (x) => {
            const barn = group(parent, x, 0.5, -7);
            add(barn, box(4, 2.8, 2), mat(0xb6362c), 0, 1.4, 0);
            add(barn, cone(3.1, 1.7, 4), mat(0x6b2a22), 0, 3.6, 0).rotation.y = Math.PI / 4;
            add(barn, box(1.2, 1.7, 0.1), mat(0xf4e3c1), 0, 0.85, 1.05);
          });
          every(world, 2, rnd, (x) => add(parent, box(0.18, 1.6, 0.18), mat(0xf1e2bd), x, 1.2, -2.8));
          add(parent, box(1, 0.14, 0.1), mat(0xf1e2bd), world.width / 2, 1.7, -2.8).scale.x = world.width + 30;
          every(world, 11, rnd, (x) => {
            add(parent, cylinder(0.7, 0.7, 1, 16), mat(0xe0b44c), x, 1.2, -4.5).rotation.z = Math.PI / 2;
          });
          clouds(parent, world, rnd, 0xffe4cf);
        },
      },

      night: {
        sky: 0x101a44, soil: 0x6d3a46, top: 0x4a4f66, pit: 0x14141f, dark: true, windows: true,
        build(parent, world) {
          const rnd = random(5);
          ground(parent, world, 0x191d33);
          every(world, 5, rnd, (x) => {
            const h = 4 + rnd() * 6;
            const w = 2.5 + rnd() * 2;
            const z = -11 - rnd() * 6;
            add(parent, box(1, 1, 1), mat(0x252b4e), x, h / 2, z).scale.set(w, h, 1);
            for (let i = 0; i < 7; i++) {
              const lit = add(parent, box(0.3, 0.4, 0.05), mat(0xffd46b, { emissive: 0xffb22e }),
                x + (rnd() - 0.5) * (w - 0.6), 1 + rnd() * (h - 1.6), z + 0.53);
              lit.castShadow = false;
            }
          });
          add(parent, sphere(1.6), mat(0xfff6c8, { emissive: 0xd8cf90, fog: false }), world.width * 0.35, 10.5, -20);
          stars(parent, world, rnd, 160);
        },
      },

      ice: {
        sky: 0xcbeaff, soil: 0x7fa6cf, top: 0xf4fbff, pit: 0x1f5f8f, spikes: 0x7fe3ff,
        build(parent, world) {
          const rnd = random(13);
          ground(parent, world, 0xdcefff);
          peaks(parent, world, rnd, 0x9fd0ee, { color: 0xffffff }, 8);
          every(world, 8, rnd, (x) => pine(parent, x, 0.8, -4 - rnd() * 3, 0.6 + rnd() * 0.5, 0xbfe6dc));
          every(world, 17, rnd, (x) => {
            const snowman = group(parent, x, 0.9, -3.5);
            add(snowman, sphere(0.7), mat(0xffffff), 0, 0.5, 0);
            add(snowman, sphere(0.5), mat(0xffffff), 0, 1.45, 0);
            add(snowman, cone(0.1, 0.45), mat(0xff8c1a), 0, 1.45, 0.65).rotation.x = Math.PI / 2;
          });
          clouds(parent, world, rnd);
        },
      },

      beach: {
        sky: 0x7fdcff, soil: 0xd9b56c, top: 0xf6e0a0, pit: 0x1287c9, plank: 0xa56b34,
        build(parent, world) {
          const rnd = random(17);
          add(parent, box(1, 1, 1), mat(0x1aa3d9, { roughness: 0.15 }), world.width / 2, -1.2, -14)
            .scale.set(world.width + 80, 2.6, 24);
          every(world, 13, rnd, (x) => {
            const palm = group(parent, x, 0, -6 - rnd() * 4, 0.9 + rnd() * 0.3);
            add(palm, sphere(1.4), mat(0xf2d588), 0, 0, 0).scale.set(1.5, 0.45, 1);
            add(palm, cylinder(0.18, 0.28, 3.6), mat(0x8a5a2c), 0, 2, 0).rotation.z = -0.12;
            for (let i = 0; i < 6; i++) {
              const leaf = group(palm, 0.22, 3.8, 0);
              leaf.rotation.set(0, (i / 6) * Math.PI * 2, -0.35);
              add(leaf, box(1.7, 0.08, 0.45), mat(0x2f9e44), 0.85, 0, 0);
            }
          });
          every(world, 29, rnd, (x) => {
            const boat = group(parent, x, 0.4, -18);
            add(boat, box(3, 0.7, 1), mat(0xc0392b), 0, 0, 0);
            add(boat, cylinder(0.07, 0.07, 3), mat(0x6b4423), 0, 1.7, 0);
            add(boat, cone(1.2, 2.3, 3), mat(0xffffff), 0.6, 1.9, 0).scale.z = 0.15;
          });
          add(parent, sphere(1.4), mat(0xfff2a0, { emissive: 0xffd83a, fog: false }), 14, 10.5, -20);
          clouds(parent, world, rnd);
        },
      },

      desert: {
        sky: 0xffd9a0, soil: 0xc8873f, top: 0xf0c36d, pit: 0x8a5a2a, sun: 0xffe2a8, cactus: true,
        build(parent, world) {
          const rnd = random(19);
          ground(parent, world, 0xe0ad5c);
          hills(parent, world, rnd, [0xeabd6c, 0xdfa857, 0xf2cd85]);
          every(world, 21, rnd, (x) => {
            add(parent, cone(1, 1, 4), mat(0xd19a4a, { flatShading: true }), x, 3.5, -19).scale.set(5, 7, 4);
          });
          every(world, 10, rnd, (x) => {
            const plant = models.cactus();
            plant.position.set(x, 0.5, -4 - rnd() * 3);
            plant.scale.setScalar(1.2 + rnd());
            parent.add(plant);
          });
          add(parent, sphere(1.8), mat(0xfff0b0, { emissive: 0xffc933, fog: false }), world.width * 0.3, 10, -22);
        },
      },

      sky: {
        sky: 0x5fb4ff, soil: 0xdfe9ff, top: 0xffffff, pit: null, cloudPlatforms: true,
        build(parent, world) {
          const rnd = random(23);
          clouds(parent, world, rnd, 0xffffff, -3.5, 1.5, 3);
          clouds(parent, world, rnd, 0xf0f4ff, 1, 9, 7);
          const colors = [0xff4d4d, 0xffa31a, 0xffe333, 0x4cd964, 0x3da5ff, 0x9b59ff];
          colors.forEach((color, i) => {
            const arc = new THREE.Mesh(new THREE.TorusGeometry(11 - i * 0.45, 0.22, 8, 60, Math.PI), mat(color, { emissive: color, emissiveIntensity: 0.4 }));
            arc.position.set(world.width * 0.55, -2, -22);
            parent.add(arc);
          });
        },
      },

      volcano: {
        sky: 0x3a1220, soil: 0x3b2a2e, top: 0x5a3f3f, pit: 0xff5a00, glow: true, plank: 0xa33a24, spikes: 0x8a8090,
        build(parent, world) {
          const rnd = random(29);
          ground(parent, world, 0x2a1a1c);
          peaks(parent, world, rnd, 0x33222a, { color: 0xff6a00, emissive: 0xcc3300 }, 11);
          every(world, 6, rnd, (x) => {
            add(parent, sphere(1), mat(0x5a1500, { emissive: 0xff4400, emissiveIntensity: 0.7 }), x, 0.6, -6 - rnd() * 4)
              .scale.set(1.8, 0.12, 0.8);
          });
          clouds(parent, world, rnd, 0x4a3438);
        },
      },

      moon: {
        sky: 0x04040f, soil: 0x6d6d78, top: 0xb9b9c4, pit: null, spikes: 0xc08bff,
        build(parent, world) {
          const rnd = random(31);
          ground(parent, world, 0x55555f);
          every(world, 6, rnd, (x) => {
            const r = 1 + rnd() * 2.5;
            add(parent, sphere(1), mat(0x8a8a96, { flatShading: true }), x, 0, -8 - rnd() * 10).scale.set(r, r * 0.55, r);
            add(parent, geoCrater(), mat(0x4a4a55), x + 3, 0.6, -4).rotation.x = -Math.PI / 2 + 0.25;
          });
          const earth = group(parent, world.width * 0.4, 9.5, -22);
          add(earth, sphere(2.4), mat(0x2b7bd9, { emissive: 0x0a2a55, fog: false }));
          for (const [x, y, s] of [[-0.9, 0.7, 0.9], [0.8, -0.5, 1.1], [0.5, 1.2, 0.6]]) {
            add(earth, sphere(1), mat(0x3fae5a, { emissive: 0x0c3315, fog: false }), x, y, 1.9).scale.set(s, s * 0.7, 0.5);
          }
          stars(parent, world, rnd, 260);
        },
      },
    };

    function geoCrater() {
      return models.geo('crater', () => new THREE.TorusGeometry(0.9, 0.2, 8, 24));
    }
  };
})(globalThis.SR);
