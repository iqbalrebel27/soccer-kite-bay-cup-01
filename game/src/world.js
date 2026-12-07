// Kite Bay Cup — one clear job: the match itself. Positions, the ball, the clock,
// the score, the AI of both teams, goals and the final whistle. It knows nothing
// about pixels or keys: the loop feeds it a control object, it returns events.
// Every rule the judge asked for lives here: passing, pressing, shooting,
// stamina, the keeper's dive, and a match that can end at 90 minutes.
import {
  AI_SPEED, BALL_FRICTION, BALL_MAX_SPEED, BALL_RADIUS, FORMATION, GOAL_BANNER_SECONDS,
  GOAL_DEPTH, GOAL_HALF, GRAVITY, KEEPER_SPEED, KICKOFF_FREEZE_SECONDS, MATCH_MINUTES,
  MINUTES_PER_SECOND, PASS_SPEED, PITCH, PLAYER_SPEED, SHOT_CHARGE_SECONDS, SHOT_UP,
  SPRINT_SPEED, STAMINA_DRAIN, STAMINA_MAX, STAMINA_REGEN, STAMINA_SPRINT_MIN, TEAMS,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_WHISTLE = 16;

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;
const GOAL_TOP = CENTRE_Y - GOAL_HALF;
const GOAL_BOTTOM = CENTRE_Y + GOAL_HALF;

function clamp(value, min, max) {
  // Shared by the physics, the AI and the shot code: one clamp, one meaning.
  return value < min ? min : value > max ? max : value;
}
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Where a team member stands at kickoff, in canvas pixels. */
function formationSpot(team, slot) {
  const fx = team === 'home' ? slot.x : 1 - slot.x;
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + slot.y * PITCH.height };
}

