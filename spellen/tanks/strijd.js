// De strijd: wie er meedoet, wat een schot doet, en wanneer er gewonnen is.
import * as T from "three";
import {
  G,
  pl,
  input,
  ground,
  rayWalls,
  CLS,
  clamp,
  nearest,
  navigate,
  startWeg,
  CARS,
  eigenVoertuig,
  legeStad,
  puff,
  sparks,
  ontplof,
  hoor,
  slotOpen,
  speel,
  tekst,
  toonUitslag,
} from "openworld";
import {
  stapKogel,
  spreid,
  richtBoog,
  doorslagOp,
} from "../../bron/ballistiek.js";
import { inslag, kans, worp, plofStraal } from "../../bron/pantser.js";
import { terugslag, duw } from "../../bron/rijden.js";
import { SOORTEN, PLOEG, NIVEAU, NAMEN } from "./soorten.js";
import { nieuweTank, zetTank, stapTank, raakTank, wijs } from "./tank.js";
import { nieuwBot, stapBot, nieuweBeurt } from "./bot.js";
import * as M from "./model.js";

export const S = {
  aan: false,
  vorm: "ploegen",
  niveau: "gewoon",
  soort: "das",
  fase: "",
  t: 0,
  tanks: [],
  kogels: [],
  stand: [0, 0],
  doel: 0,
  golf: 0,
  levens: 0,
  plein: null,
  basis: [],
  ik: null,
  richt: { kans: "", punt: new T.Vector3(), ver: 0, schuin: 0 },
  bericht: [],
  raak: null,
  zoom: 0,
  cijfers: null,
};
G.tankstrijd = S; // voor wie wil meekijken of testen
let wagen = null,
  vuurLos = true,
  kwijt = 0;
const V = () => new T.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  n = V(),
  OP = new T.Vector3(0, 1, 0);

// ---- plekken
const rijdend = () => S.tanks.filter((t) => !t.uit);
/** een plek op de weg bij (x, z), niet boven op een ander en niet pal voor de tegenstander */
function plekBij(q, ploeg) {
  let best = null,
    bw = -1e9;
  for (let i = 0; i < 14; i++) {
    const h = Math.random() * 6.28,
      r = 6 + Math.random() * 38,
      p = nearest(q.x + Math.cos(h) * r, q.z + Math.sin(h) * r, CARS, 45);
    if (!p) continue;
    const g = ground(p.x, p.z, 3);
    if (g.c === CLS.water && !g.deck) continue;
    let w = Math.random() * 4;
    for (const t of S.tanks) {
      if (t.uit) continue;
      const D = Math.hypot(t.x - p.x, t.z - p.z);
      if (D < 11) w -= 200;
      else if (t.ploeg !== ploeg && D < 70) w -= 70 - D;
    }
    if (w > bw) {
      bw = w;
      best = p;
    }
  }
  best ||= nearest(q.x, q.z, CARS, 200) || q;
  const ander = S.basis[1 - ploeg] || q,
    h = best.h ?? 0,
    goed =
      Math.cos(h) * (ander.x - best.x) - Math.sin(h) * (ander.z - best.z) >= 0;
  return { x: best.x, z: best.z, h: goed ? h : h + Math.PI };
}
/** waar de anderen beginnen: over de weg ongeveer 190 meter verderop */
function zoekBasis(p) {
  let best = null,
    bw = 1e9;
  for (let i = 0; i < 16; i++) {
    const h = (i / 16) * 6.28,
      q = nearest(p.x + Math.cos(h) * 150, p.z + Math.sin(h) * 150, CARS, 60);
    if (!q) continue;
    const R = navigate(p.x, p.z, q.x, q.z, CARS);
    if (!R) continue;
    let L = 0;
    for (let k = 1; k < R.length; k++)
      L += Math.hypot(R[k][0] - R[k - 1][0], R[k][1] - R[k - 1][1]);
    const w = Math.abs(L - 190) + Math.random() * 25;
    if (w < bw) {
      bw = w;
      best = { x: q.x, z: q.z, midden: R[(R.length / 2) | 0] };
    }
  }
  return best || { x: p.x + 60, z: p.z, midden: [p.x, p.z] };
}

