(function (SR) {
  'use strict';

  // Modelli costruiti via codice; i personaggi guardano verso +z e hanno i piedi in y = 0
  SR.createModels = function (THREE) {
    const geometries = new Map();
    const materials = new Map();

    function geo(key, factory) {
      if (!geometries.has(key)) geometries.set(key, factory());
      return geometries.get(key);
    }

    function mat(color, options = {}) {
      const key = color + JSON.stringify(options);
      if (!materials.has(key)) {
        materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...options }));
      }
      return materials.get(key);
    }

    const box = (w, h, d) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
    const sphere = (r) => geo(`sph${r}`, () => new THREE.SphereGeometry(r, 20, 16));
    const cylinder = (rt, rb, h, s = 12) =>
      geo(`cyl${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
    const cone = (r, h, s = 10) => geo(`cone${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));

    function add(parent, geometry, material, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    }

    function pivot(parent, x, y, z = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    }

    function gun() {
      const g = new THREE.Group();
      add(g, box(0.14, 0.16, 0.42), mat(0x1e88ff, { roughness: 0.35 }));
      add(g, sphere(0.12), mat(0x3ddc84, { roughness: 0.15, transparent: true, opacity: 0.85 }), 0, 0.15, -0.05);
      add(g, cylinder(0.045, 0.045, 0.16), mat(0xff8c1a), 0, 0.02, 0.28).rotation.x = Math.PI / 2;
      add(g, box(0.1, 0.18, 0.1), mat(0xffd21a), 0, -0.14, -0.08).rotation.x = -0.25;
      return g;
    }

    function rafa() {
      const root = new THREE.Group();
      const skin = mat(0xf0b48a, { roughness: 0.6 });
      const shiny = mat(0xf0b48a, { roughness: 0.28 });
      const shirt = mat(0xff6f1a);
      const shorts = mat(0x27408b);
      const shoe = mat(0x6b3a1e);
      const dark = mat(0x241a16);
      const white = mat(0xffffff, { roughness: 0.3 });

      const legs = [-0.11, 0.11].map((x) => {
        const leg = pivot(root, x, 0.42);
        add(leg, cylinder(0.085, 0.07, 0.34), skin, 0, -0.18, 0);
        add(leg, cylinder(0.1, 0.095, 0.16), shorts, 0, -0.06, 0);
        add(leg, box(0.16, 0.11, 0.27), shoe, 0, -0.365, 0.05);
        return leg;
      });

      add(root, cylinder(0.2, 0.22, 0.14, 16), shorts, 0, 0.44, 0);
      add(root, cylinder(0.19, 0.21, 0.3, 16), shirt, 0, 0.65, 0);
      add(root, sphere(0.19), shirt, 0, 0.77, 0).scale.set(1, 0.55, 1);

      // Testa pelata: nessun capello, solo un bel riflesso
      const head = pivot(root, 0, 1.03);
      add(head, sphere(0.27), shiny);
      for (const side of [-1, 1]) {
        add(head, sphere(0.07), skin, side * 0.27, -0.01, 0);
        add(head, sphere(0.065), white, side * 0.095, 0.03, 0.23).scale.set(1, 1.15, 0.6);
        add(head, sphere(0.032), dark, side * 0.09, 0.025, 0.27);
        add(head, box(0.11, 0.025, 0.03), dark, side * 0.1, 0.13, 0.245).rotation.z = -side * 0.15;
      }
      add(head, sphere(0.055), skin, 0, -0.05, 0.27);
      const mouth = add(head, geo('mouth', () => new THREE.TorusGeometry(0.075, 0.016, 8, 16, Math.PI)), dark, 0, -0.11, 0.235);
      mouth.rotation.z = Math.PI;

      const arms = [-1, 1].map((side) => {
        const arm = pivot(root, side * 0.25, 0.76);
        add(arm, cylinder(0.075, 0.075, 0.14), shirt, 0, -0.05, 0);
        add(arm, cylinder(0.055, 0.05, 0.22), skin, 0, -0.2, 0);
        add(arm, sphere(0.07), skin, 0, -0.33, 0);
        return arm;
      });

      // La pistola sta nella mano dal lato della camera quando Rafa guarda a destra
      const weapon = gun();
      weapon.position.set(0, -0.38, 0);
      weapon.rotation.x = Math.PI / 2;
      weapon.visible = false;
      arms[0].add(weapon);

      return { root, legs, arms, weapon };
    }

    function wolf() {
      const root = new THREE.Group();
      const fur = mat(0x6d7280);
      const belly = mat(0xc9ccd3);
      const dark = mat(0x26272d);
      const eye = mat(0xffd000, { emissive: 0xff5500, emissiveIntensity: 0.8 });

      add(root, box(0.46, 0.4, 0.76), fur, 0, 0.48, -0.06);
      add(root, box(0.34, 0.14, 0.6), belly, 0, 0.29, -0.04);
      const head = pivot(root, 0, 0.66, 0.38);
      add(head, box(0.42, 0.36, 0.32), fur);
      add(head, box(0.2, 0.16, 0.24), belly, 0, -0.08, 0.24);
      add(head, sphere(0.055), dark, 0, -0.02, 0.37);
      add(head, box(0.16, 0.02, 0.16), mat(0xffffff), 0, -0.17, 0.24);
      for (const side of [-1, 1]) {
        add(head, cone(0.09, 0.22, 4), fur, side * 0.14, 0.27, -0.05);
        add(head, sphere(0.045), eye, side * 0.11, 0.05, 0.16);
        add(head, box(0.14, 0.035, 0.03), dark, side * 0.11, 0.12, 0.17).rotation.z = side * 0.4;
      }
      const tail = pivot(root, 0, 0.6, -0.44);
      add(tail, cylinder(0.11, 0.03, 0.46), fur, 0, 0.08, -0.18).rotation.x = 1.15;

      const legs = [];
      for (const z of [0.2, -0.34]) {
        for (const x of [-0.16, 0.16]) {
          const leg = pivot(root, x, 0.32, z);
          add(leg, box(0.13, 0.32, 0.13), fur, 0, -0.16, 0);
          add(leg, box(0.15, 0.07, 0.18), dark, 0, -0.29, 0.03);
          legs.push(leg);
        }
      }
      return { root, legs, tail };
    }

    function eagle() {
      const root = new THREE.Group();
      const brown = mat(0x6b4423);
      const dark = mat(0x4a2d15);
      const white = mat(0xf5f2ea);
      const yellow = mat(0xffb300);

      add(root, sphere(0.24), brown, 0, 0.3, 0).scale.set(0.9, 0.85, 1.6);
      add(root, sphere(0.17), white, 0, 0.44, 0.38);
      add(root, cone(0.075, 0.22), yellow, 0, 0.42, 0.6).rotation.x = Math.PI / 2 + 0.25;
      add(root, box(0.3, 0.05, 0.32), white, 0, 0.3, -0.46);
      for (const side of [-1, 1]) {
        add(root, sphere(0.035), mat(0x111111), side * 0.11, 0.49, 0.49);
        add(root, cylinder(0.03, 0.03, 0.14), yellow, side * 0.09, 0.07, 0.05);
      }
      const wings = [-1, 1].map((side) => {
        const wing = pivot(root, side * 0.16, 0.36);
        add(wing, box(0.46, 0.07, 0.42), brown, side * 0.23, 0, 0);
        add(wing, box(0.38, 0.05, 0.3), dark, side * 0.63, 0, -0.04);
        return wing;
      });

      const alert = new THREE.Group();
      add(alert, box(0.1, 0.34, 0.1), mat(0xff2222, { emissive: 0xaa0000 }), 0, 0.2, 0);
      add(alert, sphere(0.07), mat(0xff2222, { emissive: 0xaa0000 }), 0, -0.07, 0);
      alert.visible = false;

      return { root, wings, alert };
    }

    function coin() {
      const g = new THREE.Group();
      const gold = mat(0xffc400, { metalness: 0.5, roughness: 0.25, emissive: 0x6b4a00 });
      add(g, cylinder(0.27, 0.27, 0.07, 24), gold).rotation.x = Math.PI / 2;
      add(g, box(0.07, 0.26, 0.11), mat(0xfff1a8, { emissive: 0x6b5a10 }));
      return g;
    }

    function flag() {
      const root = new THREE.Group();
      add(root, box(0.6, 0.3, 0.6), mat(0x8d8d8d), 0, 0.15, 0);
      add(root, cylinder(0.06, 0.06, 4.6), mat(0xe8e8e8, { metalness: 0.4 }), 0, 2.4, 0);
      add(root, sphere(0.14), mat(0xffc400, { metalness: 0.5 }), 0, 4.78, 0);
      const cloth = pivot(root, 0.05, 4.2);
      add(cloth, box(1.3, 0.8, 0.05), mat(0xe53935), 0.65, 0, 0);
      add(cloth, sphere(0.2), mat(0xffffff), 0.65, 0, 0).scale.set(1, 1, 0.25);
      return { root, cloth };
    }

    // Per i quattrozampe: coppie di zampe in diagonale
    function fourLegs(root, material, hoof, { x, front, back, y, size, length }) {
      const legs = [];
      for (const z of [front, back]) {
        for (const side of [-x, x]) {
          const leg = pivot(root, side, y, z);
          add(leg, box(size, length, size), material, 0, -length / 2, 0);
          add(leg, box(size * 1.15, 0.07, size * 1.3), hoof, 0, -y + 0.035, 0.02);
          legs.push(leg);
        }
      }
      return legs;
    }

    function cat() {
      const root = new THREE.Group();
      const body = pivot(root, 0, 0);
      const fur = mat(0xf08a24);
      const stripe = mat(0xa8500f);
      const white = mat(0xfff4e6);
      const eye = mat(0x9dff3a, { emissive: 0x3f8f00 });

      add(body, box(0.28, 0.26, 0.52), fur, 0, 0.3, -0.04);
      for (const z of [-0.18, -0.02, 0.14]) add(body, box(0.29, 0.06, 0.06), stripe, 0, 0.42, z);
      const head = pivot(body, 0, 0.5, 0.27);
      add(head, sphere(0.17), fur);
      add(head, sphere(0.07), white, 0, -0.05, 0.14);
      add(head, sphere(0.025), mat(0xff6f91), 0, -0.02, 0.21);
      for (const side of [-1, 1]) {
        add(head, cone(0.065, 0.14, 4), fur, side * 0.1, 0.18, 0);
        add(head, sphere(0.035), eye, side * 0.07, 0.03, 0.145);
        add(head, box(0.14, 0.008, 0.008), white, side * 0.13, -0.05, 0.17);
      }
      const tail = pivot(body, 0, 0.4, -0.3);
      add(tail, cylinder(0.045, 0.045, 0.42), fur, 0, 0.2, -0.06).rotation.x = -0.35;
      add(tail, sphere(0.055), white, 0, 0.4, -0.13);
      const legs = fourLegs(body, fur, white, { x: 0.09, front: 0.16, back: -0.24, y: 0.2, size: 0.08, length: 0.18 });
      return { root, body, head, tail, legs };
    }

    function piglet() {
      const root = new THREE.Group();
      const pink = mat(0xffa3b8);
      const rose = mat(0xf0708f);
      const dark = mat(0x3a1f24);

      add(root, sphere(0.25), pink, 0, 0.34, -0.04).scale.set(1, 0.95, 1.35);
      const head = pivot(root, 0, 0.4, 0.3);
      add(head, sphere(0.19), pink);
      add(head, cylinder(0.09, 0.09, 0.1, 16), rose, 0, -0.03, 0.19).rotation.x = Math.PI / 2;
      for (const side of [-1, 1]) {
        add(head, sphere(0.02), dark, side * 0.032, -0.03, 0.245);
        add(head, sphere(0.028), dark, side * 0.085, 0.07, 0.155);
        add(head, cone(0.07, 0.14, 4), rose, side * 0.12, 0.18, 0).rotation.z = -side * 0.45;
      }
      const tail = pivot(root, 0, 0.4, -0.38);
      add(tail, geo('curl', () => new THREE.TorusGeometry(0.07, 0.022, 8, 16, Math.PI * 1.6)), rose, 0, 0.05, -0.03);
      const legs = fourLegs(root, pink, rose, { x: 0.12, front: 0.14, back: -0.22, y: 0.18, size: 0.1, length: 0.16 });
      return { root, head, tail, legs };
    }

    function sheep() {
      const root = new THREE.Group();
      const wool = mat(0xf7f4ee, { roughness: 1 });
      const face = mat(0x2f2a2a);
      const fleece = pivot(root, 0, 0.55);
      const puffs = [
        [0, 0, 0, 0.3],
        [0, 0.08, 0.26, 0.23],
        [0, 0.08, -0.28, 0.24],
        [0.2, 0, 0.1, 0.22],
        [-0.2, 0, 0.1, 0.22],
        [0.2, 0, -0.18, 0.22],
        [-0.2, 0, -0.18, 0.22],
        [0, 0.17, -0.02, 0.22],
      ];
      for (const [x, y, z, r] of puffs) add(fleece, sphere(r), wool, x, y, z);

      const head = pivot(root, 0, 0.68, 0.52);
      add(head, sphere(0.17), face).scale.set(0.95, 1.1, 1);
      add(head, sphere(0.11), wool, 0, 0.17, -0.02);
      for (const side of [-1, 1]) {
        add(head, sphere(0.042), mat(0xffffff), side * 0.07, 0.04, 0.14);
        add(head, sphere(0.022), mat(0x111111), side * 0.07, 0.04, 0.178);
        add(head, sphere(0.06), face, side * 0.2, 0.02, -0.02).scale.set(1.5, 0.6, 0.8);
      }
      const legs = fourLegs(root, face, face, { x: 0.17, front: 0.2, back: -0.26, y: 0.32, size: 0.1, length: 0.28 });
      return { root, fleece, head, legs };
    }

    // Il dorso arriva a 1,1: è lì che si appoggiano i piedi di Rafa
    function cow() {
      const root = new THREE.Group();
      const white = mat(0xf4f1ea);
      const black = mat(0x1f1c1c);
      const pink = mat(0xf2a0a8);
      const horn = mat(0xe8d9a8);

      add(root, box(0.66, 0.62, 1.15), white, 0, 0.79, -0.08);
      for (const [x, y, z, w, h, d] of [
        [0.33, 0.9, 0.12, 0.02, 0.3, 0.34],
        [0.33, 0.68, -0.42, 0.02, 0.28, 0.26],
        [-0.33, 0.82, -0.2, 0.02, 0.34, 0.4],
        [0.05, 1.095, -0.36, 0.4, 0.02, 0.34],
      ]) {
        add(root, box(w, h, d), black, x, y, z);
      }
      add(root, sphere(0.16), pink, 0, 0.47, -0.3).scale.y = 0.7;

      const head = pivot(root, 0, 0.98, 0.64);
      add(head, box(0.42, 0.44, 0.34), white);
      add(head, box(0.44, 0.2, 0.2), pink, 0, -0.14, 0.2);
      add(head, box(0.18, 0.18, 0.02), black, 0.11, 0.08, 0.175);
      for (const side of [-1, 1]) {
        add(head, sphere(0.04), black, side * 0.11, 0.08, 0.19);
        add(head, sphere(0.028), black, side * 0.1, -0.12, 0.31);
        add(head, cone(0.05, 0.18), horn, side * 0.15, 0.27, -0.03).rotation.z = -side * 0.5;
        add(head, box(0.18, 0.09, 0.06), white, side * 0.29, 0.1, -0.05);
      }
      const tail = pivot(root, 0, 0.98, -0.68);
      add(tail, cylinder(0.025, 0.025, 0.5), white, 0, -0.24, -0.03);
      add(tail, sphere(0.06), black, 0, -0.5, -0.03);
      const legs = fourLegs(root, white, black, { x: 0.22, front: 0.3, back: -0.5, y: 0.5, size: 0.15, length: 0.46 });
      return { root, head, tail, legs };
    }

    function heart() {
      const g = new THREE.Group();
      const red = mat(0xff2e55, { emissive: 0x8a0020, roughness: 0.3 });
      add(g, sphere(0.19), red, -0.14, 0.1, 0);
      add(g, sphere(0.19), red, 0.14, 0.1, 0);
      add(g, cone(0.305, 0.38, 20), red, 0, -0.13, 0).rotation.x = Math.PI;
      return g;
    }

    function cactus() {
      const g = new THREE.Group();
      const green = mat(0x2f8f46);
      const spine = mat(0xfff0b0);
      add(g, cylinder(0.17, 0.19, 0.8), green, 0, 0.4, 0);
      add(g, sphere(0.17), green, 0, 0.8, 0);
      for (const side of [-1, 1]) {
        add(g, cylinder(0.09, 0.09, 0.22), green, side * 0.25, side > 0 ? 0.45 : 0.3, 0).rotation.z = Math.PI / 2;
        add(g, cylinder(0.09, 0.09, 0.26), green, side * 0.34, side > 0 ? 0.58 : 0.43, 0);
        for (const y of [0.2, 0.5, 0.75]) add(g, box(0.09, 0.02, 0.02), spine, side * 0.2, y, 0.08);
      }
      return g;
    }

    function spikes(color) {
      const g = new THREE.Group();
      const material = mat(color, { roughness: 0.2, emissive: color, emissiveIntensity: 0.15, flatShading: true });
      for (const [x, h, z] of [
        [-0.3, 0.55, 0.15],
        [0, 0.75, -0.1],
        [0.3, 0.6, 0.2],
      ]) {
        add(g, cone(0.17, h, 5), material, x, h / 2, z);
      }
      return g;
    }

    return {
      geo, mat, box, sphere, cylinder, cone, add,
      rafa, wolf, eagle, cat, piglet, sheep, cow, coin, gun, flag, heart, cactus, spikes,
    };
  };
})(globalThis.SR);
