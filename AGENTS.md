# Voor agents

Deze repository is een spel dat in elke stad werkt: Openworld tanks. Gemaakt voor de [Openworld Engine](https://github.com/jwhengeveld/openworld-engine), een open-wereldspel in de browser. Er is geen bouwstap. `ENGINE` hieronder is een kopie van die repository naast deze map:

```
git clone --filter=blob:none https://github.com/jwhengeveld/openworld-engine ../openworld-engine
```

## Wat waar staat

```
pack.json              beschrijving, spellen, wat ze nodig hebben, licentie; de lijst onderaan vult `uitgeven` in
spellen/<id>/spel.js   het spel: start, stop, stap, stand, markers
spellen/<id>/tegel.webp de tegel op het startscherm (640 bij 360)
teksten/               per taal een bestand
```

## Na elke wijziging

```
node ENGINE/tools/compileer.mjs proef .       # speel het pakket op deze computer
node ENGINE/tools/compileer.mjs uitgeven .    # lijst en controlegetallen; zonder dit weigert het spel het pakket
node ENGINE/tools/compileer.mjs nakijken .    # moet "Goed" geven
```

Bekijk in `proef` zelf of het klopt. Zet daar ook een keer de eigen code uit bij Instellingen: het spel moet dan gewoon doorgaan. Hoog bij een uitgave `versie` op in `pack.json`.

## Code

- Invoer alleen uit `openworld` (de vaste ingang), `three` en eigen bestanden met een relatief pad. `openworld/engine/…` mag, maar kan bij een nieuwe versie veranderen; zet dan `engineMax`.
- Eigen bestanden haal je met `bestand('…')`, `bytes('…')` of `lees('…')`. Geen `fetch`, geen `import.meta.url`, geen adressen van buiten.
- Bouw dingen één keer en zet ze aan en uit met `visible`; maak niets nieuws per beeld.
- Teksten staan in `teksten/<taal>.json` en komen via `tekst('sleutel')`.
- Vang je eigen fouten op. Een fout stopt alleen dit pakket, maar de speler ziet het wel.
- Het spel kent geen stad bij naam. Zoek plekken met `nearest(…)` en houd rekening met een kleine plaats.
- Heeft het iets nodig (water, spoor, ov), zet dat bij `nodig` in `pack.json`. Probeer het in minstens een grote stad en in een plaats die live gemaakt is (`?plek=<breedte>,<lengte>`).
- `stop()` ruimt alles op, ook als er geen ronde liep. Sluit een ronde af met `toonUitslag`.

## Grenzen

- Niet pushen, geen repository, onderwerp of release aanmaken zonder dat de maker dat vraagt.
- Geen beelden van Google. Geen foto's, logo's, modellen of geluid van anderen zonder vrije licentie en een regel in `bronvermelding`.
- Verzin geen feiten: vraag het de maker.
- Geen persoonlijke gegevens verzamelen of versturen; geen paden of namen van je eigen computer in bestanden.
- Het spel is ook voor kinderen. Wapens of iets griezeligs? Zet `"volwassen": true` bij dat spel in `pack.json`.
- Teksten gewoon en kort.

## Naslag in de engine

`docs/STADSPAKKET.md` (dit formaat, de ingang, grenzen), `docs/SPELLEN.md` (een spel maken), `docs/ENGINE.md` (haken en `stad.json`).