// ---- wat je hoort
const zacht = (d) => 1 / (1 + (d / 38) ** 1.3);
const klank = (soort, t, hard) => {
  const h = t.mens ? { pan: 0, dl: 0 } : hoor(t.x, t.z),
    v = hard * (t.mens ? 1 : zacht(h.d));
  if (v < 0.03) return;
  const o = { pan: h.pan, dl: h.dl };
  if (soort === "muur") speel("klap", v * 0.7, { p: 0.6, ...o });
  if (soort === "auto") speel("blik", v * 0.7, { p: 0.75, ...o });
  if (soort === "ram") speel("botshard", v * 0.6, { p: 0.7, ...o });
};
const geluid = (naam, x, z, v, p) => {
  const h = hoor(x, z),
    w = v * zacht(h.d);
  if (w > 0.02) speel(naam, w, { p, pan: h.pan, dl: h.dl });
};
export function meld(t, kl = "") {
  S.bericht.unshift({ t, kl, tijd: 4.5 });
  S.bericht.length = Math.min(S.bericht.length, 4);
}

// ---- beginnen en stoppen
export const laad = M.laad;
export const bouw = M.bouw;
function erbij(soort, ploeg, naam, mens = false) {
  const t = nieuweTank(soort, ploeg, naam, mens);
  S.tanks.push(t);
  zetTank(t, plekBij(S.basis[ploeg], ploeg));
  if (!mens) nieuwBot(t, S.tanks.length);
  return t;
}
const KEUS = ["vos", "das", "das", "beer", "vos"];
export async function begin(w = {}) {
  stop();
  const mij = (S.beurt = (S.beurt || 0) + 1);
  await M.laad();
  if (mij !== S.beurt) return;
  Object.assign(S, {
    aan: true,
    vorm: w.vorm || "ploegen",
    niveau: w.niveau || "gewoon",
    soort: w.tank || "das",
    fase: "aftel",
    t: 3.4,
    stand: [0, 0],
    golf: 0,
    levens: 3,
    plein: null,
    zoom: 0,
  });
  S.cijfers = { raak: 0, schot: 0, uit: 0, schade: 0, kwijt: 0 };
  S.bericht.length = 0;
  legeStad();
  const p = startWeg(),
    o = zoekBasis(p);
  S.basis = [{ x: p.x, z: p.z }, o];
  const namen = [...NAMEN].sort(() => Math.random() - 0.5);
  S.namen = namen;
  S.ik = erbij(S.soort, 0, tekst("jij"), true);
  zetTank(S.ik, { x: p.x, z: p.z, h: plekRichting(p, o) });
  const maten = S.vorm === "golven" ? 2 : 3;
  for (let i = 0; i < maten; i++) erbij(KEUS[(i + 1) % 5], 0, namen.pop());
  if (S.vorm === "golven") golf();
  else for (let i = 0; i < maten + 1; i++) erbij(KEUS[i], 1, namen.pop());
  S.doel = S.vorm === "plein" ? 100 : S.vorm === "golven" ? 0 : 15;
  if (S.vorm === "plein") {
    const q = nearest(o.midden[0], o.midden[1], CARS, 60) || {
      x: o.midden[0],
      z: o.midden[1],
    };
    S.plein = {
      x: q.x,
      z: q.z,
      y: ground(q.x, q.z, 3).h,
      r: 17,
      vol: 0,
      van: -1,
      kleur: [0.75, 0.75, 0.72],
    };
    M.zetPlein(S.plein);
  }
  wagen = eigenVoertuig({
    x: S.ik.x,
    z: S.ik.z,
    h: S.ik.h,
    motor: "zwaar",
    stap,
    camera,
    dicht: new Set(["KeyC", "KeyV", "KeyN", "KeyH"]),
    aanraak: {
      vuur: tekst("hulp.schieten"),
      richt: tekst("hulp.zoom"),
      extra: tekst("hulp.kogel.kort"),
    },
  });
  for (const t of S.tanks) t.rust = 7;
  pl.pitch = -0.12;
  cam0 = null;
}
const plekRichting = (p, o) => {
  const h = p.h ?? 0;
  return Math.cos(h) * (o.x - p.x) - Math.sin(h) * (o.z - p.z) >= 0
    ? h
    : h + Math.PI;
};
export function stop() {
  S.beurt = (S.beurt || 0) + 1;
  S.aan = false;
  S.fase = "";
  wagen?.weg();
  wagen = null;
  for (const t of S.tanks) M.weg(t.m);
  S.tanks.length = S.kogels.length = 0;
  S.ik = null;
  M.wis();
}
function golf() {
  S.golf++;
  S.pauze = 0;
  for (let i = S.tanks.length - 1; i >= 0; i--)
    if (S.tanks[i].ploeg) {
      M.wasTank(S.tanks[i].m);
      M.weg(S.tanks[i].m);
      S.tanks.splice(i, 1);
    }
  const aantal = Math.min(8, 1 + S.golf);
  for (let i = 0; i < aantal; i++)
    erbij(
      S.golf < 2 ? "vos" : ["vos", "das", S.golf > 3 ? "beer" : "das"][i % 3],
      1,
      S.namen[i % S.namen.length] || "Kas",
    );
  if (S.golf > 1)
    for (const t of S.tanks)
      if (!t.ploeg) t.hp = Math.min(t.s.hp, t.hp + t.s.hp * 0.35);
  meld(tekst("golf.komt", { n: S.golf }), "groot");
  speel("start", 0.6);
}

