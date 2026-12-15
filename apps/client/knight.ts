import * as T from "three";
import {
  V,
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
  type Mat,
} from "./forge.ts";
import {
  jobs,
  weapons,
  clamp,
  type Actor,
} from "../../packages/shared/model.ts";
import { blade } from "../../packages/combat/index.ts";

const up = new V(0, 1, 0),
  palettes = [0xc09a56, 0xe3e1d3, 0x956348];
let template: ReturnType<typeof forge> | undefined;
function forge() {
  const finishes = palettes.map((h) => pbr("plate", h, 0.82));
  const plates = [pbr("plate", 0xc0c9d2, 0.95), pbr("plate", 0x9ca6a8, 0.95)];
  const dyes = [pbr("linen", 0x214f70), pbr("linen", 0x8c1b22)];
  const emblems = [0, 1, 2].map((n) => heraldry(n, "#efca7f"));
  const gold = finishes[0],
    plate = plates[0],
    black = pbr("plate", 0x383338),
    mail = pbr("links", 0x999693, 1, 0.75),
    leather = pbr("linen", 0x452a21),
    cloth = dyes[0],
    emblem = emblems[0],
    dark = solid(0x080606);
  const torso = new G(),
    head = new G(),
    skirt = new G();
  shell(torso, mail, [
    [0.83, 0.24, 0.155],
    [1.27, 0.28, 0.18],
    [1.44, 0.28, 0.13],
    [1.53, 0.145, 0.131],
    [1.67, 0.128, 0.116],
  ]);
  shell(
    torso,
    plate,
    [
      [0.96, 0.21, 0.157],
      [1.08, 0.194, 0.15],
      [1.18, 0.242, 0.188, -0.01],
      [1.33, 0.293, 0.218, -0.018],
      [1.39, 0.29, 0.196, -0.024],
      [1.49, 0.22, 0.134],
      [1.5, 0.15, 0.13],
    ],
    40,
    18,
  );
  for (let j = 0; j < 3; j++) {
    const y = 1.006 + j * 0.062,
      w = 0.23 - j * 0.008;
    shell(
      torso,
      j === 0 ? leather : plate,
      [
        [y - 0.017, w, 0.18],
        [y, w + 0.002, 0.18],
        [y + 0.062, w - 0.016, 0.158],
      ],
      32,
    );
    shell(
      torso,
      gold,
      [
        [y - 0.016, w + 0.001, 0.181],
        [y - 0.01, w + 0.003, 0.183],
      ],
      32,
    );
  }
  for (const s of [-1, 1]) {
    const strap = box(
      torso,
      leather,
      0.067,
      0.5,
      0.023,
      s * 0.158,
      1.26,
      -0.16,
      0.009,
    );
    strap.rotation.z = s * -0.31;
    strap.rotation.y = -s * 0.44;
    for (let j = 0; j < 3; j++)
      orb(
        torso,
        gold,
        0.009,
        0.009,
        0.009,
        s * (0.145 + j * 0.016),
        1.23 + j * 0.055,
        -0.186,
      );
  }
  box(torso, gold, 0.091, 0.065, 0.028, 0, 1.021, -0.177, 0.008);
  box(torso, black, 0.058, 0.038, 0.03, 0, 1.021, -0.18, 0.005);
  for (const s of [-1, 1]) {
    const e = mesh(
      torso,
      new T.PlaneGeometry(0.245, 0.251),
      emblem,
      0,
      1.335,
      s < 0 ? -0.247 : 0.208,
    );
    e.rotation.y = s < 0 ? Math.PI : 0;
  }
  shell(
    skirt,
    mail,
    [
      [0.664, 0.295, 0.205],
      [0.894, 0.256, 0.17],
      [1.01, 0.22, 0.15],
    ],
    32,
  );
  for (let j = 0; j < 3; j++) {
    const h = 0.77 + j * 0.07,
      r = 0.302 - j * 0.024;
    shell(
      skirt,
      plate,
      [
        [h, r, 0.213 - j * 0.012],
        [h + 0.087, r - 0.027, 0.19 - j * 0.012],
      ],
      36,
      12,
    );
    shell(
      skirt,
      gold,
      [
        [h, r + 0.002, 0.215 - j * 0.012],
        [h + 0.008, r + 0.002, 0.214 - j * 0.012],
      ],
      36,
    );
  }
  for (const a of [0, Math.PI]) {
    const tab = shell(
      skirt,
      cloth,
      [
        [0.46, 0.318, 0.258],
        [0.7, 0.32, 0.239],
        [0.98, 0.25, 0.183],
      ],
      24,
      20,
      -0.44,
      0.88,
    );
    tab.rotation.y = a;
    const trim = shell(
      skirt,
      gold,
      [
        [0.48, 0.322, 0.262],
        [0.494, 0.322, 0.262],
      ],
      20,
      20,
      -0.44,
      0.88,
    );
    trim.rotation.y = a;
  }
  // Gorget and gathered scarf.
  for (let j = 0; j < 4; j++) {
    const r = 0.228 - j * 0.021,
      h = 1.415 + 0.033 * j;
    const o = shell(
      torso,
      cloth,
      [
        [h, r, 0.89 * r],
        [h + 0.03, r + 0.012, 0.93 * r],
        [h + 0.085, r - 0.017, 0.8 * r],
      ],
      42,
      11,
    );
    o.rotation.z = 0.035 * Math.cos(j * 2.7);
    o.position.x = o.rotation.z * 1.41;
  }
  // The helmet origin is at eye level.
  shell(
    head,
    plate,
    [
      [-0.183, 0.104, 0.115],
      [-0.12, 0.154, 0.158],
      [-0.001, 0.168, 0.188],
      [0.08, 0.159, 0.18],
      [0.133, 0.138, 0.154],
      [0.178, 0.088, 0.107],
      [0.204, 0.026, 0.036],
      [0.207, 0, 0],
    ],
    48,
    8,
  );
  shell(
    head,
    dark,
    [
      [-0.047, 0.17, 0.203],
      [0.05, 0.17, 0.207],
    ],
    44,
    0,
    -1.47,
    2.94,
  );
  shell(
    head,
    plate,
    [
      [-0.164, 0.106, 0.166, -0.012],
      [-0.13, 0.14, 0.212, -0.015],
      [-0.055, 0.165, 0.24, -0.008],
      [-0.012, 0.171, 0.228],
    ],
    46,
    0,
    -1.49,
    2.98,
  );
  shell(
    head,
    plate,
    [
      [0.017, 0.175, 0.239],
      [0.045, 0.178, 0.225],
      [0.105, 0.157, 0.18],
      [0.16, 0.117, 0.127],
      [0.201, 0.047, 0.061],
      [0.213, 0, 0],
    ],
    48,
    0,
    -1.6,
    3.2,
  );
  for (const [h, w, d] of [
    [-0.151, 0.124, 0.2],
    [-0.014, 0.173, 0.231],
    [0.017, 0.18, 0.241],
    [0.052, 0.178, 0.223],
  ]) {
    shell(
      head,
      gold,
      [
        [h - 0.004, w, d],
        [h + 0.004, w, d],
      ],
      42,
      0,
      -1.55,
      3.1,
    );
  }
  for (const side of [-1, 1]) {
    for (let j = 1; j <= 6; j++) {
      const a = j * 0.173 * side;
      const gap = orb(
        head,
        dark,
        0.007,
        0.034,
        0.005,
        Math.sin(a) * 0.161,
        -0.077,
        -Math.cos(a) * 0.236 - 0.012,
      );
      gap.rotation.y = -a;
      gap.rotation.x = -0.24 * Math.cos(a);
      orb(
        head,
        gold,
        0.006,
        0.006,
        0.006,
        0.16 * Math.sin(a),
        0.089,
        -0.197 * Math.cos(a),
      );
    }
    for (const [r, m] of [
      [0.046, black],
      [0.036, gold],
      [0.021, plate],
    ] as const)
      orb(head, m, r, r, r, side * (0.21 - r * 0.94), 0.012, 0);
  }
  box(head, gold, 0.014, 0.095, 0.013, 0, 0.017, -0.236, 0.003);
  for (let j = 0; j < 23; j++) {
    const a = j * 0.128;
    orb(
      head,
      gold,
      0.009,
      0.012,
      0.014,
      0,
      0.045 + 0.17 * Math.sin(a),
      -0.214 * Math.cos(a),
    );
  }
  // A swept horsehair crest, built from curved locks.
  for (let j = 0; j < 24; j++) {
    const dx = Math.cos(j * 2.4) * 0.038,
      f = j / 24;
    const path = new T.CatmullRomCurve3([
      new V(0, 0.19, -0.015),
      new V(dx, 0.27 + f * 0.08, 0.05),
      new V(dx * 1.6, 0.295 + f * 0.077, 0.223),
      new V(dx, 0.183 + f * 0.127, 0.335),
      new V(dx * 1.2, 0.03 + f * 0.18, 0.365 + 0.075 * f),
    ]);
    mesh(head, new T.TubeGeometry(path, 11, 0.012, 5, false), cloth);
  }
  shell(
    head,
    gold,
    [
      [0.19, 0.05],
      [0.241, 0.046],
      [0.25, 0.04],
    ],
    16,
    8,
  );
  function shoulder() {
    const g = new G();
    for (let j = 0; j < 4; j++) {
      const y = -0.176 + j * 0.066,
        r = 0.131 + 0.012 * j;
      shell(
        g,
        plate,
        [
          [y, r, r * 1.26],
          [y + 0.04, r * 1.02, r * 1.27],
          [y + 0.097, r * 0.82, r],
          [y + 0.127, r * 0.52, r * 0.68],
          [y + 0.14, 0, 0],
        ],
        28,
        12,
      );
      shell(
        g,
        gold,
        [
          [y, r + 0.003, r * 1.27],
          [y + 0.011, r + 0.005, r * 1.29],
        ],
        28,
        12,
      );
      for (let n = 0; n < 10; n++) {
        const a = (n * TAU) / 10;
        orb(
          g,
          gold,
          0.007,
          0.007,
          0.007,
          r * Math.sin(a) * 1.025,
          y + 0.026,
          r * 1.284 * Math.cos(a),
          8,
        );
      }
    }
    return batch(g);
  }
  function limb(leg: boolean, lower: boolean) {
    const g = new G(),
      r = leg ? 0.119 : 0.083;
    shell(
      g,
      mail,
      [
        [0, r],
        [0.91, r * 0.84],
        [1, 0.03],
      ],
      18,
    );
    shell(
      g,
      plate,
      [
        [0.105, r * 0.86],
        [0.17, r * 1.05],
        [0.46, r * 1.12],
        [0.78, r * 0.89],
        [0.9, r * 0.86],
      ],
      26,
      10,
    );
    for (const y of [0.14, 0.79])
      shell(
        g,
        gold,
        [
          [y, r * (y < 0.2 ? 1.06 : 0.93)],
          [y + 0.033, r * (y < 0.2 ? 1.08 : 0.94)],
        ],
        26,
      );
    orb(g, plate, r * 1.1, 0.24, r * 1.15, 0, 0, 0);
    if (leg && lower) {
      orb(g, leather, 0.104, 0.226, 0.183, 0, 0.985, -0.056);
      for (let i = 0; i < 4; i++)
        orb(g, plate, 0.099, 0.172, 0.078, 0, 0.89 + i * 0.018, -0.044 * i);
    }
    return batch(g);
  }
  const glove = new G();
  orb(glove, leather, 0.081, 0.094, 0.084);
  for (let j = 0; j < 4; j++)
    orb(glove, plate, 0.075, 0.023, 0.047, 0, j * 0.034 - 0.046, -0.048);
  const shield = new G();
  const shape = new T.Shape();
  shape.moveTo(-0.32, 0.37);
  shape.lineTo(0, 0.43);
  shape.lineTo(0.32, 0.37);
  shape.quadraticCurveTo(0.364, -0.21, 0, -0.49);
  shape.quadraticCurveTo(-0.364, -0.21, -0.32, 0.37);
  for (const [material, k, z] of [
    [gold, 1, 0],
    [cloth, 0.93, -0.016],
  ] as const) {
    const m = mesh(
      shield,
      new T.ExtrudeGeometry(shape, {
        depth: 0.04,
        bevelSegments: 2,
        bevelSize: 0.013,
        bevelThickness: 0.01,
      }),
      material,
      0,
      0,
      z,
    );
    m.scale.setScalar(k);
  }
  mesh(
    shield,
    new T.PlaneGeometry(0.5, 0.53),
    emblem,
    0,
    0.036,
    -0.03,
  ).rotation.y = Math.PI;
  return {
    finishes,
    plates,
    dyes,
    emblems,
    torso: batch(torso),
    head: batch(head),
    skirt: batch(skirt),
    shoulder: shoulder(),
    thigh: limb(true, false),
    shin: limb(true, true),
    upper: limb(false, false),
    lower: limb(false, true),
    glove: batch(glove),
    shield: batch(shield),
  };
}
const tools = new Map<number, T.Group>();
export function weapon(index: number) {
  if (tools.has(index)) return tools.get(index)!.clone();
  const g = new G(),
    metal = pbr("plate", 0xf3f4fb, 0.73),
    gold = pbr("plate", 0xd39b51),
    grip = pbr("oak", 0x784736),
    l = weapons[index].length;
  if (index >= 10) {
    const arc = new G();
    const cross = index === 11;
    const radius = cross ? 0.47 : 0.79;
    for (const sign of [-1, 1]) {
      const tip = new V(0, radius * sign, 0.28);
      const curve = new T.CatmullRomCurve3([
        new V(),
        new V(0, radius * 0.32 * sign, -0.05),
        new V(0, radius * 0.79 * sign, 0.094),
        tip,
      ]);
      mesh(arc, new T.TubeGeometry(curve, 24, 0.027, 9), grip);
      mesh(
        arc,
        new T.TubeGeometry(
          new T.LineCurve3(tip, new V(0, 0, 0.32)),
          1,
          0.004,
          5,
        ),
        metal,
      );
      orb(arc, gold, 0.031, 0.041, 0.03, tip.x, tip.y, tip.z);
    }
    if (cross) {
      arc.rotation.z = Math.PI / 2;
      box(g, grip, 0.091, 0.11, 0.95, 0, -0.021, 0.17, 0.016);
      box(g, metal, 0.075, 0.026, 0.81, 0, 0.043, 0.15);
      box(g, gold, 0.107, 0.177, 0.067, 0, -0.097, 0.364, 0.01);
    }
    g.add(arc);
    shell(
      g,
      gold,
      [
        [-0.093, 0.034],
        [0.093, 0.034],
      ],
      12,
    );
  } else if (index <= 3) {
    shell(
      g,
      metal,
      [
        [0.11, 0.056, 0.019],
        [l * 0.67, 0.042, 0.016],
        [l * 0.9, 0.033, 0.01],
        [l, 0, 0],
      ],
      8,
    );
    for (const s of [-1, 1])
      box(g, gold, 0.181, 0.028, 0.052, s * 0.089, 0.122, 0, 0.009).rotation.z =
        s * 0.16;
    shell(
      g,
      grip,
      [
        [-0.19, 0.027],
        [0.12, 0.028],
      ],
      12,
    );
    orb(g, gold, 0.045, 0.059, 0.044, 0, -0.212, 0);
  } else {
    shell(
      g,
      grip,
      [
        [-0.35, 0.03],
        [l - 0.12, 0.033],
      ],
      12,
    );
    shell(
      g,
      gold,
      [
        [l - 0.29, 0.038],
        [l - 0.23, 0.036],
      ],
      12,
    );
    if (index === 8 || index === 9)
      shell(
        g,
        metal,
        [
          [l - 0.34, 0.038, 0.03],
          [l - 0.23, 0.072, 0.022],
          [l, 0, 0],
        ],
        8,
      );
    if ([4, 5, 9].includes(index)) {
      const shape = new T.Shape();
      shape.moveTo(-0.056, 0);
      shape.lineTo(0.095, -0.046);
      shape.lineTo(0.19, -0.01);
      shape.quadraticCurveTo(0.32, -0.17, 0.235, -0.36);
      shape.quadraticCurveTo(0.125, -0.155, -0.056, -0.17);
      mesh(
        g,
        new T.ExtrudeGeometry(shape, {
          depth: 0.036,
          bevelSegments: 2,
          bevelThickness: 0.012,
          bevelSize: 0.01,
        }),
        metal,
        0,
        l - (index === 9 ? 0.2 : 0),
        -0.018,
      );
    }
    if (index === 6) box(g, metal, 0.38, 0.16, 0.15, 0, l - 0.09, 0, 0.025);
    if (index === 7)
      shell(
        g,
        metal,
        [
          [l - 0.28, 0.043],
          [l - 0.14, 0.13],
          [l - 0.04, 0.104],
          [l, 0],
        ],
        24,
        8,
      );
  }
  batch(g);
  tools.set(index, g);
  return g.clone();
}
function connect(part: T.Group, a: T.Vector3, b: T.Vector3) {
  const d = b.clone().sub(a);
  part.position.copy(a);
  part.scale.y = d.length();
  part.quaternion.setFromUnitVectors(up, d.normalize());
}
export class Knight {
  root = new G();
  body = new G();
  torso: T.Group;
  head: T.Group;
  skirt: T.Group;
  shield: T.Group;
  parts;
  tool = new G();
  equipped = -1;
  constructor(p: Actor) {
    const k = (template ??= forge());
    this.root.add(this.body);
    this.head = at(this.body, k.head.clone(), 0, 1.717, 0);
    this.torso = at(this.body, k.torso.clone());
    this.skirt = at(this.body, k.skirt.clone());
    this.shield = at(this.body, k.shield.clone());
    this.parts = [-1, 1].map((s) => ({
      s,
      shoulder: at(this.body, k.shoulder.clone(), s * 0.308, 1.389, 0),
      upper: at(this.body, k.upper.clone()),
      lower: at(this.body, k.lower.clone()),
      hand: at(this.body, k.glove.clone()),
      thigh: at(this.body, k.thigh.clone()),
      shin: at(this.body, k.shin.clone()),
    }));
    this.root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.material === k.finishes[0]) o.material = k.finishes[p.trim];
      else if (o.material === k.plates[0])
        o.material = k.plates[p.job === 0 ? 0 : 1];
      else if (o.material === k.dyes[0])
        o.material = k.dyes[p.team === 1 ? 0 : 1];
      else if (o.material === k.emblems[0]) o.material = k.emblems[p.crest];
    });
  }
  update(p: Actor, time: number, first = false, menu = false) {
    if (this.equipped !== p.weapon) {
      this.body.remove(this.tool);
      this.tool = at(this.body, weapon(p.weapon));
      this.equipped = p.weapon;
    }
    const dead = p.phase === "down" ? clamp(p.t * 2.3, 0, 1) : 0,
      block = p.phase === "block";
    this.root.position.set(p.x, p.y + 0.23 * dead, p.z);
    this.root.rotation.y = -p.yaw;
    this.body.rotation.x = -dead * 1.56 + p.flash * 0.53;
    this.head.visible = this.torso.visible = this.skirt.visible = !first;
    this.head.rotation.x = p.pitch * 0.56 + 0.03 * Math.sin(time * 1.7);
    this.head.rotation.y = menu ? -0.18 + Math.sin(time * 0.49) * 0.067 : 0;
    const b = blade(p),
      c = p.crouch ? 0.325 : 0;
    this.body.position.y =
      -c + Math.sin(time * 2.3) * 0.008 + Math.sin(p.walk * 2) * 0.019;
    this.torso.rotation.y = b.blend * b.dir.x * -0.39;
    this.shield.visible = jobs[p.job].shield && p.weapon < 5 && p.weapon !== 2;
    for (const q of this.parts) {
      const { s } = q,
        step = s * Math.sin(p.walk);
      const hip = new V(0.135 * s, 0.87, 0),
        knee = new V(
          s * 0.177,
          0.484 + c * 0.48,
          -0.115 + step * 0.173 - c * 0.66,
        ),
        foot = new V(
          s * 0.183,
          0.094 + c + Math.max(0, s * Math.cos(p.walk)) * 0.106,
          step * 0.35 + 0.061 * s,
        );
      if (p.move === "kick" && s === 1) {
        knee.z -= b.blend * 0.47;
        knee.y += b.blend * 0.43;
        foot.z -= b.blend;
        foot.y += b.blend * 0.82;
      }
      q.thigh.visible = q.shin.visible = q.shoulder.visible = !first;
      connect(q.thigh, hip, knee);
      connect(q.shin, knee, foot);
      const shoulder = q.shoulder.position;
      shoulder.z = 0.074 * step - 0.083 * b.blend * s;
      q.shoulder.rotation.z = 0.17 * s + 0.22 * step;
      const hand =
        s === 1
          ? new V().copy(b.hand)
          : new V(
              block ? -0.145 : -0.407,
              block ? 1.3 : 1.04,
              block ? -0.515 : -0.273,
            );
      if (!menu && !block) hand.z -= step * 0.132 * (1 - b.blend);
      if (menu && s === 1) hand.set(0.379, 1.11, -0.245);
      if (!this.shield.visible && s < 0 && [2, 5, 8, 9].includes(p.weapon))
        hand.copy(b.hand).addScaledVector(new V().copy(b.dir), -0.225);
      if (p.weapon >= 10) {
        const pull = p.phase === "wind" ? b.blend : 0;
        if (s === 1)
          hand.set(0.15, 1.18 + 0.29 * b.blend + p.pitch * 0.61, -0.58);
        else hand.set(0.054, 1.18 + 0.29 * b.blend, -0.33 + pull * 0.26);
      }
      const elbow = shoulder.clone().lerp(hand, 0.52);
      const offset = Math.sqrt(
        Math.max(0.003, 0.128 - shoulder.distanceToSquared(hand) * 0.25),
      );
      elbow.add(new V(s * 0.52, -0.65, 0.58).multiplyScalar(offset));
      connect(q.upper, shoulder, elbow);
      connect(q.lower, elbow, hand);
      q.hand.position.copy(hand);
      if (s === 1) {
        this.tool.position.copy(hand);
        if (p.weapon >= 10)
          this.tool.rotation.set(p.pitch, 0, p.weapon === 10 ? -0.13 : 0);
        else
          this.tool.quaternion.setFromUnitVectors(
            up,
            menu
              ? new V(0.11, 0.991, 0.04).normalize()
              : new V().copy(b.dir).normalize(),
          );
      } else {
        this.shield.position.copy(hand);
        this.shield.position.z -= 0.12;
        if (first) this.shield.position.y -= 0.095;
        this.shield.rotation.y = block ? 0.08 : 0.72;
      }
    }
  }
}
