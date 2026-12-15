import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

export const V = T.Vector3,
  G = T.Group,
  TAU = Math.PI * 2;
export type Mat = T.Material;
export const loader = new T.TextureLoader();
const maps = new Map<string, T.Texture[]>();
export async function materials(scene: T.Scene) {
  const usePack = __HAVEN__;
  const tex = async (path: string, color: boolean) => {
    const t = await loader.loadAsync("/" + path);
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  const sky = usePack
    ? await new HDRLoader().loadAsync("/haven/sky.hdr")
    : await tex("storm.jpg", true);
  sky.mapping = T.EquirectangularReflectionMapping;
  scene.background = scene.environment = sky;
  scene.backgroundIntensity = 1.44;
  scene.environmentIntensity = 1.55;
  await Promise.all(
    ["wall", "oak", "mud", "plate", "linen", "links"].map(async (name) => {
      const base =
        (usePack && ["wall", "mud"].includes(name) ? "haven/" : "") + name;
      maps.set(
        name,
        await Promise.all(
          ["", "-n", "-orm"].map((s) => tex(base + s + ".jpg", !s)),
        ),
      );
    }),
  );
}
export function pbr(
  name: string,
  color = 0xffffff,
  roughness = 1,
  metalness = 1,
  repeat = 1,
) {
  const [map, normalMap, orm] = maps.get(name)!.map((t) => {
    if (repeat === 1) return t;
    const c = t.clone();
    c.repeat.setScalar(repeat);
    c.needsUpdate = true;
    return c;
  });
  return new T.MeshStandardMaterial({
    color,
    map,
    roughness,
    metalness,
    normalMap,
    aoMap: orm,
    metalnessMap: orm,
    roughnessMap: orm,
    side: T.DoubleSide,
  });
}
export function solid(color: number) {
  return new T.MeshStandardMaterial({ color, side: T.DoubleSide });
}
export function at<A extends T.Object3D>(
  parent: T.Object3D,
  node: A,
  x = 0,
  y = 0,
  z = 0,
) {
  parent.add(node);
  node.position.set(x, y, z);
  return node;
}
export function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  m: Mat,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = at(parent, new T.Mesh(geo, m), x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export function box(
  g: T.Object3D,
  m: Mat,
  w: number,
  h: number,
  l: number,
  x = 0,
  y = 0,
  z = 0,
  r = 0,
) {
  const geo = r
    ? new RoundedBoxGeometry(w, h, l, 1, r)
    : new T.BoxGeometry(w, h, l);
  return mesh(g, geo, m, x, y, z);
}
export function orb(
  g: T.Object3D,
  m: Mat,
  w: number,
  h: number,
  l: number,
  x = 0,
  y = 0,
  z = 0,
  n = 12,
) {
  const o = mesh(g, new T.SphereGeometry(1, n, Math.ceil(n * 0.7)), m, x, y, z);
  o.scale.set(w, h, l);
  return o;
}
// Profile swept around the vertical axis. Each course can vary in depth and offset.
export type Row = [number, number, number?, number?];
export function shell(
  parent: T.Object3D,
  m: Mat,
  rows: Row[],
  n = 24,
  flutes = 0,
  start = -Math.PI,
  arc = TAU,
) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  rows.forEach(([y, w, d = w, z = 0], j) => {
    for (let k = 0; k <= n; k++) {
      const a = start + (arc * k) / n,
        scale = flutes ? 1 + 0.024 * Math.cos(flutes * a) : 1;
      pos.push(w * Math.sin(a) * scale, y, z - d * Math.cos(a) * scale);
      uv.push(k / n, (y - rows[0][0]) / (rows.at(-1)![0] - rows[0][0] || 1));
      if (j && k) {
        const i = j * (n + 1) + k;
        idx.push(i - n - 2, i - 1, i, i - n - 2, i, i - n - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(parent, geo, m);
}
export function batch(root: T.Group) {
  const buckets = new Map<Mat, T.BufferGeometry[]>();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const geo = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    const list = buckets.get(o.material) ?? [];
    list.push(geo);
    buckets.set(o.material, list);
    o.geometry.dispose();
  });
  root.clear();
  for (const [m, parts] of buckets) {
    mesh(root, mergeGeometries(parts), m);
    for (const g of parts) g.dispose();
  }
  return root;
}
export function paint(
  size: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function heraldry(type: number, color: string) {
  const map = paint(512, (c) => {
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = 7;
    c.translate(256, 256);
    const poly = (a: number[]) => {
      c.beginPath();
      for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
      c.closePath();
      c.fill();
    };
    if (type === 0) {
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        poly([
          8, -38, 75, -120, 213, -159, 162, -100, 84, -77, 28, -19, 141, -77,
          193, -88, 143, -30, 65, -10, 150, -23, 109, 17, 45, 17, 101, 46, 74,
          63, 14, 30,
        ]);
        c.restore();
      }
      poly([
        0, -205, 24, -155, 10, -75, 10, 109, 34, 136, 0, 208, -34, 136, -10,
        109, -10, -75, -24, -155,
      ]);
    } else if (type === 1) {
      poly([
        -161, 74, -214, -130, -96, -39, 0, -184, 96, -39, 214, -130, 161, 74,
      ]);
      poly([-157, 97, 157, 97, 147, 128, -147, 128]);
    } else {
      for (let j = 0; j < 4; j++) {
        poly([
          0, -222, 41, -154, 12, -79, 70, -40, 32, -2, -32, -2, -70, -40, -12,
          -79, -41, -154,
        ]);
        c.rotate(Math.PI / 2);
      }
    }
  });
  return new T.MeshStandardMaterial({
    map,
    alphaTest: 0.5,
    color: 0xffe6b1,
    roughness: 0.5,
    metalness: 0.5,
    side: T.DoubleSide,
  });
}
export function halo() {
  return paint(128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(0.21, "#ffffff90");
    grad.addColorStop(0.58, "#ffffff25");
    grad.addColorStop(1, "#ffffff00");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
}
