// Eén tank in de wereld: rijden over de grond, botsen met de stad, en waar een kogel hem raakt.
import * as T from "three";
import { ground, collide, CLS, clamp, omver, puff } from "openworld";
import { stapRijden, hoekVan } from "../../bron/rijden.js";
import { SOORTEN } from "./soorten.js";
import { maak } from "./model.js";

export const LANG = 3.35,
  BREED = 1.82; // halve maten van het model
const V = () => new T.Vector3();

export function nieuweTank(soort, ploeg, naam, mens = false) {
  return {
    s: SOORTEN[soort],
    ploeg,
    naam,
    mens,
    m: maak(soort, ploeg),
    x: 0,
    y: 0,
    z: 0,
    h: 0,
    v: 0,
    draai: 0,
    trek: 0,
    bandL: 0,
    bandR: 0,
    koepel: 0,
    loop: 0,
    wijd: 1,
    dx: 0,
    dz: 0,
    pit: 0,
    rol: 0,
    wip: 0,
    wipV: 0,
    rolX: 0,
    rolV: 0,
    vy: 0,
    helling: 0,
    hp: SOORTEN[soort].hp,
    laad: 0,
    kogel: "bal",
    rupsStuk: 0,
    motorStuk: 0,
    loopStuk: 0,
    uit: 0,
    gezien: 0,
    rust: 0,
    muur: 0,
    punten: 0,
    inp: { gas: 0, stuur: 0, rem: false, doelK: 0, doelL: 0 },
    mond: V(),
    richting: V(),
    stof: 0,
    klap: 0,
  };
}
export function zetTank(t, q) {
  Object.assign(t, {
    x: q.x,
    z: q.z,
    h: q.h,
    v: 0,
    draai: 0,
    trek: 0,
    dx: 0,
    dz: 0,
    koepel: 0,
    loop: 0,
    wijd: 1,
    laad: 0.6,
    uit: 0,
    hp: t.s.hp,
  });
  Object.assign(t, {
    rupsStuk: 0,
    motorStuk: 0,
    loopStuk: 0,
    rust: 3,
    muur: 0,
    gezien: 0,
    pit: 0,
    rol: 0,
    wip: 0,
    wipV: 0,
    rolX: 0,
    rolV: 0,
  });
  t.y = ground(q.x, q.z, (q.y ?? 0) + 1.5).h;
  t.m.vlag.visible = false;
  zetNeer(t);
}
/** de stand van de tank naar het model */
export function zetNeer(t) {
  const g = t.m.g;
  g.position.set(t.x, t.y, t.z);
  g.rotation.set(t.rol + t.rolX, t.h, t.pit + t.wip);
  t.m.koepel.rotation.y = t.koepel;
  t.m.loop.rotation.z = t.loop;
  g.updateMatrixWorld(true);
  t.mond.set(t.m.L + 0.1, 0, 0).applyMatrix4(t.m.loop.matrixWorld);
  t.richting.set(1, 0, 0).transformDirection(t.m.loop.matrixWorld);
}
const inv = new T.Matrix4(),
  d1 = V(),
  d2 = V();
/** wereldrichting d naar de hoeken van koepel en loop */
export function wijs(t, d) {
  inv.copy(t.m.g.matrixWorld).invert();
  d1.copy(d).transformDirection(inv);
  t.inp.doelK = Math.atan2(-d1.z, d1.x);
  t.inp.doelL = Math.atan2(d1.y, Math.hypot(d1.x, d1.z));
}
const nor = { x: 0, z: 0 },
  p = { x: 0, z: 0 };

