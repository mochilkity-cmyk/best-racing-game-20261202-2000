# Ember Ridge Grand Prix — a racing game

[![best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/mochilkity-cmyk/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/mochilkity-cmyk/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

You are the green car on the grid at Ember Ridge — a ridge road with a
hairpin, an S-curve and one long straight where the brave stay flat. Three
laps against three rivals — Vex, Mara and Juno, each with their own pace —
and the chequered line decides it.

**Ember Ridge Grand Prix** is a complete racing game that runs offline in a
desktop browser from static files. Brake early for the hairpin, carry speed
through the sweepers, and mind the grass: leave the asphalt and the car
drags, hit the wall and it costs you speed and sparks.

## How to play

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Drift — the tail hangs out, the car slides |
| P | Pause · M — sound on/off · R — restart |
| Click | Start the race |

**The race:** a 3-2-1 countdown, then three laps. The lap counter only
moves when you cross the line after every checkpoint, so there is no
shortcutting the ridge. Your position, lap times and best lap stay live on
the screen, and the results table at the finish shows the whole field.

**The field stays close:** the rivals brake for the corners, carry speed
through the sweepers, and gain a little pace when they fall behind — so a
race decided on the last lap is the normal one here.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network request, no library: plain ES modules under
`game/src/`, one file per job — `track.js` builds the loop, `cars.js`
drives it, `rivals.js` thinks, `world.js` keeps the race, `render.js`
paints it, `sound.js` hums the engine. Screenshots in `screenshots/`
are real renders of the game's own code (`?shot=start|play|end&seed=1`).
