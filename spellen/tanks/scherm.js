// Wat je tijdens de strijd ziet: vizier met herlaadring, stand van de ploegen, namen boven de tanks, je eigen tank en berichten.
import * as T from "three";
import { tekst } from "openworld";
import { PLOEG } from "./soorten.js";
import { S } from "./strijd.js";

let el = null,
  q = {},
  labels = [];
const v = new T.Vector3(),
  maak = (t, kl, ouder, x) => {
    const e = document.createElement(t);
    if (kl) e.className = kl;
    if (x != null) e.textContent = x;
    ouder?.append(e);
    return e;
  },
  zet = (e, k, w) => {
    if (e["_" + k] === w) return;
    e["_" + k] = w;
    if (k === "tekst") e.textContent = w;
    else if (k === "kl") e.className = w;
    else if (k === "toon") e.hidden = !w;
    else e.style.setProperty(k, String(w));
  };
const NS = "http://www.w3.org/2000/svg",
  vorm = (t, a, ouder) => {
    const e = document.createElementNS(NS, t);
    for (const k in a) e.setAttribute(k, a[k]);
    ouder?.append(e);
    return e;
  };
const OMTREK = 2 * Math.PI * 46;

export function open() {
  dicht();
  el = maak("div");
  el.id = "tanks-hud";
  const st = maak("div", "t-stand", el);
  q.a = maak("b", "a", st);
  const m = maak("div", "t-midden", st);
  q.vorm = maak("span", "", m);
  q.balkA = maak("i", "ba", m);
  q.balkB = maak("i", "bb", m);
  q.b = maak("b", "b", st);
  // vizier: de kring is waar de kogel terecht kan komen, de ring eromheen vult zich bij het laden
  const viz = vorm("svg", { viewBox: "-100 -100 200 200", class: "vizier" });
  el.append(viz);
  q.viz = viz;
  q.kring = vorm("circle", { r: 30, class: "kring" }, viz);
  q.laadBaan = vorm("circle", { r: 46, class: "baan" }, viz);
  q.laad = vorm(
    "circle",
    {
      r: 46,
      class: "laad",
      "stroke-dasharray": OMTREK,
      transform: "rotate(-90)",
    },
    viz,
  );
  vorm("circle", { r: 2.6, class: "punt" }, viz);
  q.stip = maak("div", "stip", el);
  q.ver = maak("div", "ver", el);
  q.raak = maak("div", "raak", el);
  q.vanaf = maak("div", "vanaf", el);
  maak("i", "", q.vanaf);
  q.tel = maak("div", "tel", el);
  q.uit = maak("div", "uit", el);
  q.log = maak("ul", "log", el);
  q.regel = [0, 1, 2, 3].map(() => {
    const li = maak("li", "", q.log);
    return {
      li,
      a: maak("b", "", li),
      t: maak("span", "", li),
      b: maak("b", "", li),
    };
  });
  const ik = maak("div", "ik", el);
  q.naam = maak("strong", "", ik);
  const b = maak("div", "hp", ik);
  q.hp = maak("i", "", b);
  q.hpT = maak("span", "", b);
  q.kog = maak("div", "kogel", ik);
  q.kogN = maak("b", "", q.kog);
  q.kogU = maak("span", "", q.kog);
  q.stuk = maak("div", "stuk", ik);
  document.getElementById("hud").append(el);
}
export function dicht() {
  el?.remove();
  el = null;
  q = {};
  labels = [];
}
const opBeeld = (p, cam, W, H) => {
  v.copy(p).project(cam);
  return v.z > 1 || v.z < -1
    ? null
    : [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
};
export function teken(cam) {
  if (!el || !S.ik) return;
  const W = innerWidth,
    H = innerHeight,
    t = S.ik,
    s = t.s[t.kogel],
    R = S.richt,
    leeft = !t.uit && S.fase === "spel";
  // stand
  const golven = S.vorm === "golven";
  zet(
    q.a,
    "tekst",
    golven
      ? tekst("hud.levens", { n: Math.max(0, S.levens) })
      : String(Math.floor(S.stand[0])),
  );
  zet(
    q.b,
    "tekst",
    golven
      ? tekst("hud.nog", { n: S.tanks.filter((o) => o.ploeg && !o.uit).length })
      : String(Math.floor(S.stand[1])),
  );
  zet(
    q.vorm,
    "tekst",
    golven
      ? tekst("hud.golf", { n: S.golf || 1 })
      : tekst("hud.tot", { n: S.doel }),
  );
  zet(
    q.balkA,
    "width",
    golven ? "0" : `${((S.stand[0] / S.doel) * 50).toFixed(1)}%`,
  );
  zet(
    q.balkB,
    "width",
    golven ? "0" : `${((S.stand[1] / S.doel) * 50).toFixed(1)}%`,
  );
  // vizier
  const p = leeft && opBeeld(R.punt, cam, W, H);
  zet(q.viz, "display", p ? "block" : "none");
  zet(q.stip, "toon", leeft);
  zet(q.ver, "toon", !!p && S.zoom > 0.5);
  if (p) {
    q.viz.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`;
    const straal = ((2 * R.sigma) / ((cam.fov * Math.PI) / 360)) * (H / 2),
      r = Math.min(95, Math.max(9, straal)),
      l = 1 - Math.min(1, t.laad / t.s.laad);
    q.kring.setAttribute("r", r.toFixed(1));
    const lr = Math.max(30, r + 8);
    q.laad.setAttribute("r", lr.toFixed(1));
    q.laadBaan.setAttribute("r", lr.toFixed(1));
    const O = 2 * Math.PI * lr;
    q.laad.setAttribute("stroke-dasharray", O.toFixed(1));
    q.laad.setAttribute("stroke-dashoffset", (O * (1 - l)).toFixed(1));
    zet(q.viz, "opacity", "1");
    const kl = `vizier ${R.kans} ${l >= 1 ? "vol" : ""}`;
    if (q.vk !== kl) q.viz.setAttribute("class", (q.vk = kl));
    if (S.zoom > 0.5) {
      zet(q.ver, "tekst", `${Math.round(R.ver)} m`);
      q.ver.style.transform = `translate(${(p[0] + 60).toFixed(0)}px,${(p[1] + 34).toFixed(0)}px)`;
    }
  }
  zet(q.raak, "toon", !!S.raak);
  if (S.raak) {
    zet(q.raak, "tekst", S.raak.t);
    zet(q.raak, "kl", "raak" + (S.raak.goed ? " goed" : ""));
  }
  zet(q.vanaf, "toon", !!S.vanaf && leeft);
  if (S.vanaf) {
    cam.getWorldDirection(v);
    const h = Math.atan2(-v.z, v.x);
    q.vanaf.style.transform = `translate(-50%,-50%) rotate(${(h - S.vanaf.h).toFixed(3)}rad)`;
    q.vanaf.style.opacity = Math.min(1, S.vanaf.tijd).toFixed(2);
  }
  zet(q.tel, "toon", S.fase === "aftel");
  if (S.fase === "aftel")
    zet(q.tel, "tekst", String(Math.max(1, Math.ceil(S.t))));
  zet(q.uit, "toon", !!t.uit && S.fase === "spel");
  if (t.uit)
    zet(
      q.uit,
      "tekst",
      golven && S.levens <= 0
        ? tekst("hud.op")
        : tekst("hud.terug", { n: Math.ceil(t.uit) }),
    );
  // berichten
  q.regel.forEach((r, i) => {
    const b = S.bericht[i];
    zet(r.li, "toon", !!b);
    if (!b) return;
    zet(r.li, "kl", b.kl || "");
    zet(r.a, "tekst", b.van || "");
    zet(r.b, "tekst", b.wie || "");
    zet(r.t, "tekst", b.t || tekst("hud.schakelt"));
    if (b.van) {
      zet(r.a, "color", b.vk);
      zet(r.b, "color", b.wk);
    }
  });
  // eigen tank
  zet(
    q.naam,
    "tekst",
    `${tekst("tank." + t.s.id)} ${tekst("hud.snelheid", { n: Math.round(Math.abs(t.v) * 3.6) })}`,
  );
  zet(q.hp, "width", `${((t.hp / t.s.hp) * 100).toFixed(0)}%`);
  zet(q.hp, "background", t.hp / t.s.hp < 0.3 ? "var(--fout)" : "var(--goed)");
  zet(q.hpT, "tekst", `${t.hp}`);
  zet(q.kogN, "tekst", tekst("kogel." + t.kogel));
  zet(q.kogU, "tekst", tekst("kogel.wissel"));
  zet(
    q.stuk,
    "tekst",
    ["rupsStuk", "motorStuk", "loopStuk"]
      .filter((k) => t[k] > 0)
      .map((k) => `${tekst("stuk." + k)} ${Math.ceil(t[k])}`)
      .join("\n"),
  );
  // namen
  const L = S.tanks.filter((o) => o !== t);
  while (labels.length < L.length) {
    const e = maak("div", "lab", el);
    labels.push({
      e,
      n: maak("span", "", e),
      h: maak("i", "", maak("u", "", e)),
    });
  }
  labels.forEach((l, i) => {
    const o = L[i];
    let zie =
      o &&
      !o.uit &&
      (o.ploeg === 0 || o.gezien > 0 || Math.hypot(o.x - t.x, o.z - t.z) < 45);
    let p2 = null;
    if (zie) {
      v.set(o.x, o.y + 3.7 * o.s.maat, o.z);
      p2 = opBeeld(v.clone(), cam, W, H);
      zie = p2 && p2[0] > -40 && p2[0] < W + 40 && p2[1] > 0;
    }
    zet(l.e, "toon", !!zie);
    if (!zie) return;
    l.e.style.transform = `translate(${p2[0].toFixed(1)}px,${p2[1].toFixed(1)}px) translate(-50%,-100%)`;
    zet(l.n, "tekst", o.naam);
    zet(l.h, "width", `${((o.hp / o.s.hp) * 100).toFixed(0)}%`);
    zet(l.h, "background", PLOEG[o.ploeg].css);
  });
}
