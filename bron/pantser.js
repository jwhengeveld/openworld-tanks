// Pantser: schuin is dikker, te schuin ketst af, en een groot kaliber trekt zich van dun staal niets aan.
// Naar src/sim/damage.ts en src/sim/penVerdict.ts van Claude of Tanks, Copyright (c) 2026 Kevin B. Liu, MIT (LICENTIE-claude-of-tanks.txt).
const RAD = Math.PI / 180;
/** hoe een soort kogel zich gedraagt. recht: zoveel graden draait hij bij, ketst: vanaf deze hoek ketst hij af, macht: hoe zwaar schuin staal telt */
export const GEDRAG = {
  bal: { recht: 5, ketst: 70, macht: 1.4 },
  bom: { recht: 0, ketst: Infinity, macht: 1, ploft: true },
};
const GEEN_KETS = 3,
  EXTRA_RECHT = 2;

/** zo dik is de plaat voor deze kogel onder deze hoek (graden vanaf loodrecht) */
export function dikte(kogel, mm, hoek) {
  const g = GEDRAG[kogel.soort];
  let recht = g.recht;
  if (mm > 0 && kogel.kaliber >= EXTRA_RECHT * mm)
    recht *= 1.4 * (kogel.kaliber / mm);
  const a = Math.min(Math.max(0, hoek - recht), 89);
  return mm / Math.cos(a * RAD) ** g.macht;
}
export const ketstAf = (kogel, mm, hoek) => {
  const g = GEDRAG[kogel.soort];
  return !g.ploft && kogel.kaliber < GEEN_KETS * mm && hoek > g.ketst;
};
/** een worp van 25 procent eronder tot 25 procent erboven */
export const worp = (n, rng = Math.random) => n * (0.75 + rng() * 0.5);

/** wat een kogel met `door` mm doorslag doet: 'kets', 'dicht' of 'door' */
export function inslag(kogel, door, mm, hoek) {
  if (ketstAf(kogel, mm, hoek)) return "kets";
  return door >= dikte(kogel, mm, hoek) ? "door" : "dicht";
}
/** kleur van het vizier: 'ja' gaat erdoor, 'misschien', of 'nee' */
export function kans(kogel, door, mm, hoek) {
  if (ketstAf(kogel, mm, hoek)) return "nee";
  const r = door / dikte(kogel, mm, hoek);
  return r >= 1.15 ? "ja" : r >= 0.85 ? "misschien" : "nee";
}
/** straal van een plof in meters */
export const plofStraal = (kaliber) =>
  Math.min(8, Math.max(1, 0.66 * (kaliber / 30) ** 1.3));
