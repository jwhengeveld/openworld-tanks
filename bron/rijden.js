// Rijden op rupsen: vermogen per ton, trekkracht die opbouwt, vaart kwijt in de bocht, draaien op de plaats en terugslag.
// Naar src/sim/movement.ts van Claude of Tanks, Copyright (c) 2026 Kevin B. Liu, MIT (LICENTIE-claude-of-tanks.txt). Ingekort tot wat op straat nodig is.
import { onrust } from "./ballistiek.js";
const RAD = Math.PI / 180,
  klem = (x, a, b) => Math.min(b, Math.max(a, x)),
  naar = (n, w, s) => (n < w ? Math.min(w, n + s) : Math.max(w, n - s));
export const hoekVan = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TREK = 0.19,
  SLEEP = 0.65,
  OPBOUW = 1.2,
  OPBOUW_MIN = 0.22,
  AFBOUW = 0.45,
  REM = 3,
  UITROL = 1.75,
  BOCHT_VAART = 0.35,
  BOCHT_KRACHT = 0.5,
  DRAAI_VAART = 0.2,
  DRAAI_MIN = 0.3,
  DWARS = 7,
  DRAAI_OP = 0.15,
  RUPS = 1.5,
  LN6 = Math.log(6);

/** Eén stap. t: { s: soort, v, draai, h, trek, helling, koepel, loop, rust, … }, inp: { gas, stuur, rem, doelK, doelL }. Stuur naar rechts is positief */
export function stapRijden(t, inp, dt) {
  const s = t.s,
    top = s.top / 3.6,
    achter = s.achteruit / 3.6,
    kracht = (t.motorStuk > 0 ? 0.5 : 1) * (t.zacht || 1),
    vast = t.rupsStuk > 0,
    frac = Math.min(1, Math.abs(t.v) / top);
  // draaien
  const heel = s.draai * RAD;
  let max = heel * kracht * (1 - DRAAI_VAART * frac * frac);
  max = Math.max(
    Math.min(max, DWARS / Math.max(Math.abs(t.v), 1)),
    heel * DRAAI_MIN,
  );
  const stuur = vast ? 0 : inp.stuur * (t.v < -0.1 ? -1 : 1);
  t.draai = naar(t.draai, stuur * max, (max / DRAAI_OP) * dt);
  t.h = hoekVan(t.h - t.draai * dt);
  const bocht = Math.min(1, Math.abs(t.draai) / max);
  // gas en rem
  const basis = TREK * s.kracht * kracht,
    rem = Math.min(basis * REM, klem(3.5 + 0.2 * s.kracht, 4.5, 7.5));
  let wil =
      vast || inp.rem
        ? 0
        : (inp.gas >= 0 ? top : achter) *
          (t.zacht || 1) *
          inp.gas *
          (1 - BOCHT_VAART * bocht),
    tempo,
    op = 0;
  if (vast || inp.rem || wil * t.v < 0) tempo = rem;
  else if (!inp.gas) tempo = Math.min(basis * UITROL, rem * 0.5);
  else if (Math.abs(wil) < Math.abs(t.v)) {
    tempo = basis * 0.45;
    op = 1;
  } else {
    const f = Math.min(1, Math.abs(t.v) / (inp.gas >= 0 ? top : achter));
    tempo =
      basis *
      (1 - SLEEP * f * f) *
      (OPBOUW_MIN + (1 - OPBOUW_MIN) * t.trek * t.trek) *
      (1 - BOCHT_KRACHT * bocht);
    op = 1;
  }
  t.trek = klem(t.trek + (op ? dt / OPBOUW : -dt / AFBOUW), 0, 1);
  t.v = naar(t.v, wil, tempo * dt);
  if (inp.gas && !vast) t.v -= 9.81 * Math.sin(t.helling || 0) * 0.3 * dt; // bergop kost vaart
  // rupsen: buitenste loopt sneller dan de binnenste
  t.bandL += (t.v + t.draai * RUPS) * dt;
  t.bandR += (t.v - t.draai * RUPS) * dt;
  // koepel en loop draaien naar waar je wijst, zo snel als ze kunnen
  const k0 = t.koepel;
  t.koepel = hoekVan(
    t.koepel +
      klem(
        hoekVan(inp.doelK - t.koepel),
        -s.koepel * RAD * dt,
        s.koepel * RAD * dt,
      ),
  );
  t.loop = klem(
    naar(t.loop, klem(inp.doelL, s.laag * RAD, s.hoog * RAD), 24 * RAD * dt),
    s.laag * RAD,
    s.hoog * RAD,
  );
  // het vizier: meteen wijd als je beweegt, langzaam klein als je stilstaat
  let w = onrust(
    s.onrust,
    t.v * 3.6,
    t.draai / RAD,
    hoekVan(t.koepel - k0) / RAD / Math.max(dt, 1e-4),
  );
  if (t.loopStuk > 0) w = Math.max(w * 2, 2);
  t.wijd +=
    (w - t.wijd) * (1 - Math.exp(-dt / (w > t.wijd ? 0.05 : s.richt / LN6)));
  t.wijd = Math.max(1, t.wijd);
}
/** een schot duwt de tank terug, wipt hem op en zet het vizier wijd */
export function terugslag(t) {
  const zwaar = klem((t.s.kaliber - 75) / 85, 0, 1),
    kick = (8 + 7 * zwaar) * RAD,
    v = 0.3 * (0.7 + 0.6 * zwaar) * 6;
  t.wipV += kick * Math.cos(t.koepel) * 2.2;
  t.rolV += kick * Math.sin(t.koepel) * 2.2;
  t.dx -= Math.cos(t.h + t.koepel) * v;
  t.dz += Math.sin(t.h + t.koepel) * v;
  t.wijd *= t.s.onrust.schot;
}
/** duw die een treffer geeft, in m/s: kaliber, snelheid en gewicht */
export function duw(kaliber, snelheid, ton) {
  const c = klem(kaliber / 105, 0.05, 2.2);
  return Math.min(
    9,
    1.3 *
      (c < 1 ? c ** 3 : c * c) *
      klem(snelheid / 900, 0.3, 2) *
      klem(45 / ton, 0.4, 2.5),
  );
}
