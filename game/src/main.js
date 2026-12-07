// Kite Bay Cup — one clear job: boot the game and run the one loop. Input is
// read every frame, the world advances in fixed 1/60 s steps, and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and full time.
//
// ?seed=N fixes the crowd and the bounces. ?shot=cover|shot|goal|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, ACTION_TACKLE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilotControl, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kite Bay Cup. Ember Kites versus Tide Wolves. Kick off!');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    const s = world.state.score;
    announce(`Full time. Ember Kites ${s.home}, Tide Wolves ${s.away}. Press R for a rematch.`);
  }

  /** Build the control object the world reads, from this frame's input. */
  function readControl() {
    const dir = input.direction();
    const actions = input.takeActions();
    const aim = input.aimPoint();
    return {
      x: dir.x,
      y: dir.y,
      sprint: input.sprinting(),
      passHeld: input.passHeld(),
      passTap: Boolean(actions & ACTION_PASS),
      shootHeld: input.shootHeld(),
      shootTap: Boolean(actions & ACTION_SHOOT),
      tackleTap: Boolean(actions & ACTION_TACKLE),
      aimX: aim ? aim.x : undefined,
      aimY: aim ? aim.y : undefined,
      actions,
    };
  }

  function handleActions(control) {
    const actions = control.actions;
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  // The kick sound fires on passes, shots and traps alike, so throttle it:
  // at most one thump every 120 ms, or a busy midfield sounds like a drum.
  let lastKickAt = 0;
  function playSounds(events) {
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(1);
    }
    if (events & EVENT_KICK) {
      const now = performance.now();
      if (now - lastKickAt > 120) {
        lastKickAt = now;
        audio.kick(0.5);
      }
    }
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_WHISTLE) audio.whistle(3);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const control = readControl();
    handleActions(control);
    if (screen === SCREEN_TITLE) {
      // Attract mode: the two teams play each other behind the title.
      while (accumulator >= STEP) {
        world.step(STEP, autopilotControl(world));
        accumulator -= STEP;
        if (world.state.phase === 'over') world.reset();
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = world.step(STEP, control);
        playSounds(events);
        accumulator -= STEP;
        if (events & EVENT_OVER) {
          endGame();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A small hook for automated playtests (and curious players): the live
  // world and the current screen, read-only from the outside. The hook never
  // changes the game; it only exposes what is already on screen.
  window.__kiteBay = { world, screen: () => screen };

  announce('Kite Bay Cup. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
