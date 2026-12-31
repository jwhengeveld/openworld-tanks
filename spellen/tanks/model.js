// Hoe een tank eruitziet: romp, koepel en loop als losse delen; wielen, rupsschakels, kogels en verf in één keer getekend.
// Het model is de tank van Quaternius (CC0); de drie soorten verschillen in maat, en de Beer en de Vos krijgen eigen onderdelen erbij.
import * as T from "three";
import { GB, propMat, lees, Veel, verweef, ground } from "openworld";
import { SOORTEN, PLOEG } from "./soorten.js";

const RING = [-0.2, 1.5, 0],
  TAP = [1.5, 0.45, 0.01], // waar de loop scharniert, gezien vanaf de ring
  WIELEN = [
    [-1.77, 0.45, 0.36],
    [-0.61, 0.45, 0.36],
    [0.55, 0.45, 0.36],
    [1.71, 0.45, 0.36],
    [-2.82, 0.66, 0.38],
    [2.82, 0.66, 0.38],
  ],
  SPOOR = 1.45,
  SCHAKELS = 46;
export const LOOP = { vos: 3.4, das: 4.1, beer: 4.5 };
let delen = null,
  scene = null,
  wiel,
  schakel,
  bol,
  vlek;
const vormen = {};

const mat = (d, i, w) => d.m[i] === w;
/** een deel uit het bestand als geometrie; `kleuren` per soort vlak: [kleur, ruw, metaal] */
function deel(naam, kleuren, gb = new GB(), p = [0, 0, 0], s = [1, 1, 1]) {
  const d = delen[naam],
    n = d.m.length;
  for (let k = 0; k < kleuren.length; k++) {
    const nr = new Map(),
      P = [],
      N = [],
      I = [];
    for (let i = 0; i < n; i++)
      if (mat(d, i, k)) {
        nr.set(i, P.length / 3);
        P.push(
          (d.p[i * 3] / 1000) * s[0] + p[0],
          (d.p[i * 3 + 1] / 1000) * s[1] + p[1],
          (d.p[i * 3 + 2] / 1000) * s[2] + p[2],
        );
        N.push(
          d.n[i * 3] / 100 / s[0],
          d.n[i * 3 + 1] / 100 / s[1],
          d.n[i * 3 + 2] / 100 / s[2],
        );
      }
    if (!P.length) continue;
    for (const i of d.i) if (nr.has(i)) I.push(nr.get(i));
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    gb.at().col(kleuren[k][0]).mat(kleuren[k][1], kleuren[k][2]).add(g);
  }
  return gb;
}
const STAAL = [0.05, 0.052, 0.056],
  RUBBER = [0.022, 0.022, 0.024];

