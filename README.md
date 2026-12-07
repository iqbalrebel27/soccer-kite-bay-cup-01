# soccer-kite-bay-cup-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/iqbalrebel27/soccer-kite-bay-cup-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/iqbalrebel27/soccer-kite-bay-cup-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Kite Bay Cup — Ember Kites vs Tide Wolves: a complete 5-a-side soccer game in the browser, built for the make.fun "Make the best soccer game" bounty. Five-a-side, one broadcast camera, a 90-minute match in about two real minutes.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080.

## The match

Ember Kites (orange) host the Tide Wolves (teal) at Kite Bay Arena. A full
90-minute match runs in about two real minutes: kick off, build attacks with
passes, shoot, and hear the final whistle — then press R for a rematch.

## Controls

| Key | Action |
| --- | ------ |
| WASD / arrows | Move |
| Z | Pass — hold to aim at a teammate, release to play it |
| X | Shoot — hold to charge the power bar, release to strike |
| Click | Shoot toward the cursor |
| Shift | Sprint (drains stamina) |
| Ctrl / C | Slide tackle |
| P | Pause |
| R | Restart the match |
| Enter | Kick off |

## What is in the game

- A full marked pitch: halfway line, centre circle, penalty boxes, six-yard
  boxes, penalty spots, corner flags — and two goals with nets.
- Two 5-a-side teams with contrasting kits and shirt numbers, a keeper on
  each side who reads shots and dives for the corner.
- Passing with an aim line and through balls, pressing AI, shot power that
  makes the ball climb, sprint stamina, and slide tackles.
- A crowd that fills the stands and jumps to its feet when a goal goes in,
  confetti, a GOAL! banner, and a full-time screen with match stats.
- Synthesised sound — whistle, kicks and crowd noise — made with WebAudio,
  no audio files.

## Files

- `game/src/config.js` — every tunable number of the match
- `game/src/random.js` — the seeded random generator
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — the match: players, ball, clock, AI, goals
- `game/src/render.js` — everything painted on the canvas
- `game/src/audio.js` — synthesised sounds
- `game/src/shots.js` — the four deterministic screenshot scenes
- `game/src/main.js` — boot and the one game loop

## Screenshots

The four scenes in `screenshots/` are real renders of the game's own code,
staged by `game/src/shots.js` through `?shot=cover|shot|goal|fulltime` with a
fixed seed: a match in progress at 67' (2–1), a full-power shot with the
keeper diving, a goal celebration (3–1), and full time (3–2) with stats.

## License

MIT — see LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6CII80&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