/** rijden en botsen. `alle`: de andere tanks; klank(soort, t, hard) voor wat je hoort */
export function stapTank(t, dt, alle, klank) {
  const M = t.s.maat,
    fx = Math.cos(t.h),
    fz = -Math.sin(t.h);
  for (const k of ["rupsStuk", "motorStuk", "loopStuk", "rust", "klap"])
    if (t[k] > 0) t[k] = Math.max(0, t[k] - dt);
  if (t.laad > 0) t.laad = Math.max(0, t.laad - dt);
  if (t.uit)
    Object.assign(t.inp, {
      gas: 0,
      stuur: 0,
      rem: true,
      doelK: t.koepel,
      doelL: -0.12,
    });
  stapRijden(t, t.inp, dt);
  const x0 = t.x,
    z0 = t.z,
    cx = Math.cos(t.h),
    cz = -Math.sin(t.h);
  t.x += (cx * t.v + t.dx) * dt;
  t.z += (cz * t.v + t.dz) * dt;
  const rem = Math.exp(-dt * 7);
  t.dx *= rem;
  t.dz *= rem;
  // muren: twee cirkels, voor en achter; wat de neus opzij duwt draait de tank ook een beetje
  let muur = false;
  const r = BREED * M * 0.95;
  for (const u of [(LANG - 1.7) * M, -(LANG - 1.7) * M]) {
    p.x = t.x + cx * u;
    p.z = t.z + cz * u;
    const ox = p.x,
      oz = p.z;
    if (!collide(p, r, t.y + 0.15, 1.9, nor, true)) continue;
    const sx = p.x - ox,
      sz = p.z - oz;
    t.x += sx;
    t.z += sz;
    t.h = hoekVan(t.h - clamp((cx * sz - cz * sx) / u, -0.06, 0.06) * 0.5);
    const tegen = -(nor.x * cx + nor.z * cz) * Math.sign(t.v || 1);
    if (tegen > 0.15) {
      if (Math.abs(t.v) > 4 && t.klap <= 0) {
        t.klap = 0.7;
        klank("muur", t, Math.min(1, Math.abs(t.v) / 12));
      }
      t.v *= 1 - Math.min(0.9, tegen * dt * 9);
    }
    muur = true;
  }
  t.muur = muur ? t.muur + dt : 0;
  // water in kan niet
  const w = ground(
    t.x + cx * LANG * M * Math.sign(t.v || 1),
    t.z + cz * LANG * M * Math.sign(t.v || 1),
    t.y + 1,
  );
  if (w.c === CLS.water && !w.deck) {
    t.x = x0;
    t.z = z0;
    t.v *= -0.25;
    t.muur += dt * 2;
  }
  // wat er staat gaat om: palen, borden, bomen; geparkeerde auto's schuiven opzij
  const vaart = Math.abs(t.v),
    o = omver(
      {
        x: t.x,
        y: t.y,
        z: t.z,
        h: t.h,
        lang: LANG * M,
        breed: BREED * M,
        v: t.v,
      },
      t.mens,
    );
  if (o.paal) t.v *= 0.97;
  if (o.boom) {
    t.v *= 0.72;
    t.wipV += 0.5;
  }
  if (o.auto) {
    klank("auto", t, Math.min(1, vaart / 9));
    t.v *= 0.86;
  }
  // andere tanks: de lichtste schuift het meest
  for (const o of alle) {
    if (o === t) continue;
    const ex = o.x - t.x,
      ez = o.z - t.z;
    if (Math.hypot(ex, ez) > 8.5) continue;
    for (const a of [1.7, -1.7])
      for (const b of [1.7, -1.7]) {
        const px = t.x + cx * a * M,
          pz = t.z + cz * a * M,
          qx = o.x + Math.cos(o.h) * b * o.s.maat,
          qz = o.z - Math.sin(o.h) * b * o.s.maat,
          D = Math.hypot(qx - px, qz - pz) || 0.01,
          min = BREED * (M + o.s.maat) * 0.96;
        if (D >= min) continue;
        const f = (min - D) / D,
          deel = o.s.ton / (t.s.ton + o.s.ton);
        t.x -= (qx - px) * f * deel;
        t.z -= (qz - pz) * f * deel;
        o.x += (qx - px) * f * (1 - deel);
        o.z += (qz - pz) * f * (1 - deel);
        if (((qx - px) * cx + (qz - pz) * cz) * t.v > 0) {
          if (Math.abs(t.v) > 3 && t.klap <= 0) {
            t.klap = 0.8;
            klank("ram", t, Math.min(1, Math.abs(t.v) / 9));
          }
          t.v *= 1 - Math.min(0.9, dt * 6);
        }
      }
  }
  // de grond onder de vier hoeken
  const hoog = (u, k) =>
      ground(t.x + cx * u - cz * k, t.z + cz * u + cx * k, t.y + 1.2).h,
    a = 2.4 * M,
    b = 1.4 * M,
    vl = hoog(a, -b),
    vr = hoog(a, b),
    al = hoog(-a, -b),
    ar = hoog(-a, b),
    y = (vl + vr + al + ar) / 4,
    mee = 1 - Math.exp(-dt * 9);
  t.helling = Math.atan2((vl + vr - al - ar) / 2, a * 2);
  t.pit += (clamp(t.helling, -0.6, 0.6) - t.pit) * mee;
  t.rol +=
    (clamp(Math.atan2((vl + al - vr - ar) / 2, b * 2), -0.5, 0.5) - t.rol) *
    mee;
  if (t.y > y + 0.35) {
    t.vy -= 9.81 * dt;
    t.y = Math.max(y, t.y + t.vy * dt);
    if (t.y === y) {
      if (t.vy < -3) klank("muur", t, Math.min(1, -t.vy / 9));
      t.vy = 0;
    }
  } else {
    t.vy = 0;
    t.y += (y - t.y) * (1 - Math.exp(-dt * 14));
  }
  // vering: wippen bij gas, rem en schot
  t.wipV +=
    (-t.wip * 70 -
      t.wipV * 7 +
      clamp((t.v - (t.v0 ?? t.v)) / dt, -9, 9) * 0.16) *
    dt;
  t.v0 = t.v;
  t.wip = clamp(t.wip + t.wipV * dt, -0.14, 0.14);
  t.rolV += (-t.rolX * 70 - t.rolV * 7) * dt;
  t.rolX = clamp(t.rolX + t.rolV * dt, -0.12, 0.12);
  // stof achter de rupsen en een beetje uitlaat
  if ((t.stof -= dt) < 0) {
    t.stof = vaart > 2 ? 0.07 : 0.3;
    const g = ground(t.x, t.z, t.y + 1),
      zacht = g.c >= 10 && g.c <= 16,
      k = Math.random() < 0.5 ? -1 : 1;
    if (vaart > 2)
      puff(
        1,
        t.x - cx * 3 * M - cz * k * 1.4 * M,
        t.y + 0.2,
        t.z - cz * 3 * M + cx * k * 1.4 * M,
        -cx * t.v * 0.15,
        0.5,
        -cz * t.v * 0.15,
        0.5,
        1.5,
        zacht ? [0.3, 0.24, 0.15] : [0.45, 0.43, 0.4],
        zacht ? 0.4 : 0.16,
      );
    if (!t.uit)
      puff(
        0,
        t.x - cx * 3.1 * M,
        t.y + 1.7 * M,
        t.z - cz * 3.1 * M,
        -cx * 0.6,
        0.9,
        -cz * 0.6,
        0.18,
        0.9,
        [0.3, 0.3, 0.31],
        0.1 + Math.abs(t.inp.gas) * 0.16,
      );
  }
  zetNeer(t);
}