function vorm(soort, ploeg) {
  const sl = soort + ploeg;
  if (vormen[sl]) return vormen[sl];
  const p = PLOEG[ploeg],
    K = [
      [p.lak, 0.46, 0.1],
      [p.donker, 0.55, 0.1],
      [p.licht, 0.5, 0.05],
      [STAAL, 0.5, 0.6],
      [STAAL, 0.6, 0.4],
    ];
  // romp: lampen, trekhaken, uitlaat en een nummerplaat in de kleur van de ploeg
  const r = deel("romp", K);
  for (const z of [-0.82, 0.82]) {
    r.col([1.6, 1.5, 1.2])
      .mat(0.2, 0, 0.6)
      .at(2.86, 1.18, z, 0, 0, -Math.PI / 2)
      .cyl(0.1, 0.1, 0.05, 14);
    r.col(STAAL)
      .mat(0.45, 0.7)
      .at(2.83, 1.18, z, 0, 0, -Math.PI / 2)
      .cyl(0.13, 0.13, 0.06, 14);
    r.at(3.02, 0.62, z * 0.7, Math.PI / 2, 0, 0).tor(0.09, 0.03, 6, 14);
    r.col([0.9, 0.02, 0.01])
      .mat(0.3, 0, 0.5)
      .at(-3.26, 1.2, z * 1.55)
      .box(0.04, 0.09, 0.2);
  }
  // achterkant: twee uitlaten, een rooster, een luik en een jerrycan
  for (const z of [-0.62, 0.62]) {
    r.col([0.1, 0.075, 0.06])
      .mat(0.7, 0.4)
      .at(-3.2, 1.42, z, 0, 0, Math.PI / 2 - 0.35)
      .cyl(0.1, 0.1, 0.42, 12);
    r.col([0.004, 0.004, 0.004])
      .mat(1)
      .at(-3.4, 1.35, z, 0, 0, Math.PI / 2 - 0.35)
      .cyl(0.075, 0.075, 0.02, 12);
  }
  r.col(p.donker)
    .mat(0.55, 0.2)
    .at(-3.24, 0.98, 0)
    .rbox(0.07, 0.5, 0.9, 0.03, 1);
  for (let i = 0; i < 5; i++)
    r.col(STAAL)
      .mat(0.45, 0.6)
      .at(-3.285, 0.82 + i * 0.08, 0)
      .box(0.03, 0.03, 0.78);
  r.col([0.2, 0.19, 0.12])
    .mat(0.7)
    .at(-3.3, 1.0, -0.78)
    .rbox(0.16, 0.42, 0.3, 0.04, 1);
  r.col(STAAL)
    .mat(0.45, 0.6)
    .at(-3.3, 0.62, 0, Math.PI / 2)
    .tor(0.1, 0.035, 6, 14);
  if (soort === "beer") {
    // zware zijschorten in vier platen
    for (const z of [-1, 1])
      for (let i = 0; i < 4; i++) {
        r.col(i % 2 ? p.donker : p.lak)
          .mat(0.5, 0.1)
          .at(-2.25 + i * 1.5, 0.92, z * 1.86)
          .rbox(1.44, 0.72, 0.07, 0.03, 1);
        for (const x of [-0.5, 0.5])
          r.col(STAAL)
            .mat(0.4, 0.7)
            .at(-2.25 + i * 1.5 + x, 1.12, z * 1.9, Math.PI / 2)
            .cyl(0.035, 0.035, 0.04, 6);
      }
    r.col(p.lak)
      .mat(0.5, 0.1)
      .at(2.55, 1.32, 0, 0, 0, -0.62)
      .rbox(0.9, 0.09, 1.9, 0.03, 1);
  }
  if (soort === "vos") {
    // reservewiel en een opgerold zeil achterop
    r.col(RUBBER)
      .mat(0.9)
      .at(-1.9, 1.98, 0, Math.PI / 2, 0, 0)
      .tor(0.26, 0.1, 8, 18);
    r.col([0.3, 0.26, 0.17])
      .mat(0.95)
      .at(-2.75, 1.86, 0, Math.PI / 2, 0, 0)
      .cyl(0.15, 0.15, 1.5, 12);
  }
  const k = deel("koepel", K);
  // band in de lichte kleur, antenne met vlaggetje en een periscoop
  k.col(p.licht).mat(0.5).at(-1.55, 0.36, 0).box(0.5, 0.05, 1.94);
  k.col(STAAL).mat(0.4, 0.5).bar(-1.7, 0.6, 0.78, -1.82, 2.1, 0.8, 0.012, 5);
  k.col(p.verf).mat(0.7).at(-1.98, 1.96, 0.8, 0, 0, 0.08).box(0.34, 0.2, 0.012);
  k.col(STAAL)
    .mat(0.3, 0.5)
    .at(0.42, 0.86, -0.42)
    .rbox(0.24, 0.2, 0.2, 0.04, 1);
  k.col([0.05, 0.16, 0.2])
    .mat(0.08, 0.2)
    .at(0.545, 0.88, -0.42)
    .box(0.01, 0.1, 0.15);
  const L = LOOP[soort],
    dik = soort === "beer" ? 0.125 : soort === "das" ? 0.095 : 0.075,
    l = new GB();
  l.col(p.donker)
    .mat(0.5, 0.1)
    .at(0.02, 0, 0, 0, 0, Math.PI / 2)
    .cyl(dik * 1.9, dik * 2.3, 0.7, 16);
  l.col(STAAL)
    .mat(0.42, 0.6)
    .at(L / 2 + 0.1, 0, 0, 0, 0, -Math.PI / 2)
    .cyl(dik * 0.86, dik * 1.08, L - 0.3, 16);
  l.col(p.lak)
    .mat(0.5, 0.1)
    .at(L * 0.6, 0, 0, 0, 0, -Math.PI / 2)
    .cyl(dik * 1.35, dik * 1.35, 0.5, 16);
  l.col(STAAL).mat(0.4, 0.6);
  if (soort === "vos")
    l.at(L - 0.06, 0, 0, 0, 0, -Math.PI / 2).cyl(dik * 1.5, dik * 1.2, 0.2, 14);
  else
    for (const q of soort === "beer" ? [0, 0.3] : [0])
      l.at(L - 0.12 - q, 0, 0).rbox(0.2, dik * 2.4, dik * 3.6, 0.03, 1);
  l.col([0.004, 0.004, 0.004])
    .mat(1)
    .at(L + 0.045, 0, 0, 0, 0, -Math.PI / 2)
    .cyl(dik * 0.6, dik * 0.6, 0.012, 12);
  const g = { romp: r.build(), koepel: k.build(), loop: l.build() };
  for (const q of Object.values(g)) verweef(q, ["color", "aRM", "aP"]);
  return (vormen[sl] = g);
}

