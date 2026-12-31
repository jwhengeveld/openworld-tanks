// Tanks: op afstand bestuurde tanks met verfkogels, ploeg tegen ploeg in je eigen stad. Dit bestand is de ingang; de strijd staat in strijd.js.
import { G, tekst, LAAG, beginBij } from "openworld";
import { S, laad, bouw, begin, stop, wissel } from "./strijd.js";
import * as scherm from "./scherm.js";

const keus = (sleutel, std, lijst) => ({
  sleutel,
  naam: tekst("keus." + sleutel),
  std,
  opties: () =>
    lijst.map((w) => ({
      w,
      t: tekst(`${sleutel}.${w}`),
      sub: sleutel === "niveau" ? undefined : tekst(`${sleutel}.${w}.uit`),
    })),
});
export default {
  id: "tanks",
  naam: tekst("naam"),
  desc: tekst("desc"),
  tekening: "M2 16h18l2-3H1zM6 13v-3h8v3M14 11h8M4 19h15",
  vuurknop: true,
  kijkVast: true, // de tank heeft zijn eigen camera
  regels: { autoVast: true, deuren: false, spul: false },
  reizen: tekst("reizen"),
  instellingen: [
    keus("vorm", "ploegen", ["ploegen", "plein", "golven"]),
    keus("tank", "das", ["vos", "das", "beer"]),
    keus("niveau", "gewoon", ["rustig", "gewoon", "pittig"]),
    beginBij("weg"),
  ],
  laad,
  bouw,
  async start(w = {}) {
    scherm.open();
    await begin(w);
  },
  stop() {
    stop();
    scherm.dicht();
  },
  stap(dt, cam) {
    if (S.aan) scherm.teken(cam);
  },
  markers() {
    const m = S.tanks
      .filter((t) => !t.uit && t !== S.ik && (!t.ploeg || t.gezien > 0))
      .map((t) => ({
        x: t.x,
        z: t.z,
        c: t.ploeg ? "#ff8a1f" : "#2f8fff",
        n: t.naam,
      }));
    if (S.plein)
      m.push({
        x: S.plein.x,
        z: S.plein.z,
        c: "#ffffff",
        n: tekst("vorm.plein"),
      });
    return m;
  },
  toetsX: wissel,
  toetsH: wissel,
  hulp: () => [
    [tekst("hulp.rijden"), "WASD"],
    [tekst("hulp.richten"), tekst("hulp.muis")],
    [tekst("hulp.schieten"), "F"],
    [tekst("hulp.zoom"), tekst("hulp.rechts")],
    [tekst("hulp.kogel"), "X"],
    [tekst("hulp.rem"), tekst("hulp.spatie")],
  ],
  keuzes: () => [
    {
      kop: tekst("naam"),
      opties: [
        { t: tekst("hulp.kogel"), f: wissel },
        {
          t: tekst("uit.opnieuw"),
          f: () => begin({ vorm: S.vorm, niveau: S.niveau, tank: S.soort }),
        },
        {
          t: tekst("uit.anders"),
          f: () => G.kiesSpel?.(G.gameMode, () => G.switchMode("vrij")),
        },
      ],
    },
  ],
  muziek() {
    const dichtbij = S.tanks.some((t) => t.ploeg && !t.uit && t.gezien > 0);
    return {
      naam: "jacht",
      lagen: LAAG(
        0.8,
        dichtbij ? 0.8 : 0.2,
        S.doel && Math.max(...S.stand) > S.doel * 0.8 ? 0.8 : 0,
      ),
    };
  },
};
