import "./style.css";
import { View } from "./view.ts";
import { Sound } from "./audio.ts";
import { Online } from "./online.ts";
import { Game, ready } from "../../packages/shared/simulation.ts";
import { V } from "./forge.ts";
import {
  angle,
  clamp,
  dist,
  wrap,
  idle,
  clearEdges,
  dt,
  jobs,
  weapons,
  defaultProfile,
  modes,
  pillars,
  type Actor,
  type Config,
  type State,
  type Effect,
  type Profile,
  type Input,
} from "../../packages/shared/model.ts";
const $ = (id: string) => document.getElementById(id)!;
const panel = $("panel"),
  main = document.querySelector("main")!,
  canvas = document.querySelector("canvas")!,
  hud = $("hud");
const read = (key: string, defaults: any) => {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("ironfall." + key) || "{}"),
    };
  } catch {
    return defaults;
  }
};
const save = (key: string, v: any) =>
  localStorage.setItem("ironfall." + key, JSON.stringify(v));
const settings = read("options", {
  en: false,
  quality: 2,
  fov: 66,
  sens: 50,
  fx: 65,
  music: 36,
  ambient: 51,
  blood: true,
  rain: false,
  stats: false,
  first: false,
});
const profile: Profile = read("profile", defaultProfile);
const records = read("records", {
  kills: 0,
  wins: 0,
  rounds: 0,
  wave: 0,
  xp: 0,
});
const keys: Record<string, string> = read("keys", {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  kick: "KeyF",
  feint: "KeyR",
  jump: "Space",
  crouch: "ControlLeft",
  sprint: "ShiftLeft",
  dodge: "AltLeft",
  view: "KeyV",
  pickup: "KeyE",
  chop: "KeyX",
  thrust: "KeyC",
  score: "Tab",
  fullscreen: "KeyM",
});
let mapping = "";
const sound = new Sound();
const view = new View();
let page = "loading",
  previous = "home",
  game: Game | undefined,
  net: Online | undefined,
  state: State | undefined;
let config: Config = { mode: "duel", bots: 1, level: 1, limit: 5 },
  multi = false,
  room = new URLSearchParams(location.search).get("room")?.slice(0, 10) ?? "";
let input = idle(),
  pitch = 0,
  yaw = 0,
  stored = false,
  watch = 0,
  wasDead = false,
  clock = 0,
  acc = 0,
  lastFoot = 0,
  fps = 0,
  lastTime = 0;
let notice = 0,
  message = 0,
  notification = "",
  readyView = false;
const held = new Set<string>();
const tr = (fr: string, en: string) => (settings.en ? en : fr);
const list = (fr: string, en: string) => tr(fr, en).split("|");
const names = () =>
  list(
    "Épée courte|Épée longue|Espadon|Dague|Hache|Hache lourde|Marteau|Masse|Lance|Hallebarde|Arc|Arbalète",
    "Short sword|Longsword|Greatsword|Dagger|Axe|Great axe|Hammer|Mace|Spear|Halberd|Bow|Crossbow",
  );
const classes = () =>
  list(
    "Chevalier|Fantassin|Bretteur|Berserker|Lancier|Archer",
    "Knight|Footman|Duelist|Berserker|Lancer|Archer",
  );
const modesText = () =>
  list(
    "Duel|Bataille en équipe|Survie|Bac à sable",
    "Duel|Team battle|Survival|Sandbox",
  );
const levels = () =>
  list(
    "Recrue|Soldat|Vétéran|Chevalier|Maître d’armes",
    "Recruit|Soldier|Veteran|Knight|Master",
  );
const teamNames = () =>
  list(
    "Spectateur|Ailes d’azur|Couronne rouge",
    "Spectator|Azure Wings|Red Crown",
  );