export const laad = async () =>
  void (delen ||= await lees("modellen/tank.json"));
export const klaar = () => !!delen;

/** één keer: de rijen met wielen, schakels, kogels en vlekken */
export function bouw(sc) {
  scene = sc;
}
function rijen() {
  if (wiel) return;
  const rij = (gb, n, o) => {
    const g = gb.build();
    verweef(g, ["color", "aRM", "aP"]);
    const v = new Veel(g, propMat(), n, o);
    scene.add(v);
    return v;
  };
  const w = deel(
    "wiel",
    [0, 0, 0, 0, 1].map(() => [[0.09, 0.092, 0.1], 0.55, 0.35]),
  );
  w.col(RUBBER)
    .mat(0.92)
    .at(0, 0, 0)
    .add(new T.TorusGeometry(0.93, 0.11, 8, 26));
  for (let i = 0; i < 6; i++)
    for (const z of [-0.2, 0.2])
      w.col([0.3, 0.31, 0.33])
        .mat(0.35, 0.8)
        .at(
          Math.cos(i * 1.047) * 0.5,
          Math.sin(i * 1.047) * 0.5,
          z,
          Math.PI / 2,
        )
        .cyl(0.06, 0.06, 0.06, 6);
  wiel = rij(w, 200, {});
  schakel = rij(
    deel(
      "schakel",
      [0, 0, 0, 1, 0].map(() => [[0.055, 0.053, 0.05], 0.62, 0.5]),
      new GB(),
      [0, 0, 0],
      [0.5, 0.62, 0.92],
    ),
    1500,
    {},
  );
  bol = rij(new GB().col([1, 1, 1]).mat(0.25).at().sph(1, 14, 10), 60, {
    kleur: true,
  });
  // een klodder: onregelmatige rand, bol in het midden, met een paar losse spatten
  const v = new GB().col([1, 1, 1]).mat(0.22),
    klodder = (x, z, r, n, wild) => {
      const P = [x, 0.05 * r, z],
        I = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          q =
            r *
            (1 +
              wild *
                (Math.sin(a * 5 + 0.6) * 0.5 +
                  Math.sin(a * 8 + 2) * 0.32 +
                  Math.sin(a * 3) * 0.3));
        P.push(x + Math.cos(a) * q, 0, z + Math.sin(a) * q);
        I.push(0, 1 + ((i + 1) % n), 1 + i);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      v.at().add(g);
    };
  klodder(0, 0, 0.72, 56, 0.3);
  for (const [x, z, r] of [
    [0.95, 0.2, 0.13],
    [-0.7, 0.75, 0.16],
    [0.3, -1.02, 0.11],
    [-0.95, -0.4, 0.09],
    [0.62, 0.86, 0.08],
  ])
    klodder(x, z, r, 10, 0.12);
  vlek = rij(v, 460, { kleur: true });
  vlek.castShadow = false;
}