// ---- waar raakt een kogel?
const A = V(),
  B = V(),
  D = V(),
  P = V(),
  N = V();
const C45 = Math.SQRT1_2;
/** snijdt lijn A-B met een blok; geeft [deel van de lijn, as, kant] */
function blok(a, b, x0, x1, y0, y1, z0, z1) {
  let t0 = 0,
    t1 = 1,
    as = -1,
    kant = 0;
  for (const [i, lo, hi] of [
    ["x", x0, x1],
    ["y", y0, y1],
    ["z", z0, z1],
  ]) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) {
      if (a[i] < lo || a[i] > hi) return null;
      continue;
    }
    let q = (lo - a[i]) / d,
      r = (hi - a[i]) / d,
      k = -1;
    if (q > r) {
      [q, r] = [r, q];
      k = 1;
    }
    if (q > t0) {
      t0 = q;
      as = i;
      kant = k;
    }
    t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return as === -1 ? null : [t0, as, kant];
}
const Ry = new T.Vector3(0, 1, 0);
/** Raakt de lijn van a naar b deze tank? { f, punt, normaal (wereld), mm, hoek, waar, aan, lokaal, lnormaal } */
export function raakTank(t, a, b) {
  const mx = (a.x + b.x) / 2 - t.x,
    mz = (a.z + b.z) / 2 - t.z,
    half = Math.hypot(b.x - a.x, b.z - a.z) / 2;
  if (Math.hypot(mx, mz) > half + 5.5) return null;
  inv.copy(t.m.g.matrixWorld).invert();
  A.copy(a).applyMatrix4(inv);
  B.copy(b).applyMatrix4(inv);
  D.subVectors(B, A).normalize();
  const romp = blok(A, B, -LANG, LANG - 0.15, 0.12, 1.5, -BREED, BREED);
  // de koepel in zijn eigen draaiing
  d1.copy(A).sub(t.m.koepel.position).applyAxisAngle(Ry, -t.koepel);
  d2.copy(B).sub(t.m.koepel.position).applyAxisAngle(Ry, -t.koepel);
  const kop = blok(d1, d2, -2, 1.95, 0.0, 0.86, -1.32, 1.32),
    isKop = kop && (!romp || kop[0] < romp[0]),
    q = isKop ? kop : romp;
  if (!q) return null;
  const [f, as, kant] = q,
    pz = t.s.pantser;
  let waar, mm;
  if (as === "y") {
    waar = "top";
    mm = pz.top;
    N.set(0, kant, 0);
  } else if (as === "x") {
    waar = kant > 0 ? "voor" : "achter";
    mm = isKop
      ? kant > 0
        ? pz.kvoor
        : pz.kachter
      : kant > 0
        ? pz.voor
        : pz.achter;
    if (kant > 0) isKop ? N.set(0.94, 0.34, 0) : N.set(C45, C45, 0);
    else N.set(-0.99, 0.14, 0);
  } else {
    waar = "zij";
    mm = isKop ? pz.kzij : pz.zij;
    N.set(0, isKop ? 0.3 : 0.05, kant * (isKop ? 0.954 : 0.999));
  }
  P.lerpVectors(isKop ? d1 : A, isKop ? d2 : B, f);
  const lokaal = P.clone(),
    ln =
      as === "x"
        ? new T.Vector3(kant, 0, 0)
        : as === "y"
          ? new T.Vector3(0, kant, 0)
          : new T.Vector3(0, 0, kant),
    dr = isKop ? D.clone().applyAxisAngle(Ry, -t.koepel) : D,
    aan = isKop ? t.m.koepel : t.m.g;
  return {
    f,
    waar,
    kop: isKop,
    mm,
    hoek: (Math.acos(clamp(-dr.dot(N), -1, 1)) * 180) / Math.PI,
    laag: !isKop && lokaal.y < 0.95,
    punt: lokaal.clone().applyMatrix4(aan.matrixWorld),
    normaal: N.clone().transformDirection(aan.matrixWorld),
    aan,
    lokaal,
    ln,
  };
}