const esc = (n: string) =>
  n.replace(/[&<>"']/g, (v) => "&#" + v.charCodeAt(0) + ";");
const keyName = (name: string) =>
  keys[name].replace("Key", "").replace("Left", "").replace("Control", "Ctrl");
const button = (id: string, label: string, style = "") =>
  '<button id="' + id + '" class="' + style + '">' + label + "</button>";
const select = (id: string, title: string, options: string[], value: number) =>
  "<label>" +
  title +
  '<select id="' +
  id +
  '">' +
  options
    .map(
      (v, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === value ? "selected" : "") +
        ">" +
        v +
        "</option>",
    )
    .join("") +
  "</select></label>";
const slider = (id: string, title: string, min = 0, max = 100) =>
  "<label>" +
  title +
  '<span><input type="range" min="' +
  min +
  '" max="' +
  max +
  '" id="' +
  id +
  '" value="' +
  settings[id] +
  '"><output>' +
  settings[id] +
  "</output></span></label>";
const textfield = (id: string, title: string, v: string, n = 16) =>
  "<label>" +
  title +
  '<input autocomplete="off" type="text" maxlength="' +
  n +
  '" id="' +
  id +
  '" value="' +
  esc(v) +
  '"></label>';
const back = () => button("back", tr("Retour", "Back"), "back");
const title = (name: string) =>
  "<small>IRONFALL &nbsp; / &nbsp; THE KING’S ARENA</small><h2>" +
  name +
  "</h2>";
const primary = (id: string, label: string) =>
  button(id, "<b>◆</b>" + label, "primary");
const id = () => net?.id || "local";
const me = () => state?.players.find((p) => p.id === id());
const local = () => !net && !!game;
function target() {
  const myself = me();
  if (myself?.team) return myself;
  const others = state?.players.filter((a) => a.online && a.team);
  if (others?.length) return others[watch % others.length];
}
function toast(v: string) {
  $("toast").textContent = v;
  notice = performance.now() + 3400;
}
function reset() {
  held.clear();
  input = idle(yaw);
  input.pitch = pitch;
  acc = 0;
}
function lock() {
  try {
    canvas
      .requestPointerLock()
      ?.catch(() =>
        toast(tr("Cliquez pour reprendre la souris", "Click to capture mouse")),
      );
  } catch {}
}
function volume() {
  sound.levels(settings.music, settings.fx, settings.ambient);
}
function open(next: string) {
  reset();
  mapping = "";
  page = next;
  main.hidden = next === "play";
  hud.hidden = !state || next !== "play";
  $("tags").hidden = hud.hidden;
  if (main.hidden) {
    lock();
    return;
  }
  if (document.pointerLockElement) document.exitPointerLock();
  main.className = next === "home" ? "home" : "sub";
  let html = "";
  const english = settings.en;
  document.documentElement.lang = english ? "en" : "fr";
  const exit = button("quit", tr("Quitter la partie", "Leave match"));
  const choices = list("Désactivé|Activé", "Off|On");
  if (next === "home") {
    html =
      '<div class="brand"><img src="/seal.svg" alt=""><h1>IRONFALL</h1><div>MEDIEVAL WARFARE</div></div><nav>' +
      primary("quick", tr("Jouer", "Play")) +
      button("solo", "Solo") +
      button("multi", tr("Multijoueur", "Multiplayer")) +
      button("armory", tr("Personnalisation", "Customization")) +
      button("settings", tr("Paramètres", "Settings")) +
      button("training", tr("Entraînement", "Training")) +
      button("credits", tr("Crédits", "Credits")) +
      "</nav>" +
      "<aside>" +
      button("lang", english ? "EN  /  FR" : "FR  /  EN") +
      "<span>◆</span>" +
      esc(profile.name) +
      " &nbsp; · &nbsp; " +
      tr("Niv. ", "Lv. ") +
      (1 + Math.floor(records.xp / 300)) +
      "</aside>" +
      "<footer><span>THE KING’S ARENA</span><em>IRONFALL &nbsp; / &nbsp; 0.1</em></footer>";
  } else if (next === "solo" || next === "multi") {
    multi = next === "multi";
    html =
      title(multi ? tr("Salon privé", "Private room") : "Solo") +
      (multi
        ? textfield("name", tr("Pseudo", "Name"), profile.name) +
          textfield("room", tr("Code du salon", "Room code"), room, 10) +
          select("team", tr("Camp", "Team"), teamNames(), profile.team) +
          button("join", tr("Rejoindre par code", "Join by code"), "join")
        : "") +
      select("mode", "Mode", modesText(), modes.indexOf(config.mode)) +
      (config.mode === "duel"
        ? ""
        : select(
            "bots",
            tr("Ennemis IA", "Enemy bots"),
            Array.from({ length: 11 }, (_, i) => String(i)),
            config.bots,
          )) +
      select("level", tr("Difficulté", "Difficulty"), levels(), config.level) +
      (["duel", "battle"].includes(config.mode)
        ? select(
            "limit",
            tr("Score cible", "Score limit"),
            ["1", "3", "5", "10", "20"],
            [1, 3, 5, 10, 20].indexOf(config.limit),
          )
        : "") +
      "<p>" +
      [
        multi
          ? tr(
              "Deux duellistes. Le second rejoint le camp opposé.",
              "Two duelists. The second takes the opposite side.",
            )
          : tr(
              "Un adversaire. Une vie par manche.",
              "One rival. One life per round.",
            ),
        tr(
          "Les renforts rejoignent les deux camps.",
          "Reinforcements join both sides.",
        ),
        tr(
          "Coopération en azur. Un boss toutes les trois vagues.",
          "Co-op in azure. A boss every three waves.",
        ),
        tr(
          "Terrain libre, sans limite de temps.",
          "Free practice without a timer.",
        ),
      ][modes.indexOf(config.mode)] +
      "</p>" +
      primary(
        "start",
        multi ? tr("Créer un salon", "Create room") : tr("Combattre", "Fight"),
      ) +
      back();
  } else if (next === "armory") {
    html =
      title(tr("Armurerie", "Armory")) +
      textfield("name", tr("Pseudo", "Name"), profile.name) +
      select("job", tr("Classe", "Class"), classes(), profile.job) +
      select("weapon", tr("Arme", "Weapon"), names(), profile.weapon) +
      select(
        "trim",
        tr("Finition", "Finish"),
        list("Or ancien|Argent|Cuivre", "Antique gold|Silver|Copper"),
        profile.trim,
      ) +
      select(
        "crest",
        tr("Emblème", "Emblem"),
        list("Ailes|Couronne|Croix", "Wings|Crown|Cross"),
        profile.crest,
      ) +
      "<p>" +
      tr("Victoires", "Wins") +
      " " +
      records.wins +
      "　 /　 " +
      tr("Éliminations", "Kills") +
      " " +
      records.kills +
      "　 /　 " +
      tr("Vague", "Wave") +
      " " +
      records.wave +
      "　 /　 " +
      records.xp +
      " XP</p>" +
      back();
  } else if (next === "settings") {
    html =
      title(tr("Paramètres", "Settings")) +
      select(
        "quality",
        tr("Qualité", "Quality"),
        ["Low", "Medium", "High", "Ultra", "Cinematic"],
        settings.quality,
      ) +
      slider("fov", tr("Champ de vision", "Field of view"), 50, 95) +
      slider("sens", tr("Sensibilité", "Sensitivity"), 5) +
      slider("music", tr("Musique", "Music")) +
      slider("fx", tr("Effets", "Effects")) +
      slider("ambient", tr("Ambiance", "Ambience")) +
      select("blood", tr("Sang", "Blood"), choices, +settings.blood) +
      select("rain", tr("Pluie", "Rain"), choices, +settings.rain) +
      select(
        "stats",
        tr("Diagnostic", "Diagnostics"),
        choices,
        +settings.stats,
      ) +
      button("bindings", tr("Commandes", "Controls"), "join") +
      back();
  } else if (next === "bindings") {
    const labels = list(
      "Avancer|Reculer|Gauche|Droite|Coup de pied|Feinte|Saut|Accroupi|Sprint|Esquive|Caméra|Ramasser|Frappe haute|Estoc|Scores|Plein écran",
      "Forward|Backwards|Left|Right|Kick|Feint|Jump|Crouch|Sprint|Dodge|Camera|Pick up|Overhead|Thrust|Scoreboard|Fullscreen",
    );
    html =
      title(tr("Commandes", "Controls")) +
      "<p>" +
      tr(
        "Touches physiques AZERTY et QWERTY. Cliquer pour réassigner.",
        "Physical key positions. Click to rebind.",
      ) +
      '</p><div class="bindings">' +
      Object.keys(keys)
        .map((k, i) =>
          button("key-" + k, labels[i] + " <b>" + keyName(k) + "</b>"),
        )
        .join("") +
      "</div>" +
      back();
  } else if (next === "training") {
    html =
      title(tr("Entraînement", "Training")) +
      "<p>" +
      tr(
        "ZQSD ou WASD pour vous déplacer. Visez avec la souris. Maintenez le clic gauche pour charger, relâchez pour frapper. Clic droit pour parer. Parez juste avant l’impact et attaquez aussitôt pour contrer.",
        "Move with WASD or ZQSD. Aim with the mouse. Hold left click to charge, release to strike. Right click to block. Parry just before impact and strike back to counter.",
      ) +
      "</p><p>" +
      keyName("chop") +
      " · " +
      tr("Frappe haute", "Overhead") +
      "　" +
      keyName("thrust") +
      " · " +
      tr("Estoc", "Thrust") +
      "　" +
      keyName("feint") +
      " · " +
      tr("Feinte", "Feint") +
      "<br>" +
      keyName("kick") +
      " · " +
      tr("Briser la garde", "Break guard") +
      "　" +
      keyName("dodge") +
      " · " +
      tr("Esquive", "Dodge") +
      "<br>" +
      keyName("pickup") +
      " · " +
      tr("Ramasser", "Pick up") +
      "　" +
      keyName("view") +
      " · " +
      tr("Caméra", "View") +
      "<br>" +
      tr("Molette · Changer d’arme", "Wheel · Swap weapon") +
      "</p>" +
      primary("practice", tr("Affronter une recrue", "Spar with a recruit")) +
      back();
  } else if (next === "credits") {
    html =
      title(tr("Crédits", "Credits")) +
      "<p>IRONFALL · Medieval Warfare<br>The King’s Arena</p><p>" +
      tr(
        "Modèles, textures et bande-son originaux.",
        "Original models, textures and score.",
      ) +
      (__HAVEN__ ? " Poly Haven · Rob Tuytel, Greg Zaal, Jarod Guest." : "") +
      '</p><p>Three.js · Rapier · WebSocket<br>Cormorant Garamond · Manrope</p><a href="/NOTICE.txt" target="_blank" rel="noopener">' +
      tr("Licences", "Licenses") +
      "</a>" +
      back();
  } else if (next === "connect")
    html = title(tr("Connexion…", "Connecting…")) + exit;
  else if (next === "pause" || next === "end") {
    const end = next === "end",
      s = state!;
    html =
      title(
        end
          ? s.winner === 3
            ? tr("Égalité", "Draw")
            : s.winner === me()?.team
              ? tr("Victoire", "Victory")
              : tr("Défaite", "Defeat")
          : net
            ? tr("Menu de partie", "Match menu")
            : "Pause",
      ) +
      "<p>" +
      modesText()[modes.indexOf(s.config.mode)] +
      "　 " +
      s.score.join(" — ") +
      (s.config.mode === "survival"
        ? "　 " + tr("Vague", "Wave") + " " + s.wave
        : "") +
      "</p>" +
      (net
        ? "<p>" +
          tr("Salon", "Room") +
          "　 " +
          net.code +
          "</p>" +
          button("copy", tr("Copier l’invitation", "Copy invitation"), "join")
        : "") +
      (end
        ? !net || net.host
          ? primary("again", tr("Rejouer", "Rematch"))
          : "<p>" + tr("En attente de l’hôte", "Waiting for host") + "</p>"
        : primary("resume", tr("Reprendre", "Resume")) +
          button("settings", tr("Paramètres", "Settings"))) +
      exit;
  }
  panel.innerHTML = html;
  panel.scrollTop = 0;
}
function leave() {
  net?.close();
  net = undefined;
  room = "";
  game?.dispose();
  game = undefined;
  state = undefined;
  if (location.search) history.replaceState(null, "", location.pathname);
  open("home");
}
function start(code = "") {
  stored = false;
  watch = 0;
  wasDead = false;
  lastFoot = 0;
  message = 0;
  notification = "";
  game?.dispose();
  game = undefined;
  state = undefined;
  if (multi) {
    net = new Online(config, profile, code);
    open("connect");
  } else {
    game = new Game({
      ...config,
      bots:
        config.mode === "duel"
          ? 1
          : config.mode === "survival"
            ? Math.max(1, config.bots)
            : config.bots,
    });
    state = game.s;
    game.add("local", { ...profile, team: 1 });
    yaw = pitch = 0;
    open("play");
  }
}
panel.addEventListener("click", async (e) => {
  const btn = (e.target as HTMLElement).closest("button");
  if (!btn) return;
  sound.start();
  volume();
  const k = btn.id;
  if (k === "lang") {
    settings.en = !settings.en;
    save("options", settings);
    open("home");
  } else if (k === "quick" || k === "practice") {
    multi = false;
    config = {
      mode: k === "quick" ? "duel" : "sandbox",
      level: k === "quick" ? 1 : 0,
      bots: 1,
      limit: 3,
    };
    start();
  } else if (k === "start" || k === "join") {
    if (k === "join" && !room.trim())
      return toast(tr("Code requis", "Room code required"));
    start(k === "join" ? room : "");
  } else if (k === "again") {
    if (net) net.send({ type: "restart" });
    else start();
  } else if (k === "resume") open("play");
  else if (k === "quit") leave();
  else if (k === "copy") {
    const url = location.origin + location.pathname + "?room=" + net!.code;
    try {
      await navigator.clipboard.writeText(url);
      toast(tr("Invitation copiée", "Invitation copied"));
    } catch {
      toast(url);
    }
  } else if (k === "back")
    open(
      page === "bindings"
        ? "settings"
        : page === "settings"
          ? previous
          : "home",
    );
  else if (k.startsWith("key-")) {
    mapping = k.slice(4);
    btn.textContent = "…";
  } else {
    if (k === "settings") previous = page;
    open(k);
  }
});
panel.addEventListener("input", (e) => {
  const field = e.target as HTMLInputElement,
    k = field.id,
    v = Number(field.value);
  if (k === "room") room = field.value.trim().toUpperCase();
  else if (k === "name") {
    profile.name = field.value.trim() || "Aldric";
    save("profile", profile.name ? profile : { ...profile, name: "Aldric" });
  } else if (k === "mode") {
    config.mode = modes[v];
    open(page);
  } else if (k === "limit") config.limit = [1, 3, 5, 10, 20][v];
  else if (k === "level" || k === "bots") config[k] = v;
  else if (
    k === "job" ||
    k === "weapon" ||
    k === "team" ||
    k === "trim" ||
    k === "crest"
  ) {
    profile[k] = v;
    if (k === "job") {
      profile.weapon = jobs[v].weapon;
      open(page);
    }
    save("profile", profile);
  } else if (k in settings) {
    settings[k] = field.type === "range" || k === "quality" ? v : !!v;
    if (field.type === "range")
      field.nextElementSibling!.textContent = String(v);
    if (k === "quality") view.set(v);
    volume();
    save("options", settings);
  }
});

function key(k: string) {
  return held.has(keys[k]);
}
addEventListener("keydown", (e) => {
  if (mapping) {
    e.preventDefault();
    if (e.code !== "Escape") {
      const other = Object.keys(keys).find((k) => keys[k] === e.code);
      if (other) keys[other] = keys[mapping];
      keys[mapping] = e.code;
      save("keys", keys);
    }
    open("bindings");
    return;
  }
  if (e.code === "Escape") {
    if (page === "play") open("pause");
    else if (page === "pause") open("play");
    else if (
      page === "settings" ||
      page === "bindings" ||
      page === "training" ||
      page === "credits" ||
      page === "solo" ||
      page === "armory" ||
      page === "multi"
    )
      $("back").click();
    return;
  }
  if (page !== "play") return;
  if (e.code === "Enter" && state?.waiting) {
    net?.send({ type: "begin" });
    return;
  }
  if (Object.values(keys).includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  if (key("kick")) input.attack = "kick";
  if (key("chop")) input.attack = "chop";
  if (key("thrust")) input.attack = "thrust";
  for (const k of ["jump", "dodge", "feint"] as const)
    if (e.code === keys[k]) input[k] = true;
  if (e.code === keys.pickup) input.interact = true;
  if (e.code === keys.view) {
    settings.first = !settings.first;
    save("options", settings);
  }
  if (e.code === keys.fullscreen)
    void (
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.body.requestFullscreen()
    ).catch(() => {});
});
addEventListener("keyup", (e) => held.delete(e.code));
addEventListener("blur", () => {
  reset();
  if (page === "play" && !net) open("pause");
});
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement && page === "play") open("pause");
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousedown", (e) => {
  if (page !== "play") return;
  if (!document.pointerLockElement) {
    lock();
    return;
  }
  if (!me()?.team) {
    watch++;
    yaw = target()?.yaw ?? 0;
    return;
  }
  if (e.button === 0) {
    input.attack = "slash";
    input.charge = true;
  }
  if (e.button === 2) input.block = true;
  if (e.button === 1) input.attack = "thrust";
});
addEventListener("mouseup", (e) => {
  if (e.button === 0) input.charge = false;
  if (e.button === 2) input.block = false;
});
canvas.addEventListener("wheel", () => {
  if (page === "play") input.switch = true;
});
addEventListener("mousemove", (e) => {
  if (page === "play" && document.pointerLockElement === canvas) {
    yaw = wrap(yaw + e.movementX * settings.sens * 0.000047);
    pitch = clamp(pitch - e.movementY * settings.sens * 0.000042, -0.88, 0.88);
  }
});
function controls() {
  input.x = +key("right") - +key("left");
  input.z = +key("forward") - +key("back");
  input.crouch = key("crouch");
  input.sprint = key("sprint");
  input.yaw = yaw;
  input.pitch = pitch;
}
function feedback(events: Effect[]) {
  const p = target();
  if (!p) return;
  for (const e of events) {
    view.burst(e, id(), settings.blood);
    sound.impact(e, Math.sin(angle(p, e) - yaw), dist(p, e));
    if (e.source !== id() && e.target !== id()) continue;
    const texts = {
      hit:
        (e.target === id() ? "−" : "") +
        e.value +
        "  " +
        (e.zone === "head" ? tr("Tête", "Head") : tr("Impact", "Hit")),
      counter: tr("Contre", "Counter"),
      block: tr("Parade", "Block"),
      death:
        e.target === id() ? tr("À terre", "Down") : tr("Élimination", "Kill"),
      smash: tr("Choc", "Smash"),
      pickup: tr("Arme récupérée", "Picked up"),
      wave: "",
      swing: "",
      shot: "",
      dodge: "",
      disarm: tr("Désarmement", "Disarmed"),
    };
    if (texts[e.kind]) {
      notification = texts[e.kind];
      message = clock + 0.86;
    }
  }
}
function update(dtFrame: number) {
  clock += dtFrame;
  sound.update();
  if (notice && performance.now() > notice) {
    notice = 0;
    $("toast").textContent = "";
  }
  if (net) {
    if (net.error) {
      const err = net.error;
      leave();
      toast(
        err === "full"
          ? tr("Salon complet", "Room full")
          : err === "offline"
            ? tr("Serveur inaccessible", "Server unavailable")
            : tr("Salon ou session introuvable", "Room or session unavailable"),
      );
      return;
    }
    if (!net.state) return;
    state = net.sample(dtFrame);
    if (page === "connect" || (page === "end" && !state?.winner)) {
      yaw = me()?.yaw ?? 0;
      pitch = 0;
      open("play");
    }

    feedback(net.events.splice(0));
  } else if (game && page === "play") {
    acc += dtFrame;
    controls();
    while (acc >= dt - 1e-8) {
      game.controls.set("local", input);
      game.tick();
      acc -= dt;
    }
    feedback(game.events.splice(0));
  }
  const p = me();
  if (!p || !state) return;
  if (wasDead && p.hp > 0) {
    yaw = p.yaw;
    pitch = 0;
    reset();
  }
  wasDead = p.hp === 0;
  if (p.walk - lastFoot > 4.5) {
    sound.step(p.y > 0.1);
    lastFoot = p.walk;
  }
  if (state.winner && page !== "end") {
    if (local() && !stored && state.config.mode !== "sandbox") {
      stored = true;
      records.kills += p.kills;
      records.rounds++;
      records.wins += Number(state.winner === 1);
      records.xp += p.kills * 35 + (state.winner === 1 ? 80 : 10);
      if (state.config.mode === "survival")
        records.wave = Math.max(records.wave, state.wave);
      save("records", records);
    }
    open("end");
  }
}
const tags = new Map<string, HTMLElement>();
function ui() {
  const s = state!,
    p = target(),
    mine = me()!,
    q = s.config;
  const seconds = Math.ceil(s.remaining);
  $("scores").innerHTML =
    "<b>" +
    s.score[0] +
    "</b>　" +
    (q.mode === "survival"
      ? tr("Vague ", "Wave ") + s.wave
      : q.mode === "sandbox"
        ? "∞"
        : Math.floor(seconds / 60) +
          ":" +
          String(seconds % 60).padStart(2, "0")) +
    "　<strong>" +
    s.score[1] +
    "</strong>";
  $("objective").textContent =
    q.mode === "survival"
      ? tr("Survivez", "Survive")
      : q.mode === "sandbox"
        ? tr("Terrain libre", "Free practice")
        : tr("Premier à ", "First to ") + q.limit;
  $("network").textContent = net
    ? net.connected
      ? "● " +
        net.code +
        "　 " +
        s.players.filter((v) => !v.bot && v.online).length +
        " " +
        tr("joueur(s)", "player(s)") +
        " · " +
        net.ping +
        " ms"
      : tr("Reconnexion…", "Reconnecting…")
    : "";
  $("cross").hidden = !mine.team || !mine.hp;
  $("feedback").textContent = clock < message ? notification : "";
  $("announcement").textContent = s.waiting
    ? net?.host
      ? tr("Entrée · Lancer les vagues", "Enter · Start waves")
      : tr("En attente de l’hôte", "Waiting for host")
    : !mine.team
      ? tr("Spectateur · Clic pour changer", "Spectator · Click to switch")
      : !mine.hp
        ? q.mode === "survival"
          ? tr("À terre", "Down")
          : tr("Retour dans ", "Respawn in ") +
            Math.max(1, Math.ceil(3 - mine.t))
        : s.breakTime
          ? tr("Prochaine vague · ", "Next wave · ") + Math.ceil(s.breakTime)
          : net &&
              q.mode === "duel" &&
              s.players.filter((v) => v.online && v.team).length < 2
            ? tr("En attente d’un adversaire", "Waiting for an opponent")
            : "";
  $("status").hidden = !p;
  if (p) {
    $("life").style.width = (p.hp / p.max) * 100 + "%";
    $("energy").style.width = p.energy + "%";
    $("loadout").textContent =
      names()[p.weapon] + "　 ·　 " + p.hp + " " + tr("PV", "HP");
    $("hints").textContent =
      (s.drops.some((d) => dist(p, d) < 1.9)
        ? keyName("pickup") + " " + tr("Ramasser", "Pick up") + "　"
        : "") +
      keyName("view") +
      " " +
      tr("Caméra", "View") +
      "　 " +
      keyName("score") +
      " Scores　 Esc Menu";
  }
  const board = $("board");
  board.hidden = !key("score");
  if (!board.hidden)
    board.innerHTML =
      "<small>" +
      tr(
        "Joueur　 /　 K　 /　 M　 /　 Dégâts",
        "Player　 /　 K　 /　 D　 /　 Damage",
      ) +
      "</small>" +
      s.players
        .slice()
        .sort((a, b) => b.kills - a.kills)
        .map(
          (a) =>
            '<p class="team' +
            a.team +
            '">' +
            (a.bot ? "[BOT] " : "") +
            esc(a.name) +
            "　" +
            a.kills +
            "　 /　" +
            a.deaths +
            "　 /　" +
            a.damage +
            "</p>",
        )
        .join("");
  for (const [id, o] of tags)
    if (!s.players.some((v) => v.id === id)) {
      o.remove();
      tags.delete(id);
    }
  const positions: { x: number; y: number; width: number }[] = [];
  const sorted = p
    ? s.players.slice().sort((a, b) => dist(p, a) - dist(p, b))
    : s.players;
  for (const a of sorted) {
    let tag = tags.get(a.id);
    if (!tag) {
      tag = document.createElement("div");
      $("tags").append(tag);
      tags.set(a.id, tag);
    }
    const v = new V(a.x, a.y + 2.21 - (a.crouch ? 0.325 : 0), a.z).project(
      view.camera,
    );
    tag.hidden =
      !a.online ||
      !a.hp ||
      !a.team ||
      a.id === p?.id ||
      Math.abs(v.z) > 1 ||
      Math.abs(v.x) > 0.99 ||
      Math.abs(v.y) > 0.99;
    if (!tag.hidden) {
      tag.className = "team" + a.team;
      const width = (a.name.length + (a.bot ? 7 : 1)) * 8 + 8;
      const x = clamp(
        innerWidth * (0.5 + 0.5 * v.x),
        width / 2,
        innerWidth - width / 2,
      );
      let y = innerHeight * (0.5 - 0.5 * v.y);
      for (
        let j = 0;
        j < 4 &&
        positions.some(
          (o) =>
            Math.abs(o.x - x) < (o.width + width) / 2 && Math.abs(o.y - y) < 23,
        );
        j++
      )
        y -= 24;
      if (y < 24) {
        tag.hidden = true;
        continue;
      }
      positions.push({ x, y, width });
      tag.style.left = x + "px";
      tag.style.top = y + "px";
      const label =
        (a.boss ? "♛ " : "") +
        (a.bot ? "[BOT] " : "") +
        esc(a.name) +
        '<i style="width:' +
        (100 * a.hp) / a.max +
        '%"></i>';
      if (tag.dataset.value !== label) {
        tag.innerHTML = label;
        tag.dataset.value = label;
      }
    }
  }
}
function draw(delta: number) {
  const p = target();
  view.draw(
    state ?? null,
    p,
    profile,
    yaw,
    pitch,
    settings.first,
    settings.fov,
    clock,
    delta,
    settings.rain,
  );
  if (page === "play" && state) ui();
  $("stats").hidden = !settings.stats;
  if (settings.stats) {
    const info = view.renderer.info.render;
    $("stats").textContent =
      "WebGL 2  " +
      fps.toFixed(1) +
      " FPS   " +
      (1000 / Math.max(fps, 1)).toFixed(1) +
      " ms\n" +
      info.calls +
      " calls   " +
      info.triangles +
      " triangles\n" +
      (state?.players.length ?? 1) +
      " entities   " +
      (net ? net.ping + " ms" : "local") +
      "   " +
      view.renderer.domElement.width +
      "×" +
      view.renderer.domElement.height;
  }
}
let lastSent = performance.now();
setInterval(() => {
  const now = performance.now();
  if (net?.connected && state) {
    controls();
    net.submit(input, (now - lastSent) / 1000);
    clearEdges(input);
  }
  lastSent = now;
}, 25);
function frame(t: number) {
  const delta = Math.max(0.001, (t - lastTime) / 1000);
  lastTime = t;
  fps = fps * 0.89 + 0.11 / delta;
  update(Math.min(0.2, delta));
  draw(Math.min(0.2, delta));
  requestAnimationFrame(frame);
}
Object.assign(window, {
  render_game_to_text: () =>
    JSON.stringify({
      page,
      ready: readyView,
      axes: "m, centre (0,0), y up, -z north, +x east",
      id: id(),
      yaw,
      pitch,
      first: settings.first,
      quality: settings.quality,
      locked: document.pointerLockElement === canvas,
      code: net?.code,
      connected: net?.connected,
      ping: net?.ping,
      pillars,
      state,
      info: view.renderer.info.render,
    }),
  advanceTime: (ms: number) => {
    if (!readyView || net) return;
    for (let i = 0; i < Math.round((ms * 60) / 1000); i++) update(dt);
    draw(dt);
  },
});
try {
  await Promise.all([ready, view.init(settings.quality)]);
  open(room ? "multi" : "home");
  readyView = true;
  requestAnimationFrame(frame);
} catch (e) {
  console.error(e);
  panel.textContent = tr(
    "Erreur de chargement des ressources.",
    "Failed to load resources.",
  );
}
