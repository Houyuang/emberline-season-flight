# Emberline Season — 12 sorties, 3 aircraft, 12 upgrades, 24 medals, 6 thermals, 1 live rival, 4 jobs per sortie, 6 liveries, 7 named rivals


[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Houyuang/emberline-season-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Houyuang/emberline-season-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

One Baidi/J-35-class stealth fighter (original homage: diamond nose,
DSI intakes, canted twin tails, twin burners) with a matching wingman,
one living valley at dawn — field patchwork, river, road, pine forest,
village chimneys, hangars and a control tower — a 12-sortie season
before the fuel runs thin: each sortie chains a beacon ring, a supply
drop on a stranded camp, a low photo pass by the fire tower, and a
judged landing on the far valley strip, across named places from
Kestrel Valley and Lake Sorrow to the Ember Pass finale, with 3
aircraft, 12 upgrades and 24 medals to earn. Fuel burns with the
square of throttle, hard arrivals bend the
airframe, and a clean landing refuels, repairs and sends you out again
on a shifted route.

Repository: https://github.com/Houyuang/emberline-season-flight

## Run it

```sh
cd game && python3 -m http.server 8000
# then open http://localhost:8000/ in a desktop browser
```

No build step, no network requests: every file the game loads lives
under `game/`. Keyboard and mouse: **W/S** throttle, **A/D** or arrow
keys bank and climb, **Space** drops the crate, **F** takes the photo,
**C** swaps chase and cockpit views, mouse drag steers, **P** pauses,
**R** restarts the sortie.

## How it is built

- `game/src/terrain.js` — the valley heightfield and its landmarks
- `game/src/flight.js` — throttle, bank, stall, fuel, hull, crate physics
- `game/src/missions.js` — the 12-sortie season missions and scoring
- `game/src/scene.js` — a small software 3D renderer on Canvas 2D
- `game/src/aircraft.js` — the stealth fighter (diamond nose, DSI bumps,
  trapezoidal wings, canted twin tails, twin nozzles) and HUD cockpit
- `game/src/hud.js` — lit gauges, compass, mission card, route map
- `game/src/controls.js`, `game/src/sound.js` — input and synthesised audio
- `main.ts` — copies `game/` and `screenshots/` out and writes the
  dossier with the kit's `buildDossier`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>

Built by @KxinHero — follow on X for more one-line experiments.


## Depth layer (v3)
12-sortie season across named places (Kestrel Valley, Lake Sorrow, Gale Saddle...), 3 aircraft x 4 upgrades (12 upgrades) with coin economy, squall-front divert-or-push decision, 6-part damage with paid repair, 24-medal wall. Keys: H hangar, J season, K medals, D/G divert/push, T repair.

## Depth layer (v4)
12-sortie season (glacier mail, canyon slalom, dawn patrol, aurora survey, Ember Pass finale), day/night/weather cycle with aurora and squall rain, season leaderboard + settlement screen (L), flight-school briefing + first-sortie coach (O), synthesised Am-F-C-G music pad under engine/wind, Cadet/Pilot/Ace difficulty (X in hangar: wind/pay/damage scale).

## Differentiators (v5)
AI wingman Pip (visible teal aircraft on your right wing, radio calls, flare-marking dynamic events), seeded dynamic events (wildfire / rescue call / lost hiker, +250–400c inside the window), daily challenge seed (same events/wind for every pilot that day), 6 custom liveries (B in hangar), flight replay with best-moment card, photo mode with rule-of-thirds frame + 4 filters (B in flight, V filter). Extras board: N.

## World + fighter layer (v8)
Environment realism pass: faceted terrain with rock strata, cultivated field patchwork with crop rows, river + valley road ribbons, lake depth bands with foam shore and animated wave arcs, two-tone shadowed pines, pitched-roof cabins with chimneys and smoke, airfield hangars / control tower / fuel tanks / windsock, volumetric drifting clouds with shadowed bellies, parallax ridge silhouettes. Main aircraft is now an original Baidi/J-35-language stealth fighter (researched shapes, not traced): diamond-section nose, DSI intake bumps, blended trapezoidal wings, outward-canted twin tails, all-moving tailplanes, gold-coated canopy, twin nozzles with throttle afterburner; wingman Pip flies the same shape in grey-teal. Hangar fleet renamed Baidi Ember / Yunlong Twin / Lieying Strike stealth types.

## Level / world detail layer (v9)
All 12 sorties now fly differently, not just read differently: each
profile sets its own terrain, rhythm (calm opener -> storm peak ->
crosswind finale), ring geometry, drop-zone radius (165 m opener to
118 m finale), photo distance/altitude thresholds, wind + gust tempo,
visibility (marsh-fog sortie is genuinely foggier, with a wider ring
to compensate), precipitation (squall rain, canyon dust, glacier
snow, fog mist bands) and a par time with pace bonus. Mission card
shows terrain/rhythm/thresholds; season screen lists terrain +
rhythm per sortie. Environment density up: cached denser pine forest,
rock/shrub mid-ground layer, near-field ground micro-facets, cloud
shadows, lake boats/dock/buoys, village water tower, hay bales,
power poles with sagging wires, river bridge, thermal bird flock.
Detail fixes: coach bar clear of the mission card, COMBO popup
separated from score popup, wire sag scaled by distance.

## Surpass layer (v10)
Live rival race: Mara Voss flies your exact sortie route at par pace as a
visible magenta ghost fighter, with a live split timer (seconds ahead /
behind) on the race card — beat her split, not just the clock.
6 named thermal columns (Kestrel, Lake Sorrow, Pinewatch, Camp,
Fire-Tower, Ember Pass) give real free lift up to +9 m/s at the core:
ride a column, throttle back, and the climb costs no fuel. Rising gold
rings and a lift readout mark every column in flight.