/** een nieuwe tank in de wereld: { g, koepel, loop } */
export function maak(soort, ploeg) {
  rijen();
  const v = vorm(soort, ploeg),
    m = (q) => {
      const o = new T.Mesh(q, propMat());
      o.castShadow = o.receiveShadow = true;
      return o;
    },
    g = new T.Group(),
    koepel = new T.Group(),
    loop = new T.Group();
  g.rotation.order = "YZX";
  g.scale.setScalar(SOORTEN[soort].maat);
  koepel.position.set(...RING);
  loop.position.set(...TAP);
  g.add(m(v.romp), koepel);
  koepel.add(m(v.koepel), loop);
  loop.add(m(v.loop));
  // de witte vlag: komt omhoog als deze tank uit is
  const vl = new GB()
    .col([0.4, 0.3, 0.2])
    .mat(0.8)
    .at(0, 0.7, 0)
    .cyl(0.03, 0.03, 1.4, 6);
  vl.col([0.95, 0.95, 0.93]).mat(0.8);
  const rij = [0, 1, 2, 3, 4, 5].map((i) =>
    [0, 1].map((j) => [
      -i * 0.18,
      1.36 - j * 0.62 - i * 0.015,
      Math.sin(i * 1.1) * 0.07 * (i / 3),
    ]),
  );
  vl.at().grid(rij);
  vl.at().grid(rij, true);
  const vlag = m(vl.build());
  vlag.position.set(-0.17, 0.7, 0);
  vlag.visible = false;
  koepel.add(vlag);
  scene.add(g);
  return { g, koepel, loop, vlag, L: LOOP[soort] };
}
export function weg(m) {
  m.vlag.children.length = 0;
  m.vlag.geometry.dispose();
  scene.remove(m.g);
}