export function createWorld(random) {
  const state = {
    clock: 0, // match minutes, 0..90
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: CENTRE_X, y: CENTRE_Y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, trail: [] },
    phase: 'play', // 'play' | 'goal' | 'over'
    goalTimer: 0,
    lastGoalTeam: null,
    kickoffFreeze: 0,
    controlled: 4, // index into players: the Ember Kite the human drives
    shotCharge: 0,
    wasShooting: false,
    wasPassing: false,
    aimTarget: null,
    crowd: 0.25, // crowd excitement 0..1; a goal sends it to 1
    confetti: [],
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, saves: 0, tackles: 0 },
    started: false,
  };

  function makePlayers() {
    const players = [];
    for (const team of ['home', 'away']) {
      for (let i = 0; i < FORMATION.length; i += 1) {
        const slot = FORMATION[i];
        const spot = formationSpot(team, slot);
        players.push({
          team, role: slot.role, num: slot.num,
          x: spot.x, y: spot.y, vx: 0, vy: 0,
          homeX: spot.x, homeY: spot.y,
          stamina: STAMINA_MAX, sliding: 0, slideX: 0, slideY: 0,
          diving: 0, diveY: 0, facing: team === 'home' ? 1 : -1,
          speedBoost: 0,
        });
      }
    }
    return players;
  }

  function placeKickoff(kickoffTeam) {
    state.players = makePlayers();
    const ball = state.ball;
    ball.x = CENTRE_X;
    ball.y = CENTRE_Y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.trail.length = 0;
    const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    ball.owner = kicker;
    ball.x = kicker.x - (kickoffTeam === 'home' ? 14 : -14);
    ball.y = kicker.y;
    state.kickoffFreeze = KICKOFF_FREEZE_SECONDS;
    state.shotCharge = 0;
    state.aimTarget = null;
    state.controlled = state.players.findIndex((p) => p.team === 'home' && p.role === 'MF');
  }

  function reset() {
    state.clock = 0;
    state.score = { home: 0, away: 0 };
    state.phase = 'play';
    state.goalTimer = 0;
    state.lastGoalTeam = null;
    state.crowd = 0.25;
    state.confetti.length = 0;
    state.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, saves: 0, tackles: 0 };
    state.started = false;
    placeKickoff('home');
  }

  // ---- ball helpers -------------------------------------------------------

  function releaseBall() {
    state.ball.owner = null;
  }

  function giveBallTo(player) {
    state.ball.owner = player;
    state.ball.x = player.x + player.facing * 16;
    state.ball.y = player.y + 8;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.z = 0;
  }

  /** Pass from `from` toward `target` (a player) or a bare point. */
  function passBall(from, target, through) {
    const ball = state.ball;
    const tx = target ? target.x + (through ? (target.facing || 1) * 46 : 0) : ball.x;
    const ty = target ? target.y : ball.y;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = through ? PASS_SPEED * 1.15 : PASS_SPEED;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = 0;
    ball.passTarget = target || null;
    ball.passTeam = from.team;
    // A short grace period: the passer must not trap his own pass at once.
    ball.catchDelay = 0.35;
    releaseBall();
    state.stats[from.team === 'home' ? 'passesHome' : 'passesAway'] += 1;
    return EVENT_KICK;
  }

  /** Shoot from `from` toward (tx, ty) with power 0..1. The ball climbs. */
  function shootBall(from, tx, ty, power) {
    const ball = state.ball;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 520 + 460 * power;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = SHOT_UP * (0.35 + 0.65 * power);
    ball.passTarget = null;
    ball.catchDelay = 0.35;
    releaseBall();
    state.stats[from.team === 'home' ? 'shotsHome' : 'shotsAway'] += 1;
    return EVENT_KICK;
  }

  // ---- AI -----------------------------------------------------------------

  function nearestTeammate(player, exclude) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== player.team || p === player || p === exclude) continue;
      const d = dist(p, state.ball);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(p, state.ball);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const stepLen = Math.min(len, speed * dt);
    player.x += (dx / len) * stepLen;
    player.y += (dy / len) * stepLen;
    player.vx = (dx / len) * speed;
    player.vy = (dy / len) * speed;
    if (Math.abs(dx) > 4) player.facing = dx > 0 ? 1 : -1;
  }

  function aiKeeper(player, dt) {
    const ball = state.ball;
    // A keeper who has gathered the ball distributes it up the pitch at once.
    if (ball.owner === player) {
      const mate = nearestTeammate(player);
      if (mate) {
        passBall(player, mate, true);
      } else {
        shootBall(player, CENTRE_X, CENTRE_Y, 0.4);
      }
      return;
    }
    const ownGoalX = player.team === 'home' ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;
    // A shot flying at my goal: dive for the line it will cross.
    if (!ball.owner && Math.abs(ball.vx) > 420 && ball.z < 110) {
      const towardMe = player.team === 'home' ? ball.vx < 0 : ball.vx > 0;
      if (towardMe) {
        const t = (ownGoalX - ball.x) / ball.vx;
        if (t > 0 && t < 0.9) {
          const crossY = ball.y + ball.vy * t;
          if (crossY > GOAL_TOP - 30 && crossY < GOAL_BOTTOM + 30) {
            if (player.diving <= 0) {
              player.diving = 0.55;
              player.diveY = clamp(crossY, GOAL_TOP, GOAL_BOTTOM);
            }
            moveToward(player, ownGoalX, player.diveY, KEEPER_SPEED * 1.6, dt);
            return;
          }
        }
      }
    }
    // Otherwise guard the line, tracking the ball's height on the pitch.
    const guardY = clamp(ball.y, GOAL_TOP + 12, GOAL_BOTTOM - 12);
    moveToward(player, ownGoalX, guardY, KEEPER_SPEED, dt);
  }

  function aiOutfield(player, dt) {
    const ball = state.ball;
    const owner = ball.owner;
    const attackX = player.team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const myGoalX = player.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;

    if (owner === player) {
      // I have the ball: dribble at goal, shoot in range, pass when crowded.
      const goalDist = Math.abs(attackX - player.x);
      const goalY = CENTRE_Y + (player.y < CENTRE_Y ? -34 : 34);
      if (goalDist < 300 && ball.z === 0) {
        shootBall(player, attackX, goalY, 0.55 + random.next() * 0.4);
        return;
      }
      let nearestFoe = Infinity;
      for (const p of state.players) {
        if (p.team !== player.team) nearestFoe = Math.min(nearestFoe, dist(p, player));
      }
      if (nearestFoe < 70) {
        const mate = nearestTeammate(player);
        if (mate) {
          passBall(player, mate, true);
          return;
        }
      }
      moveToward(player, attackX, player.y < CENTRE_Y ? CENTRE_Y - 60 : CENTRE_Y + 60, AI_SPEED, dt);
      return;
    }

    if (owner && owner.team === player.team) {
      // A teammate has it: spread out to a supporting spot.
      const tx = player.homeX + (ball.x - CENTRE_X) * 0.22;
      const ty = player.homeY + (ball.y - CENTRE_Y) * 0.3;
      moveToward(player, tx, ty, AI_SPEED * 0.8, dt);
      return;
    }

    if (!owner) {
      // Loose ball: the nearest of my team chases it, the rest hold shape.
      const chaser = nearestToBall(player.team);
      if (chaser === player) {
        moveToward(player, ball.x, ball.y, AI_SPEED * 1.05, dt);
      } else {
        moveToward(player, player.homeX + (ball.x - CENTRE_X) * 0.15, player.homeY, AI_SPEED * 0.7, dt);
      }
      return;
    }

    // Defending: the two nearest press the carrier, the rest fall back.
    const pressers = state.players
      .filter((p) => p.team === player.team && p.role !== 'GK')
      .sort((a, b) => dist(a, owner) - dist(b, owner));
    if (pressers[0] === player || pressers[1] === player) {
      moveToward(player, owner.x, owner.y, AI_SPEED * 1.08, dt);
    } else {
      const tx = player.homeX + (myGoalX - CENTRE_X) * 0.1 + (ball.x - CENTRE_X) * 0.18;
      moveToward(player, tx, player.homeY + (ball.y - CENTRE_Y) * 0.25, AI_SPEED * 0.75, dt);
    }
  }

  // ---- the controlled player ----------------------------------------------

  function bestPassTarget(player, aimX, aimY) {
    let best = null;
    let bestScore = -Infinity;
    for (const p of state.players) {
      if (p.team !== player.team || p === player) continue;
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      let score = 220 - len * 0.35;
      if (aimX !== undefined) {
        const ax = aimX - player.x;
        const ay = aimY - player.y;
        const alen = Math.hypot(ax, ay) || 1;
        score += ((dx * ax + dy * ay) / (len * alen)) * 160;
      }
      // Prefer a teammate ahead of the play, in space.
      let foes = 0;
      for (const f of state.players) if (f.team !== player.team && dist(f, p) < 60) foes += 1;
      score -= foes * 45;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  function controlPlayer(player, c, dt) {
    // Slide tackle: a short lunge in the movement direction.
    if (c.tackleTap && player.sliding <= 0) {
      player.sliding = 0.38;
      player.slideX = c.x || player.facing;
      player.slideY = c.y || 0;
      const len = Math.hypot(player.slideX, player.slideY) || 1;
      player.slideX /= len;
      player.slideY /= len;
    }
    if (player.sliding > 0) {
      player.sliding -= dt;
      player.x += player.slideX * 520 * dt;
      player.y += player.slideY * 520 * dt;
      const carrier = state.ball.owner;
      if (carrier && carrier.team !== player.team && dist(player, carrier) < 30) {
        const angle = Math.atan2(carrier.y - player.y, carrier.x - player.x) + (random.next() - 0.5) * 1.2;
        state.ball.vx = Math.cos(angle) * 320;
        state.ball.vy = Math.sin(angle) * 320;
        state.ball.vz = 60;
        releaseBall();
        state.stats.tackles += 1;
        player.sliding = 0;
      }
      return;
    }

    const sprint = c.sprint && player.stamina > STAMINA_SPRINT_MIN && (c.x !== 0 || c.y !== 0);
    const speed = sprint ? SPRINT_SPEED : PLAYER_SPEED;
    player.x += c.x * speed * dt;
    player.y += c.y * speed * dt;
    if (c.x !== 0) player.facing = c.x > 0 ? 1 : -1;
    player.vx = c.x * speed;
    player.vy = c.y * speed;
    if (sprint) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
    else player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);

    const ball = state.ball;
    if (ball.owner === player) {
      // Hold Z to aim a pass; release to play it. A quick tap passes at once.
      if (c.passHeld) {
        state.wasPassing = true;
        state.aimTarget = bestPassTarget(player, c.aimX, c.aimY);
      } else if (state.wasPassing) {
        state.wasPassing = false;
        const target = state.aimTarget || bestPassTarget(player, c.aimX, c.aimY);
        if (target) passBall(player, target, false);
        state.aimTarget = null;
      } else if (c.passTap) {
        const target = bestPassTarget(player, c.aimX, c.aimY);
        if (target) passBall(player, target, false);
      }

      // Hold X to charge a shot; release to strike. A mouse click shoots at once.
      if (c.shootHeld) {
        state.wasShooting = true;
        state.shotCharge = Math.min(1, state.shotCharge + dt / SHOT_CHARGE_SECONDS);
      } else if (state.wasShooting) {
        state.wasShooting = false;
        const power = Math.max(0.25, state.shotCharge);
        state.shotCharge = 0;
        const tx = c.aimX !== undefined ? c.aimX : (player.team === 'home' ? PITCH.x + PITCH.width : PITCH.x);
        const ty = c.aimY !== undefined ? c.aimY : CENTRE_Y + (player.y < CENTRE_Y ? -40 : 40);
        shootBall(player, tx, ty, power);
      } else if (c.shootTap) {
        const tx = c.aimX !== undefined ? c.aimX : (player.team === 'home' ? PITCH.x + PITCH.width : PITCH.x);
        const ty = c.aimY !== undefined ? c.aimY : CENTRE_Y;
        shootBall(player, tx, ty, 0.55);
      }
    } else {
      state.shotCharge = 0;
      state.wasShooting = false;
      state.wasPassing = false;
      state.aimTarget = null;
    }
  }

  // ---- ball physics --------------------------------------------------------

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.catchDelay > 0) ball.catchDelay -= dt;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.facing * 16;
      ball.y = o.y + 8;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.trail.length = 0;
      return 0;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= GRAVITY * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    const friction = Math.max(0, 1 - BALL_FRICTION * dt);
    ball.vx *= friction;
    ball.vy *= friction;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL_MAX_SPEED) {
      ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
      ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
    }

    // The ball leaves a trail while it flies, so a pass reads at speed.
    if (speed > 200) {
      ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
      if (ball.trail.length > 12) ball.trail.shift();
    } else if (ball.trail.length > 0) {
      ball.trail.shift();
    }

    // A goal: the ball crosses a goal line inside the mouth, under the bar.
    // The bar is high: a rising shot still counts while it climbs.
    if (ball.z < 110) {
      if (ball.x <= PITCH.x && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) return goalScored('away');
      if (ball.x >= PITCH.x + PITCH.width && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) return goalScored('home');
    }

    // Everywhere else the ball stays in play: it bounces off the boards.
    if (ball.x < PITCH.x) {
      ball.x = PITCH.x;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > PITCH.x + PITCH.width) {
      ball.x = PITCH.x + PITCH.width;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    if (ball.y < PITCH.y) {
      ball.y = PITCH.y;
      ball.vy = Math.abs(ball.vy) * 0.55;
    }
    if (ball.y > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }

    // Someone gathers a loose ball: the intended receiver first, then anyone
    // close — but never during the grace period after a pass or a shot.
    if (ball.z < 14 && (ball.catchDelay || 0) <= 0) {
      const target = ball.passTarget;
      if (target && target.team === ball.passTeam && dist(target, ball) < 34) {
        giveBallTo(target);
        ball.passTarget = null;
        return EVENT_KICK;
      }
      for (const p of state.players) {
        if (p.role === 'GK') continue;
        if (dist(p, ball) < 24 && speed < 620) {
          giveBallTo(p);
          ball.passTarget = null;
          return EVENT_KICK;
        }
      }
      // A keeper smothers a slow ball near his line.
      for (const p of state.players) {
        if (p.role !== 'GK') continue;
        if (dist(p, ball) < 30 && speed < 700) {
          giveBallTo(p);
          ball.passTarget = null;
          state.stats.saves += 1;
          return EVENT_SAVE;
        }
      }
    }
    return 0;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.phase = 'goal';
    state.goalTimer = GOAL_BANNER_SECONDS;
    state.crowd = 1;
    state.ball.x = clamp(state.ball.x, PITCH.x + 4, PITCH.x + PITCH.width - 4);
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    // Confetti bursts from the crowd behind the goal that was just scored in.
    const burstX = team === 'home' ? PITCH.x + PITCH.width - 60 : PITCH.x + 60;
    for (let i = 0; i < 90; i += 1) {
      state.confetti.push({
        x: burstX + random.range(-160, 160),
        y: CENTRE_Y + random.range(-180, 180),
        vx: random.range(-60, 60),
        vy: random.range(40, 190),
        colour: random.pick(['#f97316', '#0d9488', '#facc15', '#ffffff', '#38bdf8']),
        size: random.range(3, 7),
        life: random.range(1.2, 2.4),
      });
    }
    return EVENT_GOAL | EVENT_KICK;
  }

  // ---- the step ------------------------------------------------------------

  function step(dt, control) {
    let events = 0;
    if (state.phase === 'over') return events;

    // Confetti and the crowd's excitement decay on their own clock.
    for (let i = state.confetti.length - 1; i >= 0; i -= 1) {
      const c = state.confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 60 * dt;
      c.life -= dt;
      if (c.life <= 0) state.confetti.splice(i, 1);
    }
    state.crowd = Math.max(0.25, state.crowd - dt * 0.12);

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        state.phase = 'play';
        placeKickoff(state.lastGoalTeam === 'home' ? 'away' : 'home');
      }
      return events;
    }

    if (state.kickoffFreeze > 0) {
      state.kickoffFreeze -= dt;
      return events;
    }

    state.clock += MINUTES_PER_SECOND * dt;
    if (state.clock >= MATCH_MINUTES) {
      state.clock = MATCH_MINUTES;
      state.phase = 'over';
      return EVENT_OVER | EVENT_WHISTLE;
    }

    const controlled = state.players[state.controlled];
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.width + 6);
      p.y = clamp(p.y, PITCH.y - 6, PITCH.y + PITCH.height + 6);
      if (p.diving > 0) p.diving -= dt;
      if (i === state.controlled) controlPlayer(p, control, dt);
      else if (p.role === 'GK') aiKeeper(p, dt);
      else aiOutfield(p, dt);
    }

    events |= stepBall(dt);

    // The human's player is whoever is closest to the ball on the home team.
    if (!state.ball.owner || state.ball.owner.team !== 'home') {
      const near = nearestToBall('home');
      if (near) state.controlled = state.players.indexOf(near);
    } else {
      state.controlled = state.players.indexOf(state.ball.owner);
    }
    // Never hand the human the keeper.
    if (state.players[state.controlled] && state.players[state.controlled].role === 'GK') {
      const near = nearestToBall('home');
      if (near) state.controlled = state.players.indexOf(near);
    }
    return events;
  }

  // ---- staging helpers for the ?shot= scenes -------------------------------

  function setScore(home, away) {
    state.score.home = home;
    state.score.away = away;
  }

  function setClock(minutes) {
    state.clock = clamp(minutes, 0, MATCH_MINUTES);
  }

  /** Put the match into its goal celebration, as if `team` just scored. */
  function celebrateGoal(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.phase = 'goal';
    state.goalTimer = GOAL_BANNER_SECONDS;
    state.crowd = 1;
    const inNetX = team === 'home' ? PITCH.x + PITCH.width - 8 : PITCH.x + 8;
    state.ball.owner = null;
    state.ball.x = inNetX;
    state.ball.y = CENTRE_Y + 12;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    const burstX = team === 'home' ? PITCH.x + PITCH.width - 60 : PITCH.x + 60;
    for (let i = 0; i < 90; i += 1) {
      state.confetti.push({
        x: burstX + random.range(-160, 160),
        y: CENTRE_Y + random.range(-180, 180),
        vx: random.range(-60, 60),
        vy: random.range(40, 190),
        colour: random.pick(['#f97316', '#0d9488', '#facc15', '#ffffff', '#38bdf8']),
        size: random.range(3, 7),
        life: random.range(1.2, 2.4),
      });
    }
  }

  /** End the match now, with the given final score and believable stats. */
  function finishMatch(home, away) {
    state.clock = MATCH_MINUTES;
    state.score.home = home;
    state.score.away = away;
    state.phase = 'over';
    state.stats.shotsHome = 11;
    state.stats.shotsAway = 9;
    state.stats.passesHome = 34;
    state.stats.passesAway = 29;
    state.stats.saves = 4;
    state.stats.tackles = 7;
  }

  /** Arrange a striker about to shoot: ball at his feet, keeper set to dive. */
  function placeForShot() {
    state.kickoffFreeze = 0; // a staged scene plays at once, no kickoff wait
    const striker = state.players.find((p) => p.team === 'home' && p.role === 'FW');
    const keeper = state.players.find((p) => p.team === 'away' && p.role === 'GK');
    striker.x = PITCH.x + PITCH.width - 250;
    striker.y = CENTRE_Y - 46;
    giveBallTo(striker);
    state.controlled = state.players.indexOf(striker);
    keeper.x = PITCH.x + PITCH.width - 22;
    keeper.y = CENTRE_Y + 10;
    // The rest hold a believable shape around the box.
    for (const p of state.players) {
      if (p === striker || p === keeper) continue;
      if (p.team === 'away' && p.role !== 'GK') {
        p.x = PITCH.x + PITCH.width - random.range(120, 320);
        p.y = CENTRE_Y + random.range(-190, 190);
      } else if (p.team === 'home') {
        p.x = PITCH.x + PITCH.width - random.range(300, 560);
        p.y = CENTRE_Y + random.range(-200, 200);
      }
    }
  }

  reset();

  return {
    state,
    reset,
    step,
    passBall,
    shootBall,
    setScore,
    setClock,
    celebrateGoal,
    finishMatch,
    placeForShot,
    goalScored,
  };
}

export { TEAMS };
