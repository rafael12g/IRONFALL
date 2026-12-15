import * as T from "three";
import {
  G,
  TAU,
  at,
  batch,
  box,
  heraldry,
  mesh,
  orb,
  pbr,
  shell,
  solid,
  halo,
} from "./forge.ts";
import { pillars, floor, type State } from "../../packages/shared/model.ts";
import { weapon } from "./knight.ts";

export function arena(scene: T.Scene) {
  let seed = 815;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const fixed = at(scene, new G()),
    stone = pbr("wall"),
    wood = pbr("oak"),
    iron = pbr("plate", 0x444444),
    roof = pbr("wall", 0x4a4b51),
    bone = pbr("wall", 0xe8dfce),
    black = solid(0x121316);
  const mud = pbr("mud", 0xe5dfcf, 1, 1, 7);
  const ground = new T.PlaneGeometry(46, 46, 128, 128);
  ground.rotateX(-Math.PI / 2);
  const pos = ground.getAttribute("position");
  for (let j = 0; j < pos.count; j++)
    pos.setY(
      j,
      random() * 0.04 -
        0.02 +
        Math.sin(pos.getX(j)) * Math.sin(pos.getZ(j)) * 0.021,
    );
  ground.computeVertexNormals();
  mesh(fixed, ground, mud);
  const shadow = new T.MeshBasicMaterial({
    map: halo(),
    color: 0x100b06,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  function shade(x: number, y: number, z: number, w: number, l: number) {
    mesh(fixed, new T.PlaneGeometry(w, l), shadow, x, y, z).rotation.x =
      -Math.PI / 2;
  }
  const flags: T.Mesh<T.PlaneGeometry>[] = [];
  const glow = halo(),
    hot = new T.SpriteMaterial({
      map: glow,
      color: 0xff7f28,
      blending: T.AdditiveBlending,
      opacity: 0.87,
      depthWrite: false,
    });
  const ember = new T.MeshBasicMaterial({
    color: new T.Color(4, 1.35, 0.24),
    toneMapped: false,
  });
  const textiles = [pbr("linen", 0xc8261c), pbr("linen", 0x215981)];
  const signs = [heraldry(1, "#ffcb71"), heraldry(0, "#ffdb93")];
  function banner(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    team: number,
    w: number,
    h: number,
  ) {
    box(root, wood, w + 0.45, 0.094, 0.1, x, y, z);
    const cloth = new T.PlaneGeometry(w, h, 12, 16);
    const p = cloth.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) / h + 0.5;
      p.setY(
        i,
        p.getY(i) -
          h / 2 -
          (1 - k) ** 5 * 0.51 * (1 - (Math.abs(p.getX(i)) * 2) / w),
      );
    }
    flags.push(at(root, new T.Mesh(cloth, textiles[team]), x, y, z));
    mesh(
      root,
      new T.PlaneGeometry(w * 0.83, w * 0.83),
      signs[team],
      x,
      y - w * 0.78,
      z + 0.132,
    );
  }
  const fire = pillars.map(({ x, z, r }) => {
    const y = r > 0.7 ? 1.87 : 1.55;
    const g = at(fixed, new G(), x, 0, z);
    shell(
      g,
      stone,
      [
        [0, r],
        [0.23, r],
        [0.35, r * 0.77],
        [y - 0.27, r * 0.62],
        [y - 0.16, r * 0.86],
        [y, r * 0.8],
        [y, 0],
      ],
      10,
    );
    for (const a of [0.28, y - 0.29])
      shell(
        g,
        iron,
        [
          [a, r * 0.81],
          [a + 0.09, r * 0.81],
        ],
        10,
      );
    shell(
      g,
      iron,
      [
        [y - 0.13, r * 0.51],
        [y + 0.2, r * 0.86],
        [y + 0.29, r * 0.86],
        [y + 0.29, r * 0.7],
      ],
      12,
    );
    orb(g, ember, r * 0.66, 0.17, r * 0.66, 0, y + 0.23, 0);
    for (let i = 0; i < 9; i++) {
      const a = (TAU * i) / 9;
      box(
        g,
        iron,
        0.055,
        0.44,
        0.06,
        r * 0.76 * Math.cos(a),
        y + 0.22,
        r * 0.76 * Math.sin(a),
      );
    }
    const flame = shell(
      scene,
      ember,
      [
        [0, 0.44],
        [0.25, 0.33, 0.32, 0.068],
        [0.58, 0.22, 0.21, -0.076],
        [1, 0.025, 0.02, 0.09],
      ],
      11,
      5,
    );
    flame.position.set(x, y + 0.25, z);
    const obj = at(scene, new T.Sprite(hot), x, y + 0.575, z);
    shade(x, 0.043, z, 4, 4);
    return { obj, base: y + 0.23, flame };
  });
  const orange = [0, 1].map(() =>
    at(scene, new T.PointLight(0xff6925, 26, 8, 2)),
  );
  function tower(x: number, z: number, h: number, spire: boolean) {
    const g = at(fixed, new G(), x, 0, z);
    const o = shell(
      g,
      stone,
      [
        [0, 3.54],
        [1, 3.46],
        [1.5, 3.12],
        [h - 0.68, 3.12],
        [h, 3.5],
        [h + 0.48, 3.54],
        [h + 0.48, 0],
      ],
      24,
    );
    const uv = o.geometry.getAttribute("uv");
    for (let j = 0; j < uv.count; j++)
      uv.setXY(j, uv.getX(j) * 5, uv.getY(j) * 3);
    for (const y of [h - 0.81, h + 0.19, 5.6])
      shell(
        g,
        roof,
        [
          [y, 3.17],
          [y + 0.169, 3.26],
          [y + 0.27, 3.16],
        ],
        24,
      );
    for (let j = 0; j < 16; j++) {
      const a = (j * TAU) / 16;
      box(
        g,
        bone,
        0.85,
        1,
        0.75,
        3.12 * Math.sin(a),
        h + 0.86,
        3.12 * Math.cos(a),
        0.067,
      ).rotation.y = a;
      if (j % 2 === 0)
        box(
          g,
          black,
          0.19,
          1.29,
          0.17,
          3.13 * Math.sin(a),
          h - 2.53,
          3.13 * Math.cos(a),
        ).rotation.y = a;
    }
    if (spire) {
      shell(
        g,
        roof,
        [
          [h + 0.37, 3.19],
          [h + 1.23, 2.38],
          [h + 5.66, 0.08],
        ],
        16,
        16,
      );
      box(g, iron, 0.085, 2.45, 0.085, 0, h + 5.9, 0);
    }
  }
  for (const sign of [-1, 1]) {
    for (const other of [-1, 1]) {
      tower(18.9 * other, 22.4 * sign, 11.3 + random() * 3, true);
      tower(6.6 * other, 23 * sign, 9.3, false);
    }
    const wall = at(fixed, new G(), 0, 0, sign * 20.8);
    wall.rotation.y = sign > 0 ? Math.PI : 0;
    for (let j = -4; j <= 4; j++) {
      box(wall, stone, 4, 6.6, 1.85, j * 4, 3.24, 0);
      for (let i = 0; i < 3; i++)
        box(
          wall,
          bone,
          0.79,
          0.91,
          1.65,
          j * 4 + (i - 1) * 1.333,
          6.93,
          0,
          0.065,
        );
    }
    box(wall, roof, 36, 0.38, 2.15, 0, 6.32, 0);
    box(wall, black, 5.8, 4, 0.21, 0, 2, 1.01);
    orb(wall, black, 2.9, 2.87, 0.14, 0, 3.6, 1);
    for (let j = 0; j <= 16; j++) {
      const a = (Math.PI * j) / 16;
      box(
        wall,
        bone,
        0.59,
        0.65,
        0.51,
        3.13 * Math.cos(a),
        3.6 + 3.13 * Math.sin(a),
        1.09,
        0.042,
      ).rotation.z = a - Math.PI / 2;
    }
    for (const d of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        box(wall, bone, 0.69, 0.596, 0.48, d * 3.13, 0.3 + j * 0.6, 1.1, 0.035);
      for (const u of [4.71, 10.8, 14.4])
        box(wall, stone, 1.03, 6.4, 1.1, d * u, 3.2, 1.13);
    }
    for (let j = -6; j <= 6; j++) {
      const h = 3.56 + Math.sqrt(8.15 - (j * 0.447) ** 2);
      box(wall, wood, 0.175, h, 0.15, j * 0.447, h * 0.5, 1.19);
    }
    for (let j = 0; j < 9; j++)
      box(wall, iron, 5.65, 0.094, 0.18, 0, 0.4 + j * 0.48, 1.28);
    const flags = at(scene, new G(), 0, 0, sign * 20.8);
    flags.rotation.y = wall.rotation.y;
    for (const x of [-7, 7, -12.61, 12.61])
      banner(
        flags,
        x,
        x * x < 88 ? 9.13 : 6.42,
        1.76,
        sign > 0 ? 1 : 0,
        1.98,
        4.87,
      );
    const g = at(fixed, new G(), sign * 16.8, 0, 0);
    g.rotation.y = (-sign * Math.PI) / 2;
    for (let j = -5; j <= 5; j++) {
      box(g, stone, 4, 7, 2, j * 4, 3.5, 0);
      for (let k = 0; k < 3; k++)
        box(g, stone, 0.83, 0.97, 1.76, j * 4 + (k - 1) * 1.33, 7.44, 0);
    }
    for (let j = 1; j <= 8; j++) {
      const h = j * 0.155;
      box(g, bone, 20, h, 0.5, 0, h / 2, 7.55 - j * 0.5);
      box(g, wood, 20, 0.054, 0.072, 0, h, 7.76 - j * 0.5);
    }
    box(g, wood, 20, 1.24, 2.65, 0, 0.62, 2.06);
    for (let j = -3; j <= 3; j++) {
      const x = j * 3.1;
      box(g, wood, 0.25, 4.6, 0.24, x, 3.5, 1.24);
      box(g, wood, 0.2, 3.9, 0.2, x, 3.12, 3.16);
      box(g, wood, 0.16, 2.9, 0.16, x, 5.39, 2.1).rotation.x = -1.24;
      for (const d of [-1, 1])
        box(g, wood, 0.15, 1.48, 0.15, x + d * 0.45, 4.51, 3.16).rotation.z =
          -d * 0.7;
    }
    box(g, wood, 20, 0.26, 0.23, 0, 5.02, 3.19);
    box(g, roof, 21, 0.24, 4.32, 0, 5.55, 2.17).rotation.x = 0.32;
    const parent = at(scene, new G(), g.position.x, 0, 0);
    parent.rotation.y = g.rotation.y;
    for (const j of [-2, -1, 0, 1, 2])
      banner(parent, j * 3.1, 5, 3.42, j > 0 ? 1 : 0, 1.2, 1.87);
    shade(sign * 15, 1.27, 0, 5, 27);
    shade(0, 0.044, sign * 19.5, 52, 5);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU,
      x = 49 * Math.cos(a),
      z = 57 * Math.sin(a),
      y = 6 + random() * 8;
    shell(
      fixed,
      roof,
      [
        [0, 3.8],
        [y, 3.8],
      ],
      12,
    ).position.set(x, 0, z);
    shell(
      fixed,
      roof,
      [
        [y, 4.7],
        [y + 3 + random() * 6, 0.21],
      ],
      6,
    ).position.set(x, 0, z);
  }
  const grass = [solid(0x4d5423), solid(0x69602d), solid(0x877140)];
  const blades: number[][] = [[], [], []];
  for (let j = 0; j < 650; j++) {
    const x = random() * 31 - 15.5,
      z = random() * 38 - 19;
    if (floor(x, z) > 0) continue;
    const edge = Math.abs(x) > 8 || Math.abs(z) > 15;
    if (j < 320)
      orb(
        fixed,
        stone,
        0.03 + random() * 0.136,
        0.02 + random() * 0.045,
        0.066,
        x,
        0.003,
        z,
        6,
      );
    if (!edge && random() < 0.87) continue;
    for (let k = 0; k < 19; k++) {
      const a = random() * TAU,
        d = random() * 0.31,
        r = 0.013,
        X = x + d * Math.cos(a),
        Z = z + d * Math.sin(a);
      blades[k % 3].push(
        X - r,
        0,
        Z,
        X + r,
        0,
        Z + 0.015,
        X + 0.123 * Math.cos(a),
        0.033 + random() * (edge ? 0.28 : 0.12),
        Z + 0.112 * Math.sin(a),
      );
    }
  }
  blades.forEach((v, i) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    mesh(scene, geo, grass[i]).castShadow = false;
  });
  batch(fixed);
  for (const o of fixed.children)
    if (o instanceof T.Mesh && [mud, shadow, black].includes(o.material))
      o.castShadow = false;
  const barrel = new G();
  shell(
    barrel,
    wood,
    [
      [-0.48, 0],
      [-0.48, 0.33],
      [0, 0.39],
      [0.48, 0.33],
      [0.48, 0],
    ],
    18,
    18,
  );
  for (const y of [-0.39, -0.21, 0.17, 0.36]) {
    const r = 0.41 - Math.abs(y) * 0.13;
    shell(
      barrel,
      iron,
      [
        [y, r],
        [y + 0.05, r],
      ],
      18,
    );
  }
  batch(barrel);
  const kegs = [0, 1, 2, 3].map(() => at(scene, barrel.clone()));
  const dropped: T.Group[] = [];
  const dust = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(530 * 3), 3);
  dust.setAttribute("position", points);
  const embers = at(
    scene,
    new T.Points(
      dust,
      new T.PointsMaterial({
        map: glow,
        size: 0.097,
        transparent: true,
        opacity: 0.94,
        color: 0xffbb60,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  embers.frustumCulled = false;
  const smokeMat = new T.SpriteMaterial({
    map: glow,
    color: 0x38302b,
    transparent: true,
    depthWrite: false,
    opacity: 0.23,
  });
  const smoke = Array.from({ length: 48 }, () =>
    at(scene, new T.Sprite(smokeMat)),
  );
  return (
    time: number,
    state: State | null,
    cam: T.Camera,
    quality: number,
  ) => {
    for (const f of flags) {
      const p = f.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++)
        p.setZ(
          i,
          0.065 * Math.sin(p.getX(i) * 10 + time * 2 + p.getY(i)) +
            0.06 * (1 - p.getY(i)) * Math.cos(time * 2.7 + p.getY(i) * 3),
        );
      p.needsUpdate = true;
      f.geometry.computeVertexNormals();
    }
    const nearest = fire
      .slice()
      .sort(
        (a, b) =>
          a.obj.position.distanceToSquared(cam.position) -
          b.obj.position.distanceToSquared(cam.position),
      );
    orange.forEach((l, i) => {
      l.position.copy(nearest[i].obj.position);
      l.position.y += 0.4;
      l.intensity = quality ? 32 + 6 * Math.sin(time * 16 + i) : 0;
    });
    fire.forEach(({ obj, flame }, i) => {
      const k = Math.sin(i + time * 18) * 0.13;
      flame.scale.set(0.74 + k, 0.97 + k, 0.81);
      flame.rotation.y = time * 6 + i;
      obj.scale.setScalar(4.7 + k * 2);
    });
    for (let i = 0; i < points.count; i++) {
      const f = fire[i % fire.length],
        t = (i * 0.163 + time * 0.411) % 1;
      points.setXYZ(
        i,
        f.obj.position.x +
          Math.sin(i * 81 + t * 5) * (0.24 + t * 0.42) +
          t * t * 0.72,
        f.base + t * 2.7,
        f.obj.position.z + Math.cos(i + t * 2) * 0.49,
      );
    }
    points.needsUpdate = true;
    smoke.forEach((o, i) => {
      const f = fire[i % 8],
        t = (i * 0.314 + time * 0.21) % 1;
      o.scale.setScalar(1 + t * 3.3);
      o.position.copy(f.obj.position);
      o.position.y += t * 4 + 0.52;
      o.position.x += t * t * 2 + Math.sin(i) * 0.27;
    });
    kegs.forEach((o, j) => {
      const b = state?.barrels[j];
      o.visible = !!b;
      if (b) {
        o.position.copy(b);
        o.quaternion.set(b.qx, b.qy, b.qz, b.qw);
      }
    });
    for (const o of dropped) o.visible = false;
    state?.drops.forEach((d, i) => {
      let o = dropped[i];
      if (!o || o.userData.id !== d.weapon) {
        if (o) scene.remove(o);
        o = dropped[i] = at(scene, weapon(d.weapon));
        o.userData.id = d.weapon;
      }
      o.visible = true;
      o.position.set(d.x, floor(d.x, d.z) + 0.09, d.z);
      o.rotation.z = 1.53;
    });
  };
}