const M = new T.Matrix4(),
  A = new T.Matrix4(),
  Q = new T.Quaternion(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  E = new T.Euler(),
  Y = new T.Vector3(0, 1, 0);
// de baan van de rups: onder recht, voor en achter omhoog, boven terug. Eén keer uitgerekend als rij punten op gelijke afstand
const BAAN = (() => {
  const h = [
      [-2.3, 0.07],
      [2.3, 0.07],
      [2.86, 0.24],
      [3.2, 0.52],
      [3.18, 0.88],
      [2.86, 1.08],
      [1.6, 1.04],
      [0, 1.01],
      [-1.6, 1.04],
      [-2.86, 1.08],
      [-3.18, 0.88],
      [-3.2, 0.52],
      [-2.86, 0.24],
    ],
    c = new T.CatmullRomCurve3(
      h.map(([x, y]) => new T.Vector3(x, y, 0)),
      true,
      "catmullrom",
      0.25,
    ),
    n = 460,
    R = c.getSpacedPoints(n);
  return { R, n, L: c.getLength() };
})();
let nw = 0,
  ns = 0;
export function begin() {
  nw = ns = 0;
}
/** wielen en rupsen van één tank; ver weg blijven ze stilstaan maar worden ze wel getekend */
export function rupsen(t, d) {
  const w = t.m.g.matrixWorld,
    sch = t.s.id === "beer" ? 0.94 : 1;
  for (const kant of [-1, 1]) {
    const af = kant < 0 ? t.bandL : t.bandR;
    for (const [x, y, r] of WIELEN) {
      if (nw >= wiel.cap) return;
      Q.setFromEuler(E.set(0, 0, -af / r / t.s.maat));
      A.compose(P.set(x, y, kant * SPOOR), Q, S.set(r * 0.92, r * 0.92, 1));
      wiel.leg(nw++, M.multiplyMatrices(w, A));
    }
    if (d > 260) continue;
    for (let i = 0; i < SCHAKELS; i++) {
      if (ns >= schakel.cap) return;
      let u = (i / SCHAKELS - af / t.s.maat / BAAN.L) % 1;
      if (u < 0) u++;
      const f = u * BAAN.n,
        a = BAAN.R[Math.floor(f) % BAAN.n],
        b = BAAN.R[(Math.floor(f) + 1) % BAAN.n],
        k = f % 1;
      Q.setFromAxisAngle(S.set(0, 0, 1), Math.atan2(b.y - a.y, b.x - a.x));
      A.compose(
        P.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, kant * SPOOR * sch),
        Q,
        S.set(1, 1, 1),
      );
      schakel.leg(ns++, M.multiplyMatrices(w, A));
    }
  }
}
// ---- verf: vlekken op de wereld blijven liggen, die op een tank rijden mee
const vlekken = [];
let nv = 0;
const MAX_VLEK = 440;
/** p en n in de wereld, of in de ruimte van `aan` (een deel van een tank) */
export function klad(p, n, r, kleur, aan = null) {
  const q = (vlekken[nv++ % MAX_VLEK] = {
    m: new T.Matrix4(),
    aan,
    kleur,
    t: 0,
  });
  Q.setFromUnitVectors(Y, S.copy(n).normalize());
  A.makeRotationY(Math.random() * 6.28);
  q.m
    .compose(P.copy(p).addScaledVector(S, 0.025), Q, new T.Vector3(r, 1, r))
    .multiply(A);
}
export const wasTank = (m) => {
  for (let i = vlekken.length - 1; i >= 0; i--)
    if (
      vlekken[i]?.aan &&
      (vlekken[i].aan === m.g || vlekken[i].aan === m.koepel)
    )
      vlekken[i].aan = 0;
};
/** alles neerzetten na het bewegen */
export function eind(kogels) {
  if (!wiel) return;
  wiel.klaar(nw);
  schakel.klaar(ns);
  let i = 0;
  for (const k of kogels) {
    if (i >= bol.cap) break;
    const r = 0.13 + k.kogel.kaliber / 900;
    bol.leg(i, A.compose(k.pos, Q.identity(), S.set(r, r, r)));
    bol.K.set(k.kleur, i * 3);
    i++;
  }
  bol.klaar(i);
  i = 0;
  for (const q of vlekken) {
    if (!q || q.aan === 0) continue;
    vlek.leg(i, q.aan ? M.multiplyMatrices(q.aan.matrixWorld, q.m) : q.m);
    vlek.K.set(q.kleur, i * 3);
    i++;
  }
  vlek.klaar(i);
}
// ---- het plein: een kring van paaltjes in de kleur van wie het heeft
let kring = null;
const PALEN = 40;
export function zetPlein(q) {
  if (!kring) {
    const g = new GB()
      .col([1, 1, 1])
      .mat(0.5)
      .at(0, 0.45, 0)
      .rbox(0.16, 0.9, 0.16, 0.05, 1)
      .build();
    verweef(g, ["color", "aRM", "aP"]);
    kring = new Veel(g, propMat(), PALEN, { kleur: true });
    scene.add(kring);
  }
  if (!q) return kring.klaar(0);
  for (let i = 0; i < PALEN; i++) {
    const a = (i / PALEN) * 6.2832,
      x = q.x + Math.cos(a) * q.r,
      z = q.z + Math.sin(a) * q.r;
    kring.leg(i, A.makeTranslation(x, ground(x, z, q.y + 2).h, z));
    kring.K.set(i / PALEN < q.vol ? q.kleur : [0.75, 0.75, 0.72], i * 3);
  }
  kring.klaar(PALEN);
}
export function wis() {
  if (kring) zetPlein(null);
  vlekken.length = nv = nw = ns = 0;
  if (wiel) eind([]);
}
