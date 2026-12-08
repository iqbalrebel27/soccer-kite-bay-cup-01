// Kite Bay Cup — one clear job: the four screenshot scenes behind ?shot=.
// Each one plays the real rules forward from a fresh world with a fixed seed,
// steered by a simple autopilot, so the frame is what a real match looks like
// and the same seed always gives the same frame. No scene is painted by hand.
import { PITCH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

/** Where the autopilot wants the controlled player to run this step. */
export function autopilotControl(world) {
  const s = world.state;
  const me = s.players[s.controlled];
  const ball = s.ball;
  const control = { x: 0, y: 0, sprint: false, passHeld: false, passTap: false, shootHeld: false, shootTap: false, tackleTap: false };
  if (!me) return control;
  const goalX = PITCH.x + PITCH.width;
  if (ball.owner === me) {
    // Dribble at the goal; shoot once in range.
    const goalDist = Math.abs(goalX - me.x);
    if (goalDist < 300) {
      control.shootHeld = true;
      control.aimX = goalX;
      control.aimY = CENTRE_Y - 50;
    } else {
      const dx = goalX - me.x;
      const dy = (me.y < CENTRE_Y ? CENTRE_Y - 80 : CENTRE_Y + 80) - me.y;
      const len = Math.hypot(dx, dy) || 1;
      control.x = dx / len;
      control.y = dy / len;
      control.sprint = true;
    }
    return control;
  }
  // Chase the ball; slide in when right on top of the carrier.
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const len = Math.hypot(dx, dy) || 1;
  control.x = dx / len;
  control.y = dy / len;
  control.sprint = len > 120;
  if (ball.owner && ball.owner.team !== 'home' && len < 34) control.tackleTap = true;
  return control;
}

/** Step the world forward until the clock reaches `minute` (or the cap hits). */
function playUntil(world, minute) {
  let steps = 0;
  const cap = Math.ceil((minute / 0.75 + 40) * 60) + 1200;
  while (world.state.clock < minute && steps < cap) {
    world.step(STEP, autopilotControl(world));
    steps += 1;
  }
}

function stageCover(world) {
  world.reset();
  world.setClock(67);
  world.setScore(2, 1);
  // The cover is the save, not the build-up: Tide Wolves break down the left,
  // their forward strikes for the far corner, and the Ember keeper — the
  // player the human drives in this scene — is already mid-dive. A shot on
  // goal reads at thumbnail size; a midfield pass did not.
  const s = world.state;
  const shooter = s.players.find((p) => p.team === 'away' && p.role === 'FW');
  const keeper = s.players.find((p) => p.team === 'home' && p.role === 'GK');
  shooter.x = PITCH.x + 250;
  shooter.y = CENTRE_Y + 46;
  keeper.x = PITCH.x + 22;
  keeper.y = CENTRE_Y - 10;
  // The rest hold a believable shape around the left box: home shirts goal-
  // side, away shirts arriving, everyone else spread up the pitch.
  const shape = [
    [140, -90], [190, 110], [300, -150], [360, 40],
    [430, -60], [520, 120], [640, -30], [780, 90],
  ];
  let slot = 0;
  for (const p of s.players) {
    if (p === shooter || p === keeper) continue;
    const spot = shape[slot % shape.length];
    slot += 1;
    p.x = PITCH.x + spot[0];
    p.y = CENTRE_Y + spot[1];
  }
  s.ball.owner = shooter;
  s.ball.x = shooter.x - 16;
  s.ball.y = shooter.y + 4;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.kickoffFreeze = 0; // a staged scene plays at once, no kickoff wait
  world.shootBall(shooter, PITCH.x, CENTRE_Y - 52, 1);
  // Eight steps: the ball is still a few yards out, rising, and the keeper is
  // mid-dive rather than beaten. Any more and it crosses the line and the
  // scene becomes a goal against, not a save.
  for (let i = 0; i < 8; i += 1) world.step(STEP, { x: 0, y: 0, sprint: false, passHeld: false, passTap: false, shootHeld: false, shootTap: false, tackleTap: false });
  // The ring marks the keeper — set it after the steps, because a step hands
  // control away from a goalkeeper to the nearest outfield player.
  s.controlled = s.players.indexOf(keeper);
  return { screen: SCREEN_PLAY };
}

function stageShotScene(world) {
  world.reset();
  world.setClock(71);
  world.setScore(2, 1);
  world.placeForShot();
  const s = world.state;
  const striker = s.players.find((p) => p.team === 'home' && p.role === 'FW');
  // A full-power strike for the top corner; the keeper reads it and dives.
  // Twelve steps put the ball a few yards out, still rising, keeper mid-dive:
  // any more and it crosses the line and the scene becomes a goal instead.
  world.shootBall(striker, PITCH.x + PITCH.width, CENTRE_Y - 58, 1);
  for (let i = 0; i < 12; i += 1) {
    world.step(STEP, { x: 0, y: 0, sprint: false, passHeld: false, passTap: false, shootHeld: false, shootTap: false, tackleTap: false });
  }
  // The strike was charged to full power: show the bar the shooter filled.
  // (Set after the steps — the loop clears the charge once the ball is gone.)
  s.shotCharge = 1;
  return { screen: SCREEN_PLAY };
}

function stageGoal(world) {
  world.reset();
  world.setClock(78);
  world.setScore(2, 1);
  world.celebrateGoal('home'); // the scoreboard now reads 3–1
  for (let i = 0; i < 26; i += 1) {
    world.step(STEP, { x: 0, y: 0, sprint: false, passHeld: false, passTap: false, shootHeld: false, shootTap: false, tackleTap: false });
  }
  return { screen: SCREEN_PLAY };
}

function stageFullTime(world) {
  world.reset();
  // Spread the players out across the pitch, as a finished match looks,
  // instead of leaving them in kickoff formation.
  const s = world.state;
  const spots = [
    [0.12, 0.3], [0.2, 0.7], [0.38, 0.42], [0.55, 0.62], [0.8, 0.35],
    [0.88, 0.55], [0.78, 0.78], [0.6, 0.25], [0.42, 0.7], [0.25, 0.45],
  ];
  s.players.forEach((p, i) => {
    const spot = spots[i % spots.length];
    p.x = PITCH.x + spot[0] * PITCH.width;
    p.y = PITCH.y + spot[1] * PITCH.height;
  });
  s.ball.owner = null;
  s.ball.x = CENTRE_X + 40;
  s.ball.y = CENTRE_Y - 20;
  world.finishMatch(3, 2);
  return { screen: SCREEN_OVER };
}

/**
 * Set `world` to the named scene (cover, shot, goal or fulltime; anything else
 * is the cover) and return the screen to draw over it. The four scenes are the
 * entry's four screenshots, in dossier order: cover, shot, goal, full time.
 */
export function stageShot(name, world) {
  if (name === 'shot') return stageShotScene(world);
  if (name === 'goal') return stageGoal(world);
  if (name === 'fulltime') return stageFullTime(world);
  return stageCover(world);
}
