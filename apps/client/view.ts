import * as T from "three";
import { arena } from "./arena.ts";
import { at, halo, materials, V } from "./forge.ts";
import { Knight } from "./knight.ts";
import {
  clamp,
  fighter,
  floor,
  pillars,
  type Actor,
  type Effect,
  type Profile,
  type State,
} from "../../packages/shared/model.ts";
// A shared instance buffer per geometry/material pair. The rig stays off-scene.
class Crowd {
  batches = new Map<string, T.InstancedMesh>();
  frustum = new T.Frustum();
  bounds = new T.Sphere(new V(), 3.4);
  begin(camera: T.Camera) {
    this.frustum.setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    for (const group of this.batches.values()) group.count = 0;
  }
  queue(scene: T.Scene, root: T.Group) {
    this.bounds.center.copy(root.position);
    this.bounds.center.y += 1;
    if (!this.frustum.intersectsSphere(this.bounds)) return;
    root.updateMatrixWorld();
    root.traverseVisible((part) => {
      if (!(part instanceof T.Mesh)) return;
      const name = part.geometry.id + ":" + part.material.id;
      let batch = this.batches.get(name);
      if (!batch) {
        // 16 seats and up to 15 bots, with at most two identical limbs each.
        batch = new T.InstancedMesh(part.geometry, part.material, 64);
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        batch.frustumCulled = false;
        batch.count = 0;
        batch.castShadow = batch.receiveShadow = true;
        scene.add(batch);
        this.batches.set(name, batch);
      }
      batch.setMatrixAt(batch.count++, part.matrixWorld);
    });
  }
  finish() {
    for (const group of this.batches.values()) {
      group.visible = group.count > 0;
      if (group.visible) group.instanceMatrix.needsUpdate = true;
    }
  }
}
export class View {
  crowd = new Crowd();
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(65, 1, 0.045, 130);
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas")!,
    antialias: true,
    powerPreference: "high-performance",
  });
  sun = at(this.scene, new T.DirectionalLight(0xffdfae, 3.2), 11, 18, -15);
  rim = at(this.scene, new T.PointLight(0xff8039, 5, 4), -1.42, 2.1, 3.03);
  key = at(this.scene, new T.PointLight(0xffe6c6, 3, 4), 0.81, 2.41, 1.05);
  actors = new Map<string, { key: string; model: Knight; shadow: T.Mesh }>();
  quality = 2;
  land!: ReturnType<typeof arena>;
  shade = new T.MeshBasicMaterial({
    map: halo(),
    color: 0x100b06,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  disc = new T.PlaneGeometry(2.4, 1.65);
  arrows: T.Mesh[] = [];
  bits = Array.from({ length: 80 }, () => ({
    mesh: at(
      this.scene,
      new T.Mesh(
        new T.OctahedronGeometry(0.011),
        new T.MeshBasicMaterial({ color: 0xffb948 }),
      ),
    ),
    v: new V(),
    life: 0,
  }));
  rain = new T.BufferAttribute(new Float32Array(1800 * 6), 3);
  weather: T.LineSegments;
  shake = 0;
  constructor() {
    const { scene, renderer, sun } = this;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", this.rain);
    this.weather = at(
      scene,
      new T.LineSegments(
        geo,
        new T.LineBasicMaterial({
          color: 0xb6ccd6,
          transparent: true,
          opacity: 0.215,
          depthWrite: false,
        }),
      ),
    );
    this.weather.frustumCulled = false;
    scene.fog = new T.FogExp2(0x929899, 0.034);
    scene.add(new T.HemisphereLight(0xcfe3ff, 0xa59585, 1.66));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    Object.assign(sun.shadow.camera, {
      top: 25,
      bottom: -25,
      left: -25,
      right: 25,
      near: 0.2,
      far: 69,
    });
    sun.shadow.normalBias = 0.027;
    sun.shadow.bias = -0.00022;
    addEventListener("resize", () => this.resize());
  }
  async init(q: number) {
    await materials(this.scene);
    this.land = arena(this.scene);
    this.set(q);
  }
  set(q: number) {
    this.quality = q;
    this.renderer.shadowMap.enabled = this.sun.castShadow = q > 0;
    this.sun.shadow.mapSize.setScalar([512, 1024, 2048, 3072, 4096][q]);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.resize();
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5) * [0.56, 0.75, 0.9, 1, 1.2][this.quality],
    );
    this.renderer.setSize(innerWidth, innerHeight, false);
  }
  burst(e: Effect, id: string, blood: boolean) {
    if (e.kind === "hit" && e.target === id) this.shake = 0.083;
    if (!["block", "counter", "hit", "smash"].includes(e.kind)) return;
    for (let n = 0; n < 17; n++) {
      const b = this.bits.find((x) => x.life <= 0);
      if (!b) break;
      b.mesh.position.copy(e);
      b.life = 0.16 + Math.random() * 0.32;
      b.mesh.material.color.setHex(
        blood && e.kind === "hit" ? 0x900609 : 0xffb648,
      );
      b.v.set(Math.random() * 6 - 3, Math.random() * 5, Math.random() * 6 - 3);
    }
  }
  draw(
    state: State | null,
    cam: Actor | undefined,
    profile: Profile,
    yaw: number,
    pitch: number,
    first: boolean,
    fov: number,
    time: number,
    delta: number,
    rain: boolean,
  ) {
    const { camera, scene, actors } = this;
    this.rim.visible = this.key.visible = !state;
    (scene.fog as T.FogExp2).density = state ? 0.038 : 0.065;
    (scene.fog as T.FogExp2).color.setHex(state ? 0x858e91 : 0x434751);
    this.rim.intensity = 6 + Math.sin(time * 5) * 0.51;
    const portrait = fighter("portrait", { ...profile, team: 2 });
    portrait.x = -Math.min(0.63, camera.aspect * 0.31);
    portrait.z = 2.65;
    portrait.yaw = 0.59;
    const list = state
      ? state.players.filter((p) => p.online && p.team)
      : [portrait];
    for (const [id, a] of actors)
      if (!list.some((p) => p.id === id)) {
        scene.remove(a.shadow);
        actors.delete(id);
      }
    if (cam && state) {
      const f = new V(Math.sin(yaw), 0, -Math.cos(yaw)),
        right = new V(Math.cos(yaw), 0, Math.sin(yaw));
      camera.position.copy(cam);
      camera.position.y +=
        1.67 - (cam.crouch ? 0.325 : 0) + Math.sin(cam.walk * 2) * 0.018;
      if (!first || !cam.hp) {
        const target = camera.position
          .clone()
          .addScaledVector(f, -2.61 * Math.cos(pitch))
          .addScaledVector(right, 0.96);
        target.y += 0.89 - 2.61 * Math.sin(pitch);
        const start = camera.position.clone();
        for (let i = 1; i <= 16; i++) {
          const v = start.clone().lerp(target, i / 16);
          if (
            Math.abs(v.x) > 15.52 ||
            Math.abs(v.z) > 19.1 ||
            v.y < floor(v.x, v.z) + 0.23 ||
            pillars.some(
              (p) => Math.hypot(p.x - v.x, p.z - v.z) < p.r + 0.16 && v.y < 2.7,
            )
          )
            break;
          camera.position.copy(v);
        }
        const ratio =
          camera.position.distanceTo(start) / (target.distanceTo(start) || 1);
        yaw -= Math.atan2(
          0.96 * ratio,
          (cam.weapon >= 10 ? 11 : 2.1) + 2.61 * ratio,
        );
        pitch -= (cam.weapon >= 10 ? 0.106 : 0.253) * ratio;
      } else camera.position.addScaledVector(f, 0.095);
      camera.rotation.set(
        pitch + this.shake * Math.sin(time * 109),
        -yaw,
        0,
        "YXZ",
      );
      camera.fov = fov;
    } else {
      camera.position.set(0.085 * Math.sin(time * 0.23), 1.45, 0.68);
      camera.lookAt(0, 1.46, 2.65);
      camera.fov = 38;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.shake *= Math.exp(-delta * 15);
    this.crowd.begin(camera);
    for (const p of list) {
      const key = [p.job, p.team, p.trim, p.crest].join();
      let a = actors.get(p.id);
      if (!a || a.key !== key) {
        if (a) scene.remove(a.shadow);
        const model = new Knight(p);

        const shadow = at(scene, new T.Mesh(this.disc, this.shade));
        shadow.rotation.x = -Math.PI / 2;
        a = { model, key, shadow };
        actors.set(p.id, a);
      }
      a.model.update(p, time, p.id === cam?.id && first && !!p.hp, !state);
      a.shadow.position.set(p.x, floor(p.x, p.z) + 0.044, p.z);
      this.crowd.queue(scene, a.model.root);
    }
    this.crowd.finish();
    for (const b of this.bits) {
      if (b.life > 0) {
        b.life -= delta;
        b.v.y -= 12 * delta;
        b.mesh.position.addScaledVector(b.v, delta);
        b.mesh.lookAt(b.mesh.position.clone().add(b.v));
        const distance = b.mesh.position.distanceTo(camera.position);
        const size = Math.min(1, distance * 0.5, Math.max(0, b.life * 8));
        b.mesh.scale.set(size, size, size * 4);
        b.mesh.visible = distance > 0.4 && b.life > 0;
      } else {
        b.mesh.visible = false;
      }
    }
    this.weather.visible = rain;
    if (rain) {
      for (let j = 0; j < this.rain.count; j += 2) {
        const v = ((j * 0.3121 - time * 1.14) % 1) + 1,
          x = Math.sin(j * 85) * 15 + v,
          z = Math.cos(j * 11) * 19,
          y = (v % 1) * 11;
        this.rain.setXYZ(j, x, y, z);
        this.rain.setXYZ(j + 1, x + 0.027, y + 0.24, z);
      }
      this.rain.needsUpdate = true;
    }
    for (const arrow of this.arrows) arrow.visible = false;
    state?.shots.forEach((s, j) => {
      const o =
        this.arrows[j] ??
        (this.arrows[j] = at(
          scene,
          new T.Mesh(
            new T.CylinderGeometry(0.013, 0.025, 0.75, 6),
            new T.MeshStandardMaterial({ color: 0xc49158, emissive: 0x493723 }),
          ),
        ));
      o.visible = true;
      o.position.copy(s);
      o.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        new V(s.vx, s.vy, s.vz).normalize(),
      );
    });
    this.land(time, state, camera, this.quality);
    this.renderer.render(scene, camera);
  }
}
