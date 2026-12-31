// Een tank die zelf rijdt en schiet: over de wegen naar zijn doel, stilstaan als hij iets ziet, richten met voorsprong, en achteruit als hij vastzit.
import * as T from "three";
import { navigate, nearest, CARS, clamp, rayWalls } from "openworld";
import { richtBoog } from "../../bron/ballistiek.js";
import { hoekVan } from "../../bron/rijden.js";
import { wijs } from "./tank.js";

const doel = new T.Vector3(),
  d = new T.Vector3();
let beurt = 0;
/** elk beeld één keer: hooguit één tank tegelijk rekent een nieuwe route uit */
export const nieuweBeurt = () => {
  beurt = 1;
};
export const zicht = (a, b) =>
  rayWalls(a.x, a.y + 2 * a.s.maat, a.z, b.x, b.y + 1.7 * b.s.maat, b.z) >=
  0.985;

export function nieuwBot(t, i) {
  t.bot = {
    i,
    kijk: i * 0.13,
    route: null,
    k: 0,
    opnieuw: i * 0.4,
    doel: null,
    zie: 0,
    denk: 1,
    vast: 0,
    terug: 0,
    kant: 1,
    mis: new T.Vector3(),
    kies: 0,
    hou: 45 + (i % 4) * 14,
  };
}
/** `heen`: { x, z, r } waar hij naartoe wil als hij niemand ziet; `schiet(t)` vuurt */
export function stapBot(t, dt, alle, heen, N, schiet) {
  const b = t.bot,
    q = t.inp;
  b.zie -= dt;
  // rondkijken: vijf keer per tel is genoeg
  if ((b.kijk -= dt) < 0) {
    b.kijk = 0.2;
    let best = null,
      bw = 1e9;
    for (const o of alle) {
      if (o.ploeg === t.ploeg || o.uit || o.rust > 0) continue;
      const D = Math.hypot(o.x - t.x, o.z - t.z);
      if (D > 230) continue;
      const w = D * (o === b.doel ? 0.7 : 1) * (0.6 + (0.4 * o.hp) / o.s.hp);
      if (w < bw && zicht(t, o)) {
        best = o;
        bw = w;
      }
    }
    if (best) {
      if (best !== b.doel) b.denk = N.denk * (0.7 + Math.random() * 0.6);
      b.doel = best;
      b.zie = 2.5;
      best.gezien = 3;
    } else if (b.zie < 0) b.doel = null;
  }
  const o = b.doel,
    D = o ? Math.hypot(o.x - t.x, o.z - t.z) : 1e9,
    ziet = o && b.zie > 2.2;
  // ---- richten
  if (o) {
    if ((b.kies -= dt) < 0) {
      b.kies = 1.1 + Math.random();
      const f = (N.mis * D) / 100;
      b.mis.set(
        (Math.random() - 0.5) * 2 * f,
        (Math.random() - 0.5) * f * 0.8,
        (Math.random() - 0.5) * 2 * f,
      );
    }
    const tijd = D / t.s[t.kogel].snelheid;
    doel
      .set(
        o.x + Math.cos(o.h) * o.v * tijd,
        o.y + 1.1 * o.s.maat,
        o.z - Math.sin(o.h) * o.v * tijd,
      )
      .add(b.mis);
    richtBoog(d, t.mond, doel, t.s[t.kogel]);
    wijs(t, d);
    if (ziet && !o.uit) {
      b.denk -= dt;
      const scheef =
        Math.abs(hoekVan(q.doelK - t.koepel)) +
        Math.abs(clamp(q.doelL, -0.15, 0.36) - t.loop);
      if (b.denk < 0 && t.laad <= 0 && scheef < 0.02 && t.wijd < 2.2) {
        schiet(t);
        b.denk = 0.15 + Math.random() * N.denk;
      }
    }
  } else {
    q.doelK = Math.sin(b.i * 3 + performance.now() / 2600) * 0.5;
    q.doelL = 0;
  }
  // ---- rijden
  q.rem = false;
  if (b.terug > 0) {
    b.terug -= dt;
    q.gas = -1;
    q.stuur = b.kant * 0.7;
    if (b.terug <= 0) b.route = null;
    return;
  }
  if (ziet && D < b.hou) {
    // staan, met de romp een beetje schuin naar de ander: dat maakt het pantser dikker
    const naar = Math.atan2(-(o.z - t.z), o.x - t.x) + b.kant * 0.45,
      f = hoekVan(naar - t.h);
    q.stuur = Math.abs(f) > 0.12 ? clamp(-f * 1.6, -1, 1) : 0;
    q.gas = D < 14 ? -0.6 : 0;
    b.vast = 0;
    return;
  }
  b.opnieuw -= dt;
  if ((!b.route || b.opnieuw < 0) && beurt > 0) {
    beurt--;
    b.opnieuw = 5 + Math.random() * 3;
    const w = o ? { x: o.x, z: o.z, r: 0 } : heen;
    let g = { x: w.x, z: w.z };
    if (w.r) {
      const a = Math.random() * 6.28,
        r = w.r * Math.sqrt(Math.random());
      g = nearest(w.x + Math.cos(a) * r, w.z + Math.sin(a) * r, CARS, 40) || g;
    }
    b.route = navigate(t.x, t.z, g.x, g.z, CARS);
    if (b.route) b.route.push([g.x, g.z]);
    else b.route = [[g.x, g.z]];
    // begin bij het punt dat vooruit ligt
    b.k = 0;
    let bd = 1e9;
    for (let i = 0; i < Math.min(8, b.route.length); i++) {
      const e = Math.hypot(b.route[i][0] - t.x, b.route[i][1] - t.z);
      if (e < bd) {
        bd = e;
        b.k = i;
      }
    }
  }
  const R = b.route;
  if (!R) return void ((q.gas = 0), (q.stuur = 0));
  while (
    b.k < R.length &&
    Math.hypot(R[b.k][0] - t.x, R[b.k][1] - t.z) < 6 * t.s.maat
  )
    b.k++;
  if (b.k >= R.length) {
    q.gas = q.stuur = 0;
    b.vast = 0;
    if (heen.r) b.opnieuw = Math.min(b.opnieuw, 3);
    return;
  }
  const f = hoekVan(Math.atan2(-(R[b.k][1] - t.z), R[b.k][0] - t.x) - t.h),
    a = Math.abs(f);
  q.stuur = clamp(-f * 2, -1, 1);
  q.gas = a > 1.1 ? 0 : a > 0.5 ? 0.45 : 1;
  // vast: even achteruit en dan een andere route
  b.vast =
    q.gas > 0.3 && Math.abs(t.v) < 0.7
      ? b.vast + dt
      : Math.max(0, b.vast - dt * 2);
  if (b.vast > 1.6) {
    b.vast = 0;
    b.terug = 1.3 + Math.random();
    b.kant = Math.random() < 0.5 ? -1 : 1;
  }
}
