// Kogels in de lucht: vlucht, kracht op afstand, hoogte geven en spreiding.
// Naar src/sim/ballistics.ts en src/sim/movementDispersion.ts van Claude of Tanks, Copyright (c) 2026 Kevin B. Liu, MIT (LICENTIE-claude-of-tanks.txt).
// Omgezet van TypeScript; de rekenfuncties voor spelen via het net zijn vervangen door die van JavaScript zelf.
import { Vector3 } from "three";

const G = 9.81,
  hulp = new Vector3(),
  rechts = new Vector3(),
  op = new Vector3();

/** valversnelling van deze kogel in m/s² */
export const zwaarte = (s) =>
  G * (Number.isFinite(s?.valt) ? Math.max(0, s.valt) : 1);

/** Welke kant moet de loop op om `doel` te raken? De lage boog. `uit` krijgt de richting; false als er geen richting is */
export function richtBoog(uit, mond, doel, kogel) {
  uit.copy(doel).sub(mond);
  if (uit.lengthSq() <= 1e-9) return false;
  uit.normalize();
  const g = zwaarte(kogel),
    v = kogel?.snelheid || 0;
  if (!(g > 0) || !(v > 0)) return true;
  const dx = doel.x - mond.x,
    dy = doel.y - mond.y,
    dz = doel.z - mond.z,
    ver = Math.hypot(dx, dz);
  if (ver <= 1e-6) return true;
  const v2 = v * v,
    D = v2 * v2 - g * (g * ver * ver + 2 * dy * v2);
  if (D < 0) return true; // te ver: dan maar rechtuit
  const tan = (g * ver * ver + 2 * dy * v2) / (ver * (v2 + Math.sqrt(D))),
    cos = 1 / Math.sqrt(1 + tan * tan);
  uit.set((dx / ver) * cos, tan * cos, (dz / ver) * cos);
  return true;
}

/** één stap van een kogel { pos, vorige, v, afstand, tijd, kogel } */
export function stapKogel(k, dt) {
  const g = zwaarte(k.kogel);
  k.vorige.copy(k.pos);
  k.pos.addScaledVector(k.v, dt);
  k.pos.y -= 0.5 * g * dt * dt;
  k.afstand += k.pos.distanceTo(k.vorige);
  k.v.y -= g * dt;
  k.tijd += dt;
}

/** doorslag in mm op een afstand: recht tussen de waarde op 100 m en die op 1000 m */
export function doorslagOp(kogel, m) {
  const f = Math.min(1, Math.max(0, (m - 100) / 900));
  return kogel.door100 + (kogel.door1000 - kogel.door100) * f;
}

/** duwt richting `d` een beetje opzij, nooit verder dan de cirkel in beeld (twee keer sigma) */
export function spreid(d, sigma, rng = Math.random) {
  if (!(sigma > 0)) return;
  const r = Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-12))),
    a = 2 * Math.PI * rng();
  let x = r * Math.cos(a),
    y = r * Math.sin(a);
  if (x * x + y * y > 4) {
    const rr = 2 * Math.sqrt(rng()),
      th = 2 * Math.PI * rng();
    x = rr * Math.cos(th);
    y = rr * Math.sin(th);
  }
  hulp.set(0, 1, 0);
  if (Math.abs(d.y) > 0.99) hulp.set(1, 0, 0);
  rechts.crossVectors(d, hulp).normalize();
  op.crossVectors(rechts, d).normalize();
  d.addScaledVector(rechts, Math.tan(x * sigma))
    .addScaledVector(op, Math.tan(y * sigma))
    .normalize();
}

/** hoeveel wijder het vizier staat door rijden (km/u), draaien en de koepel draaien (graden per tel) */
export const onrust = (s, kmh, romp, koepel) =>
  Math.sqrt(
    1 +
      (s.rijden * kmh) ** 2 +
      (s.draaien * romp) ** 2 +
      (s.koepel * koepel) ** 2,
  );
