# Emberline Season Flight — build notes

## Concept and eliminations

Six directions were weighed against the brief's order of criteria:
(1) a complete flight game readable in stills, (2) fun and depth,
(3) feel, (4) look and originality, (5) structure.

1. **Emberline Season Flight (chosen)** — a rescue plane works one
   mountain valley across a 12-sortie season. Every sortie chains
   different flying (ring, parachute drop, photo pass, judged landing)
   and the season wraps it in aircraft, upgrades, weather decisions,
   damage, medals and rivals. Criterion 1 is satisfied in one frame:
   aircraft large, wingman visible, ring ahead, lit gauges, named
   valley. Criterion 2 is where it beats a pure ring-racer (the
   sparring opponent): throttle is a fuel decision, arrivals bend
   named parts, and the front forces a divert-or-push call.
2. Glacier freight hops — white-on-white stills, one repeated landing.
3. Volcano survey — smoke hides the aircraft the judge must see.
4. Harbour patrol — water landings read poorly, boats eat the budget.
5. Night mail only — gauges shine, terrain vanishes.
6. Canyon slalom only — one goal, no fuel, no landing skill. Kept as
   one sortie kind inside the season instead of the whole game.

## Sparring opponent

A polished arcade ring-racer over a low-poly valley. It ties on
criterion 1 and wins raw speed feel, so this build borrows its big
readable ring, generous banking and a camera that rolls only part-way
with the bank — then out-depths it with the season layer.

## Architecture (this build, written fresh in-window)

- `data.js` — all tables: 12 sorties, 3 aircraft × 4 upgrades, 24
  medals, 6 liveries, 6 rivals, 3 difficulties, event pool, seeded RNG.
- `world.js` — sine-layered valley heightfield with flattened strips,
  named landmarks, hour-by-hour sky palette lerped between stops,
  weather grey-out, sun/moon placement.
- `flight.js` — throttle/bank/pitch model: bank makes the turn, pitch
  trades speed for height, fuel ∝ throttle², stall drops the nose,
  per-part damage (engine/wing/tail/gear/propeller) feeds back into
  thrust and control authority, touchdown judged on sink, sideways
  speed, bank and surface, with named crash causes.
- `career.js` — coins, ownership, upgrades, medal awards, rival
  leaderboard (deterministic pace slices), season settlement verdict,
  daily challenge seed, guarded localStorage save.
- `fx.js` — particles, popups, trauma shake, flash, speed streaks,
  stall vignette, combo chain (+25% per link, miss breaks it).
- `audio.js` — synthesised engine (throttle pitch), wind (airspeed),
  Am–F–C–G pad with night/storm mood gain, combo pitch-ladder chimes.
- `render.js` — painterly pseudo-3D: sky, stars, aurora, sun/moon,
  three ridge layers, valley floor with river, pines and field
  stripes, projected landmarks/objectives/events/crate, rain and snow,
  the player's aircraft and Pip drawn from behind-above with rescue
  crosses, canopy glass, struts, gear spats, prop blur, nav lights.
- `hud.js` — lit needle gauges with glass glints, compass ribbon,
  mission card, purse, route strip, Pip radio line, coach bar, and the
  hangar / season / medals / board / school / extras / front-choice /
  photo-frame panels.
- `main.js` — loop, input (keys + mouse drag), objective chain per
  sortie kind, weather-front decision, dynamic events with timed
  windows, Pip station-keeping, replay recording/playback, photo mode,
  screenshot staging hooks (`?shot=…`).

## Verification

- `node --check` passes on all nine `game/src/*.js` modules.
- Headless Node logic tests against the shipped modules: 12 sorties,
  3 aircraft × 4 upgrades, 24 medals, 6 liveries, 3 difficulties;
  a bot takeoff rotates, climbs past 60 m; crate drops and lands under
  its parachute; combo arithmetic 300 then 625 (+25%), miss resets;
  hangar purchase + upgrade, 7-row leaderboard, deterministic daily
  seed, per-part repair cost and full restoration. All pass.
- Screenshots are real headless-Chrome renders of this code at
  1280×720 via `?shot=cover|season|hangar|extras` staging hooks
  (frozen flight state, real draw path), whole-frame eyeballed:
  cover shows aircraft, Pip, ring, gauges, compass, mission card and
  route strip with nothing clipped; season/hangar/extras panels sit
  clean over the valley. Each JPEG ≤ 262144 bytes.
- `MAKEFUN_OUTPUT_DIR=/tmp/ember-out node main.ts` copies `game/` and
  `screenshots/` and writes a 661240-byte `dossier.json`
  (schema/cover/images/text) with no errors.

## Bugs found by rendering, and their fixes

1. Front/storm sorties rendered a blank canvas: the sky palette lerps
   hex stops into `rgb()` strings, then the weather grey-out lerped
   those strings as if they were hex, producing `rgb(NaN,…)`; feeding
   that to `createLinearGradient` throws. `hexLerp` now parses both
   spellings. Lesson: any colour helper must accept its own output.
2. Fuel burn was tuned by feel and emptied the tank in 37 s at full
   throttle — the logic bot caught it. Now ~2.5 min full, 4+ min cruise.
3. Screenshot staging originally let the flight keep stepping under
   virtual time, so frames drifted and Pip crossed the ring. Staged
   shots now freeze the flight state while keeping the real draw path.
4. Paper panels initially drew over the live HUD and the cockpit
   frame; HUD, aircraft and landmark labels now yield to panel screens,
   so no frame has competing layers.