// ---- schieten
export function wissel() {
  if (!S.ik || S.fase === "uit") return false;
  S.ik.kogel = S.ik.kogel === "bal" ? "bom" : "bal";
  S.ik.laad = Math.max(S.ik.laad, S.ik.s.laad * 0.6);
  speel("tel", 0.5);
  return true;
}
const sigma = (t) => ((t.s.spreiding / 100) * t.wijd) / 2;
function schiet(t) {
  if (t.laad > 0 || t.uit) return;
  const s = t.s[t.kogel],
    k = {
      pos: t.mond.clone(),
      vorige: V(),
      v: t.richting.clone(),
      afstand: 0,
      tijd: 0,
      kogel: s,
      van: t,
      kleur: PLOEG[t.ploeg].verf,
    };
  spreid(k.v, sigma(t));
  k.v.multiplyScalar(s.snelheid);
  // de loop steekt door een muur: dan raakt hij die muur
  a.set(t.x, t.mond.y, t.z);
  if (rayWalls(a.x, a.y, a.z, t.mond.x, t.mond.y, t.mond.z) < 1) k.pos.copy(a);
  k.vorige.copy(k.pos);
  S.kogels.push(k);
  t.laad =
    t.s.laad * (t.mens ? 1 : NIVEAU[S.niveau].laad * (t.ploeg ? 1 : 1.1));
  t.rust = 0;
  terugslag(t);
  if (t.mens) {
    S.cijfers.schot++;
    G.rumble?.(0.8, 0.5, 160);
    kwijt = 0.22;
  }
  const { x, y, z } = t.mond,
    d = t.richting;
  for (let i = 0; i < 7; i++)
    puff(
      0,
      x,
      y,
      z,
      d.x * (3 + i * 1.6),
      d.y * 4 + 0.5,
      d.z * (3 + i * 1.6),
      0.35 + i * 0.07,
      0.9 + i * 0.1,
      [0.78, 0.78, 0.76],
      0.5,
      0,
      2.4,
    );
  for (let i = 0; i < 6; i++)
    puff(
      1,
      t.x + (Math.random() - 0.5) * 5,
      t.y + 0.2,
      t.z + (Math.random() - 0.5) * 5,
      (Math.random() - 0.5) * 3,
      0.6,
      (Math.random() - 0.5) * 3,
      0.5,
      1.1,
      [0.5, 0.47, 0.42],
      0.22,
    );
  geluid(
    "knal",
    x,
    z,
    t.mens ? 0.85 : 0.75,
    t.s.id === "beer" ? 0.72 : t.s.id === "das" ? 0.9 : 1.12,
  );
}
/** een treffer: verf eromheen, en met het kinderslot open ook vuur */
function plof(p, r, kleur, hard) {
  if (slotOpen() && r > 1.5) ontplof(p.x, p.y, p.z, r, hard * 0.6);
  const k = Math.min(26, 8 + r * 5);
  for (let i = 0; i < k; i++) {
    const h = Math.random() * 6.28,
      v = (1.5 + Math.random() * 3.5) * Math.min(2, 0.7 + r * 0.3);
    puff(
      3,
      p.x,
      p.y + 0.15,
      p.z,
      Math.cos(h) * v,
      1.5 + Math.random() * 4,
      Math.sin(h) * v,
      0.16 + Math.random() * 0.22,
      0.7 + Math.random() * 0.5,
      kleur,
      0.95,
    );
  }
  for (let i = 0; i < 4; i++)
    puff(
      0,
      p.x,
      p.y + 0.3,
      p.z,
      (Math.random() - 0.5) * 2,
      0.8,
      (Math.random() - 0.5) * 2,
      0.5 + r * 0.2,
      1,
      kleur.map((v) => v * 0.6 + 0.3),
      0.4,
    );
}
/** hoe staat de muur waar deze kogel tegenaan kwam? Twee stralen naast elkaar geven de richting */
function muurNormaal(k, p) {
  const l = Math.hypot(k.v.x, k.v.z) || 1,
    dx = k.v.x / l,
    dz = k.v.z / l,
    punt = (o) => {
      const x = p.x - dz * o - dx * 1.5,
        z = p.z + dx * o - dz * 1.5,
        f = rayWalls(x, p.y, z, x + dx * 4, p.y, z + dz * 4);
      return f < 1 ? [x + dx * 4 * f, z + dz * 4 * f] : null;
    },
    A = punt(-0.25),
    B = punt(0.25);
  n.set(-dx, 0, -dz);
  if (A && B) {
    const tx = B[0] - A[0],
      tz = B[1] - A[1];
    if (Math.hypot(tx, tz) < 2) {
      n.set(-tz, 0, tx).normalize();
      if (n.x * dx + n.z * dz > 0) n.negate();
    }
  }
  return n;
}
function schade(t, hoeveel, van, r) {
  if (t.uit || t.rust > 0 || S.fase === "uit") return;
  if (!van.mens) hoeveel *= van.ploeg ? NIVEAU[S.niveau].schade : 0.8;
  hoeveel = Math.round(Math.min(hoeveel, t.hp));
  t.hp -= hoeveel;
  if (van.mens && van !== t) S.cijfers.schade += hoeveel;
  if (r && t.hp > 0) {
    if (r.laag && r.waar === "zij" && Math.random() < 0.4)
      stuk(t, "rupsStuk", 5);
    else if (!r.kop && r.waar === "achter" && Math.random() < 0.5)
      stuk(t, "motorStuk", 8);
    else if (r.kop && r.waar === "voor" && Math.random() < 0.2)
      stuk(t, "loopStuk", 6);
  }
  if (t.hp > 0) return hoeveel;
  // uit: de witte vlag omhoog
  t.uit = 5;
  t.m.vlag.visible = true;
  t.hp = 0;
  if (van.ploeg !== t.ploeg) {
    van.punten++;
    if (S.vorm !== "plein") S.stand[van.ploeg]++;
  }
  if (van.mens && van !== t) {
    S.cijfers.uit++;
    speel("goed", 0.7);
  }
  if (t.mens) {
    S.cijfers.kwijt++;
    speel("verloren", 0.45);
    if (S.vorm === "golven") S.levens--;
  }
  S.bericht.unshift({
    van: van.naam,
    vk: PLOEG[van.ploeg].css,
    wie: t.naam,
    wk: PLOEG[t.ploeg].css,
    tijd: 5,
  });
  S.bericht.length = Math.min(S.bericht.length, 4);
  plof(a.set(t.x, t.y + 2, t.z), 3, PLOEG[van.ploeg].verf, 1);
  return hoeveel;
}
function stuk(t, wat, tijd) {
  t[wat] = tijd;
  if (t.mens) meld(tekst("stuk." + wat), "let");
}
function knal(k, p, r, muur) {
  const s = k.kogel,
    van = k.van,
    R = s.soort === "bom" ? plofStraal(s.kaliber) : 0.8;
  plof(p, R, k.kleur, s.kaliber / 120);
  geluid(
    s.soort === "bom" && slotOpen() ? "knal" : "plons",
    p.x,
    p.z,
    0.8,
    s.soort === "bom" ? 0.8 : 1.3,
  );
  if (r) {
    const t = r.t,
      door = worp(doorslagOp(s, k.afstand)),
      wat = inslag(s, door, r.mm, r.hoek);
    let kwijt2 = 0;
    if (wat === "door") kwijt2 = schade(t, worp(s.schade), van, r) || 0;
    else if (s.soort === "bom")
      kwijt2 =
        schade(
          t,
          worp(s.schade) * clamp(0.62 - r.mm / 260, 0.12, 0.6),
          van,
          r,
        ) || 0;
    M.klad(r.lokaal, r.ln, 0.55 + s.kaliber / 260, k.kleur, r.aan);
    geluid(
      wat === "kets" ? "blik" : "botshard",
      p.x,
      p.z,
      0.7,
      wat === "door" ? 0.8 : 1.4,
    );
    if (wat !== "door") sparks(p.x, p.y, p.z, 8);
    const f = duw(s.kaliber, s.snelheid * 4, t.s.ton);
    t.dx += (k.v.x / s.snelheid) * f * 0.5;
    t.dz += (k.v.z / s.snelheid) * f * 0.5;
    if (van.mens) {
      S.cijfers.raak++;
      S.raak = {
        t: kwijt2
          ? tekst("raak.schade", { n: kwijt2 })
          : tekst(t.rust > 0 ? "raak.rust" : "raak." + wat),
        goed: kwijt2 > 0,
        tijd: 1.6,
      };
    }
    if (t.mens) {
      const h = Math.atan2(-(van.z - t.z), van.x - t.x);
      S.vanaf = { h, tijd: 2.2 };
      G.rumble?.(1, 1, 260);
      kwijt = 0.35;
    }
  } else if (muur) M.klad(p, muurNormaal(k, p), 1 + R * 0.25, k.kleur);
  else M.klad(p, OP, 1.1 + R * 0.35, k.kleur);
  if (s.soort !== "bom") return;
  for (const t of S.tanks) {
    if (t === r?.t || t.uit) continue;
    if (t.ploeg === van.ploeg && t !== van) continue;
    const D = Math.hypot(t.x - p.x, t.z - p.z) - 2.2 * t.s.maat;
    if (D < R) schade(t, s.schade * 0.4 * (1 - Math.max(0, D) / R), van, null);
  }
}
function stapKogels(dt) {
  for (let i = S.kogels.length - 1; i >= 0; i--) {
    const k = S.kogels[i];
    let weg = false;
    for (let j = 0; j < 2 && !weg; j++) {
      stapKogel(k, dt / 2);
      let f = rayWalls(
          k.vorige.x,
          k.vorige.y,
          k.vorige.z,
          k.pos.x,
          k.pos.y,
          k.pos.z,
        ),
        muur = f < 1,
        r = null;
      for (const t of S.tanks) {
        if (t === k.van && k.afstand < 12) continue;
        const q = raakTank(t, k.vorige, k.pos);
        if (q && q.f < f) {
          f = q.f;
          r = q;
          r.t = t;
          muur = false;
        }
      }
      const g = ground(k.pos.x, k.pos.z, k.vorige.y + 0.3).h;
      if (f >= 1 && k.pos.y < g) {
        const o = k.vorige.y - k.pos.y || 1;
        f = clamp((k.vorige.y - g) / o, 0, 1);
      } else if (f >= 1) continue;
      c.lerpVectors(k.vorige, k.pos, f);
      if (!r && !muur) c.y = g;
      knal(k, r ? r.punt : c, r, muur);
      weg = true;
    }
    if (weg || k.tijd > 5) S.kogels.splice(i, 1);
  }
}

