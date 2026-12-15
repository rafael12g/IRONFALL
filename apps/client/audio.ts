import type { Effect } from "../../packages/shared/model.ts";
export class Sound {
  ctx?: AudioContext;
  fx?: GainNode;
  music?: GainNode;
  ambient?: GainNode;
  noise?: AudioBuffer;
  next = 0;
  beat = 0;
  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const a = (this.ctx = new AudioContext());
    this.music = a.createGain();
    this.ambient = a.createGain();
    this.fx = a.createGain();
    for (const bus of [this.music, this.ambient, this.fx])
      bus.connect(a.destination);
    this.noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = a.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const filter = a.createBiquadFilter();
    filter.frequency.value = 360;
    wind.connect(filter).connect(this.ambient);
    wind.start();
    this.next = a.currentTime;
  }
  levels(m: number, s: number, a: number) {
    if (this.fx) {
      this.music!.gain.value = m * 0.01;
      this.fx.gain.value = s * 0.01;
      this.ambient!.gain.value = a * 0.005;
    }
  }
  note(
    bus: AudioNode,
    freq: number,
    length: number,
    volume: number,
    type: OscillatorType | "noise",
    start = 0,
  ) {
    const a = this.ctx!,
      t = a.currentTime + start,
      g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(bus);
    if (type === "noise") {
      const src = a.createBufferSource(),
        f = a.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      src.buffer = this.noise!;
      src.connect(f).connect(g);
      src.start(t, Math.random());
      src.stop(t + length);
    } else {
      const osc = a.createOscillator();
      osc.frequency.value = freq;
      osc.type = type;
      osc.connect(g);
      osc.start(t);
      osc.stop(t + length);
    }
  }
  update() {
    if (!this.ctx || this.ctx.currentTime < this.next) return;
    const k = this.beat++,
      base = [73.42, 55, 65.41, 49][Math.floor(k / 8) % 4];
    if (k % 2 === 0)
      this.note(
        this.music!,
        base * 0.8,
        0.43,
        k % 8 === 0 ? 0.34 : 0.17,
        "sine",
      );
    if (k % 8 === 0)
      for (const r of [1, 1.5, 2])
        this.note(this.music!, base * r, 3.8, 0.11, "triangle");
    const f =
      base * [4, 3, 4, 6, 5.333, 4, 3, 2, 4, 6, 8, 6, 5.333, 4, 4, 3][k % 16];
    this.note(this.music!, f, 1.23, 0.093, "triangle");
    this.note(this.music!, f * 2.002, 0.59, 0.029, "sine");
    this.next = this.ctx.currentTime + 0.316;
  }
  step(stone: boolean) {
    if (!this.fx) return;
    this.note(this.fx, stone ? 1150 : 257, 0.14, 0.23, "noise");
    this.note(
      this.fx,
      3500 + Math.random() * 500,
      0.099,
      0.037,
      "noise",
      0.042,
    );
  }
  impact(e: Effect, pan: number, distance: number) {
    if (!this.ctx) return;
    const a = this.ctx,
      p = a.createPanner();
    p.panningModel = "equalpower";
    p.positionX.value = pan * distance;
    p.positionZ.value = -Math.max(1, distance * Math.sqrt(1 - pan * pan));
    p.refDistance = 2;
    p.connect(this.fx!);
    const r = 0.9 + Math.random() * 0.2;
    if (e.kind === "shot") {
      this.note(p, 169 * r, 0.3, 0.28, "triangle");
      this.note(p, 1140 * r, 0.25, 0.27, "noise");
    } else if (e.kind === "swing" || e.kind === "dodge")
      this.note(p, 680 * r, 0.27, 0.39, "noise");
    else if (e.kind === "death" || e.kind === "wave") {
      this.note(p, 83 * r, 0.8, 0.41, "triangle");
      this.note(p, 242, 0.5, 0.5, "noise");
    } else {
      this.note(p, e.kind === "hit" ? 180 : 510, 0.25, 0.5, "noise");
      for (const f of [743, 1152, 1813, 2912])
        this.note(p, f * r, e.kind === "hit" ? 0.24 : 0.74, 0.075, "sine");
    }
    setTimeout(() => p.disconnect(), 1200);
  }
}
