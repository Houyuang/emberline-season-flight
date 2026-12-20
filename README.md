# Emberline Season Flight — a 12-sortie rescue season in one valley

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Houyuang/emberline-season-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Houyuang/emberline-season-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Repository: https://github.com/Houyuang/emberline-season-flight

You fly the valley's rescue plane through a full season: twelve sorties
from first light to the aurora survey, each chaining a beacon ring, a
parachute supply drop, a low photo pass and a judged landing. Fuel
burns with the square of throttle, hard arrivals bend named parts of
the airframe, and your wingman Pip — visible off your right wing —
calls the jobs, marks dynamic events with a flare, and watches your
call when a weather front blocks the valley: divert around it for
safety, or push through for full pay and hail damage.

## The season around the flying

- **12 sorties** across named places (Kestrel Valley, Lake Sorrow, Gale
  Saddle, Whitefall Glacier, Ember Pass), each with its own hour,
  weather and pay; day/night cycle with dawn, dusk, stars, moon and
  aurora, plus breeze, squall fronts, storm rain and snow.
- **3 aircraft × 4 upgrades** (Sparrow STOL, Kestrel Tourer, Emberline
  Racer) bought with sortie coins in the hangar, plus **6 liveries**.
- **Per-part damage** (engine, both wings, tail, gear, propeller) that
  changes handling and carries between sorties until you pay for repair.
- **24 medals**, a **leaderboard** against six named rivals with a
  season settlement screen, and **three difficulties** (Cadet / Pilot /
  Ace) scaling wind, pay and damage.
- **Dynamic events** (wildfire, rescue call, lost hiker, tailwind)
  inside a timed window, a **seeded daily challenge** — same wind and
  event for every pilot that day — **flight replay** with a best-moment
  card, and **photo mode** with rule-of-thirds frame and four filters.
- **Feel**: combo chain (+25% per link, pitch-ladder chimes), particle
  bursts, trauma screen shake, speed streaks, stall buffet, and a
  synthesised Am–F–C–G music pad under engine and wind, mood-mixed for
  night and storm. Flight school briefing and first-sortie coach included.

## Run it

```sh
cd game && python3 -m http.server 8000
# then open http://localhost:8000/ in a desktop browser
```

No build step, no network requests: everything loads from `game/`.
**W/S** throttle, **A/D** or arrows bank and pitch, **Space** drop,
**F** photo, **D/G** divert-or-push at a front, **H** hangar, **J**
season, **K** medals, **L** leaderboard, **O** flight school, **N**
extras (daily / replay / photo / damage), **B** photo mode (livery in
hangar), **V** filter, **C** cockpit, **P** pause, **R** refly, **M**
mute. Mouse drag also steers.

## How it is built

One job per file under `game/src/`: `data.js` (season tables),
`world.js` (valley heightfield and sky), `flight.js` (the aeroplane
model), `career.js` (coins, hangar, medals, board, daily seed),
`fx.js` (particles, shake, combo), `audio.js` (synthesised engine,
wind and music), `render.js` (painterly pseudo-3D valley, your plane
and Pip), `hud.js` (gauges and paper screens), `main.js` (loop, jobs,
events, replay, photo). `main.ts` copies `game/` and `screenshots/`
out and writes `dossier.json` via the kit's `buildDossier`;
`vendor/makefun-game.ts` is the kit starter unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>

Built by @KxinHero — follow on X for more one-line experiments.