// ---- elk beeld
export function stap(dt) {
  if (!S.aan || !S.ik) return;
  dt = Math.min(dt, 0.05);
  const ik = S.ik;
  if (S.fase === "aftel") {
    const was = Math.ceil(S.t);
    S.t -= dt;
    if (Math.ceil(S.t) < was && S.t > 0) speel("tel", 0.6);
    if (S.t <= 0) {
      S.fase = "spel";
      S.t = 0;
      speel("start", 0.7);
    }
  } else S.t += dt;
  const speelt = S.fase === "spel";
  nieuweBeurt();
  Object.assign(ik.inp, {
    gas: speelt ? clamp(input.y, -1, 1) : 0,
    stuur: speelt ? clamp(input.x, -1, 1) : 0,
    rem: !!input.hb || !speelt,
  });
  mik(ik);
  if (speelt && input.fire && (vuurLos || ik.laad <= 0)) schiet(ik);
  vuurLos = !input.fire;
  const N = NIVEAU[S.niveau];
  for (const t of S.tanks) {
    if (t.gezien > 0) t.gezien -= dt;
    if (t.uit > 0 && speelt) {
      t.uit = Math.max(0.001, t.uit - dt);
      const terug =
        S.vorm !== "golven" || (!t.ploeg && (!t.mens || S.levens > 0));
      if (t.uit <= 0.001 && terug) {
        M.wasTank(t.m);
        zetTank(t, plekBij(S.basis[t.ploeg], t.ploeg));
        if (t.bot) nieuwBot(t, t.bot.i);
        else pl.yaw = t.h - Math.PI / 2;
      }
    }
    if (t.bot && !t.uit) {
      if (speelt) stapBot(t, dt, S.tanks, waarheen(t), N, schiet);
      else Object.assign(t.inp, { gas: 0, stuur: 0, rem: true });
    }
    stapTank(t, dt, S.tanks, klank);
  }
  stapKogels(dt);
  if (speelt) regels(dt);
  M.begin();
  for (const t of S.tanks) M.rupsen(t, Math.hypot(t.x - ik.x, t.z - ik.z));
  M.eind(S.kogels);
  for (const q of S.bericht) q.tijd -= dt;
  while (S.bericht.length && S.bericht.at(-1).tijd < 0) S.bericht.pop();
  if (S.raak && (S.raak.tijd -= dt) < 0) S.raak = null;
  if (S.vanaf && (S.vanaf.tijd -= dt) < 0) S.vanaf = null;
  kwijt = Math.max(0, kwijt - dt);
  wagen?.zet({
    x: ik.x,
    y: ik.y,
    z: ik.z,
    h: ik.h,
    v: ik.v,
    gas: Math.max(Math.abs(ik.inp.gas), Math.abs(ik.inp.stuur) * 0.6),
  });
}
function waarheen(t) {
  if (S.vorm === "plein") return S.plein;
  if (S.vorm === "golven" && t.ploeg) return { x: S.ik.x, z: S.ik.z, r: 30 };
  const q = S.basis[1 - t.ploeg];
  // de maten blijven een beetje bij de speler, de rest zoekt de overkant op
  if (!t.ploeg && (t.bot.i % 2 || S.vorm === "golven"))
    return { x: S.ik.x, z: S.ik.z, r: 35 };
  return { x: q.x, z: q.z, r: 45 };
}
function regels(dt) {
  if (S.vorm === "plein") {
    const q = S.plein,
      in_ = [0, 0];
    for (const t of rijdend())
      if (Math.hypot(t.x - q.x, t.z - q.z) < q.r) in_[t.ploeg]++;
    const wie = in_[0] > in_[1] ? 0 : in_[1] > in_[0] ? 1 : -1;
    if (wie >= 0) {
      const v = dt * 0.16 * Math.min(3, Math.abs(in_[0] - in_[1]));
      if (q.van !== wie) {
        q.vol -= v * 1.6;
        if (q.vol <= 0) {
          q.van = wie;
          q.vol = 0;
          q.kleur = PLOEG[wie].verf;
        }
      } else if (q.vol < 1 && (q.vol = Math.min(1, q.vol + v)) === 1) {
        meld(tekst(wie ? "plein.zij" : "plein.wij"), wie ? "let" : "groot");
        speel(wie ? "fout" : "goed", 0.6);
      }
      M.zetPlein(q);
    }
    if (q.van >= 0 && q.vol >= 1)
      S.stand[q.van] = Math.min(S.doel, S.stand[q.van] + dt * 1.1);
  }
  if (S.vorm === "golven") {
    if (S.levens <= 0 && S.ik.uit && S.ik.uit < 3) return einde(false);
    if (!S.tanks.some((t) => t.ploeg && !t.uit)) {
      if ((S.pauze += dt) > 5) golf();
    }
    return;
  }
  for (const p of [0, 1]) if (S.stand[p] >= S.doel) return einde(p === 0);
}
function einde(gewonnen) {
  S.fase = "uit";
  S.t = 0;
  const C = S.cijfers;
  speel(gewonnen ? "gewonnen" : "verloren", 0.8);
  const golven = S.vorm === "golven";
  setTimeout(() => {
    if (S.fase !== "uit") return;
    toonUitslag({
      kop: golven
        ? tekst("uit.golf", { n: S.golf })
        : tekst(gewonnen ? "uit.gewonnen" : "uit.verloren"),
      baan: tekst("vorm." + S.vorm),
      rijen: [
        { naam: tekst("uit.uitgeschakeld"), tijd: String(C.uit), ik: true },
        { naam: tekst("uit.schade"), tijd: String(C.schade) },
        {
          naam: tekst("uit.raak"),
          tijd: `${C.schot ? Math.round((C.raak / C.schot) * 100) : 0}%`,
        },
        { naam: tekst("uit.kwijt"), tijd: String(C.kwijt) },
      ],
      tekst: golven
        ? ""
        : tekst("uit.stand", {
            a: Math.floor(S.stand[0]),
            b: Math.floor(S.stand[1]),
          }),
      knoppen: [
        [
          tekst("uit.opnieuw"),
          () => begin({ vorm: S.vorm, niveau: S.niveau, tank: S.soort }),
        ],
        [
          tekst("uit.anders"),
          () => G.kiesSpel?.(G.gameMode, () => G.switchMode("vrij")),
        ],
      ],
      meta: {
        gewonnen,
        punten: C.uit,
        ervaring: 8 + C.uit * 4 + (gewonnen ? 15 : 0) + S.golf * 3,
      },
    });
  }, 1600);
}

// ---- richten en kijken
let cam0 = null;
const oog = V(),
  kijk = V();
/** waar wijst het midden van het beeld naar, en gaat een schot daar door het pantser? */
function mik(t) {
  if (!cam0) return void wijs(t, a.set(Math.cos(t.h), 0, -Math.sin(t.h)));
  const L = 420,
    van = S.zoom > 0.5 ? 1.5 : 12;
  a.copy(oog).addScaledVector(kijk, van);
  b.copy(oog).addScaledVector(kijk, L);
  let f = rayWalls(a.x, a.y, a.z, b.x, b.y, b.z);
  for (const o of S.tanks)
    if (o !== t) f = Math.min(f, raakTank(o, a, b)?.f ?? 1);
  // de grond: met stappen erlangs, en dan fijner
  let vorig = 0;
  for (let s = 0; s < 60; s++) {
    const q = ((s + 1) / 60) ** 2;
    if (vorig >= f) break;
    c.lerpVectors(a, b, q);
    if (c.y < ground(c.x, c.z, c.y + 2).h) {
      let lo = vorig,
        hi = q;
      for (let i = 0; i < 6; i++) {
        const m = (lo + hi) / 2;
        c.lerpVectors(a, b, m);
        if (c.y < ground(c.x, c.z, c.y + 2).h) hi = m;
        else lo = m;
      }
      f = Math.min(f, hi);
      break;
    }
    vorig = q;
  }
  c.lerpVectors(a, b, f);
  const s = t.s[t.kogel];
  richtBoog(n, t.mond, c, s);
  if (!t.uit) wijs(t, n);
  // en waar komt hij nu echt uit? De loop loopt achter het beeld aan
  const R = S.richt,
    D = Math.max(8, t.mond.distanceTo(c));
  R.ver = D;
  // het punt op afstand D waar de boog van de loop doorheen gaat
  const T0 = D / s.snelheid;
  R.punt.copy(t.mond).addScaledVector(t.richting, D);
  R.punt.y -= 0.5 * 9.81 * s.valt * T0 * T0;
  a.copy(t.mond);
  b.copy(R.punt).sub(t.mond).multiplyScalar(1.06).add(t.mond);
  let best = null;
  const muur = rayWalls(a.x, a.y, a.z, b.x, b.y, b.z);
  for (const o of S.tanks) {
    if (o === t || o.uit) continue;
    const q = raakTank(o, a, b);
    if (q && q.f <= muur && (!best || q.f < best.f)) {
      best = q;
      best.t = o;
    }
  }
  R.kans = best
    ? best.t.ploeg === t.ploeg
      ? "maat"
      : s.soort === "bom"
        ? "ja"
        : kans(s, doorslagOp(s, D), best.mm, best.hoek)
    : "";
  R.sigma = sigma(t);
}
function camera(dt, cam, zetFov) {
  const t = S.ik;
  if (!t) return;
  const wil = input.aim && !t.uit && S.fase === "spel" ? 1 : 0;
  S.zoom += (wil - S.zoom) * (1 - Math.exp(-dt * 14));
  const dicht = S.zoom > 0.5;
  pl.pitch = clamp(pl.pitch, -0.6, dicht ? 0.4 : 0.32);
  const s = Math.sin(pl.yaw),
    co = Math.cos(pl.yaw),
    cp = Math.cos(pl.pitch),
    sp = Math.sin(pl.pitch),
    M_ = t.s.maat;
  kijk.set(-s * cp, sp, -co * cp);
  cam0 ||= { x: t.x, y: t.y, z: t.z };
  const mee = 1 - Math.exp(-dt * 16);
  if (Math.hypot(cam0.x - t.x, cam0.z - t.z) > 12)
    Object.assign(cam0, { x: t.x, y: t.y, z: t.z });
  cam0.x += (t.x - cam0.x) * Math.min(1, mee * 2);
  cam0.z += (t.z - cam0.z) * Math.min(1, mee * 2);
  cam0.y += (t.y - cam0.y) * mee;
  if (dicht) oog.set(t.x - s * 1.4, cam0.y + 2.75 * M_, t.z - co * 1.4);
  else {
    // boven en achter de tank; een muur ertussen haalt de camera dichterbij
    const y = cam0.y + 3.9 * M_,
      ver = 11.5 * M_;
    b.set(cam0.x, y, cam0.z);
    c.copy(kijk).multiplyScalar(-ver).add(b);
    c.y = Math.max(c.y, ground(c.x, c.z, c.y + 2).h + 0.8);
    const f = rayWalls(b.x, b.y, b.z, c.x, c.y, c.z);
    oog.lerpVectors(b, c, f < 1 ? Math.max(0.12, f - 0.06) : 1);
  }
  const r = kwijt * (dicht ? 0.012 : 0.05);
  cam.position.set(
    oog.x + (Math.random() - 0.5) * r * 4,
    oog.y + (Math.random() - 0.5) * r * 4,
    oog.z + (Math.random() - 0.5) * r * 4,
  );
  cam.rotation.set(pl.pitch, pl.yaw, 0, "YXZ");
  zetFov(dicht ? 20 : 60, 4);
  S.fov = cam.fov;
}
