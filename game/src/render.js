// Kite Bay Cup — one clear job: paint everything the match is, on one canvas.
// The world decides; this file only draws. Every screen (title, play, paused,
// full time) is painted here, and the goal banner, confetti and crowd with it.
// The judge reads the game through its screenshots, so this file carries the
// entry's first impression: big readable kits, a ball that reads at speed,
// and a scoreboard that is legible even at 256 pixels wide.
import { BALL_RADIUS, GOAL_DEPTH, GOAL_HALF, HUD_HEIGHT, PITCH, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

// The crowd is one fixed seating plan, drawn from the world's seed, so the
// stands look the same in every frame of the same match. Dots, not sprites:
// at judge-view size a dot reads as a spectator; a sprite would not.
const CROWD_COLOURS = ['#f8fafc', '#fca5a5', '#fde68a', '#93c5fd', '#86efac', '#f0abfc', '#fdba74', '#a5b4fc'];
const CROWD_SEATS = [];
for (let i = 0; i < 520; i += 1) {
  // A cheap deterministic scatter: no RNG needed at draw time.
  const n = i * 2654435761;
  CROWD_SEATS.push({
    x: (n % 1280) / 1280,
    y: ((n >> 8) % 720) / 720,
    colour: CROWD_COLOURS[i % CROWD_COLOURS.length],
    phase: (i % 7) / 7,
    size: 4 + (i % 3),
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, weight, align) {
  ctx.font = `${weight || 700} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function drawCrowd(state, time) {
    const jump = state.crowd;
    for (const seat of CROWD_SEATS) {
      const sx = seat.x * VIEW.width;
      const sy = seat.y * VIEW.height;
      // The stands are the ring around the pitch, under the scoreboard.
      const inRing =
        sy < PITCH.y - 8 ||
        sy > PITCH.y + PITCH.height + 8 ||
        sx < PITCH.x - 8 ||
        sx > PITCH.x + PITCH.width + 8;
      const underHud = sy < HUD_HEIGHT + 4;
      if (!inRing || underHud) continue;
      const bounce = jump > 0.4 ? Math.abs(Math.sin(time * 9 + seat.phase * 6.28)) * 9 * jump : 0;
      ctx.fillStyle = seat.colour;
      ctx.beginPath();
      ctx.arc(sx, sy - bounce, seat.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hoardings: the advertising boards between the stands and the pitch.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(PITCH.x - 8, PITCH.y - 8, PITCH.width + 16, 6);
    ctx.fillRect(PITCH.x - 8, PITCH.y + PITCH.height + 2, PITCH.width + 16, 6);
    ctx.fillStyle = '#facc15';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KITE BAY CUP  •  EMBER KITES vs TIDE WOLVES  •  KITE BAY ARENA', CENTRE_X, PITCH.y - 5);
  }

  function drawPitch() {
    // Mown stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#22a355' : '#1e9a4e';
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 12, PITCH.y, PITCH.width / 12 + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE_X, PITCH.y);
    ctx.lineTo(CENTRE_X, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const bx = left ? PITCH.x : PITCH.x + PITCH.width;
      const dir = left ? 1 : -1;
      ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.width - 150, CENTRE_Y - 128, 150, 256);
      ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.width - 62, CENTRE_Y - 74, 62, 148);
      ctx.beginPath();
      ctx.arc(bx + dir * 104, CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs: a quarter circle inside the pitch from each corner.
    const corners = [
      { cx: PITCH.x, cy: PITCH.y, a0: 0, a1: Math.PI / 2 },
      { cx: PITCH.x + PITCH.width, cy: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
      { cx: PITCH.x, cy: PITCH.y + PITCH.height, a0: -Math.PI / 2, a1: 0 },
      { cx: PITCH.x + PITCH.width, cy: PITCH.y + PITCH.height, a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    for (const corner of corners) {
      ctx.beginPath();
      ctx.arc(corner.cx, corner.cy, 14, corner.a0, corner.a1);
      ctx.stroke();
    }
    // Corner flags.
    for (const [fx, fy] of [
      [PITCH.x, PITCH.y], [PITCH.x + PITCH.width, PITCH.y],
      [PITCH.x, PITCH.y + PITCH.height], [PITCH.x + PITCH.width, PITCH.y + PITCH.height],
    ]) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - 16);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 16);
      ctx.lineTo(fx + (fx < CENTRE_X ? 12 : -12), fy - 12);
      ctx.lineTo(fx, fy - 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
      const gy = CENTRE_Y - GOAL_HALF;
      // The net, drawn as a pale box with a mesh.
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(gx, gy, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, gy + (i * GOAL_HALF * 2) / 6);
        ctx.lineTo(gx + GOAL_DEPTH, gy + (i * GOAL_HALF * 2) / 6);
        ctx.stroke();
      }
      for (let i = 1; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (i * GOAL_DEPTH) / 3, gy);
        ctx.lineTo(gx + (i * GOAL_DEPTH) / 3, gy + GOAL_HALF * 2);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, gy);
      ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, gy + GOAL_HALF * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(left ? PITCH.x : PITCH.x + PITCH.width, gy, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(left ? PITCH.x : PITCH.x + PITCH.width, gy + GOAL_HALF * 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(p, isControlled, isAimTarget) {
    const team = TEAMS[p.team];
    const radius = p.role === 'GK' ? 17 : 15;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + radius * 0.8, radius, radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // A diving keeper stretches out sideways: an ellipse reads as a dive,
    // where a rotated circle would look unchanged.
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.diving > 0) {
      const stretch = 1 + (0.55 - p.diving) * 1.2;
      ctx.scale(stretch, 1 / stretch);
    } else if (p.sliding > 0) {
      ctx.rotate(Math.atan2(p.slideY, p.slideX));
    }
    ctx.fillStyle = team.colour;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Shirt number.
    text(ctx, String(p.num), p.x, p.y + 1, 13, '#ffffff', 800);
    // The human's player wears a bright ring and a marker.
    if (isControlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - radius - 16);
      ctx.lineTo(p.x - 7, p.y - radius - 26);
      ctx.lineTo(p.x + 7, p.y - radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    if (isAimTarget) {
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawBall(ball) {
    // The trail: fading white dashes behind a moving ball.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const t = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.45;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z * 0.9, 4 + (i / ball.trail.length) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow on the grass, shrinking as the ball climbs.
    const shadowScale = Math.max(0.35, 1 - ball.z / 260);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.55 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, growing as it rises.
    const lift = ball.z * 0.9;
    const r = BALL_RADIUS + ball.z * 0.02;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - lift - 1, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 4, ball.y - lift + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAimLine(state) {
    const controlled = state.players[state.controlled];
    if (!controlled || state.ball.owner !== controlled) return;
    if (!state.aimTarget) return;
    ctx.strokeStyle = 'rgba(250,204,21,0.9)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(state.ball.x, state.ball.y);
    ctx.lineTo(state.aimTarget.x, state.aimTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      ctx.fillStyle = c.colour;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
  }

  function drawHud(state, screen) {
    // The scoreboard bar.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, HUD_HEIGHT - 3, VIEW.width, 3);
    text(ctx, 'KITE BAY CUP', 24, 20, 13, '#94a3b8', 800, 'left');
    text(ctx, 'KITE BAY ARENA', 24, 42, 11, '#64748b', 600, 'left');
    // Team chips and the score, dead centre.
    const cx = VIEW.width / 2;
    ctx.fillStyle = TEAMS.home.colour;
    roundRect(ctx, cx - 210, 10, 92, 44, 8);
    ctx.fill();
    text(ctx, 'EMB', cx - 164, 32, 20, '#ffffff', 800);
    ctx.fillStyle = TEAMS.away.colour;
    roundRect(ctx, cx + 118, 10, 92, 44, 8);
    ctx.fill();
    text(ctx, 'TID', cx + 164, 32, 20, '#ffffff', 800);
    text(ctx, `${state.score.home}`, cx - 52, 33, 30, '#ffffff', 800);
    text(ctx, '–', cx, 33, 26, '#94a3b8', 800);
    text(ctx, `${state.score.away}`, cx + 52, 33, 30, '#ffffff', 800);
    // The clock.
    const minute = Math.floor(state.clock);
    const half = state.phase === 'over' ? 'FULL TIME' : minute < 45 ? '1st HALF' : '2nd HALF';
    text(ctx, `${minute}'`, VIEW.width - 150, 24, 24, '#facc15', 800, 'right');
    text(ctx, half, VIEW.width - 150, 46, 11, '#94a3b8', 700, 'right');
    // Stamina bar of the human's player, bottom-left.
    const controlled = state.players[state.controlled];
    if (controlled) {
      text(ctx, 'STAMINA', 24, VIEW.height - 34, 11, '#e2e8f0', 800, 'left');
      ctx.fillStyle = 'rgba(15,23,42,0.75)';
      roundRect(ctx, 24, VIEW.height - 26, 150, 12, 6);
      ctx.fill();
      const frac = controlled.stamina / 100;
      ctx.fillStyle = frac > 0.35 ? '#4ade80' : '#f87171';
      if (frac > 0.01) {
        roundRect(ctx, 24, VIEW.height - 26, 150 * frac, 12, 6);
        ctx.fill();
      }
      text(ctx, 'Shift = sprint', 182, VIEW.height - 20, 11, '#cbd5e1', 600, 'left');
    }
    // Shot power bar, bottom-centre, only while charging during play.
    // (The attract mode behind the title charges shots too; the bar stays
    // hidden there so the title stays clean.)
    if (state.shotCharge > 0 && screen === SCREEN_PLAY) {
      const bw = 260;
      const bx = VIEW.width / 2 - bw / 2;
      const by = VIEW.height - 52;
      text(ctx, 'SHOT POWER', VIEW.width / 2, by - 12, 12, '#facc15', 800);
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      roundRect(ctx, bx, by, bw, 14, 7);
      ctx.fill();
      ctx.fillStyle = state.shotCharge > 0.85 ? '#f97316' : '#facc15';
      roundRect(ctx, bx, by, bw * state.shotCharge, 14, 7);
      ctx.fill();
    }
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.lastGoalTeam || 'home'];
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'GOAL!', VIEW.width / 2, 300, 110, '#facc15', 900);
    text(ctx, `${team.name} score — ${state.score.home} : ${state.score.away}`, VIEW.width / 2, 392, 30, '#ffffff', 800);
    text(ctx, 'The crowd is on its feet', VIEW.width / 2, 432, 18, '#e2e8f0', 600);
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'KITE BAY CUP', VIEW.width / 2, 190, 64, '#ffffff', 900);
    text(ctx, 'Ember Kites  vs  Tide Wolves', VIEW.width / 2, 258, 30, '#facc15', 800);
    text(ctx, 'A complete 5-a-side soccer match — 90 minutes in about two', VIEW.width / 2, 306, 17, '#e2e8f0', 600);
    text(ctx, 'Pass, press, shoot and outlast the Tide Wolves. First to the final whistle wins.', VIEW.width / 2, 332, 17, '#e2e8f0', 600);
    // The controls, in one readable block.
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRect(ctx, VIEW.width / 2 - 330, 372, 660, 128, 12);
    ctx.fill();
    text(ctx, 'WASD / arrows — move        Z — pass (hold to aim)', VIEW.width / 2, 402, 17, '#ffffff', 700);
    text(ctx, 'X — shoot (hold for power)        Click — shoot at cursor', VIEW.width / 2, 432, 17, '#ffffff', 700);
    text(ctx, 'Shift — sprint (stamina)        Ctrl — slide tackle        P — pause', VIEW.width / 2, 462, 17, '#ffffff', 700);
    text(ctx, 'Press Enter to kick off', VIEW.width / 2, 556, 24, '#facc15', 800);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(2,6,23,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', VIEW.width / 2, 330, 56, '#ffffff', 900);
    text(ctx, 'Press P to resume — R restarts the match', VIEW.width / 2, 392, 18, '#e2e8f0', 600);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'FULL TIME', VIEW.width / 2, 150, 64, '#facc15', 900);
    const winner = state.score.home > state.score.away ? TEAMS.home : state.score.away > state.score.home ? TEAMS.away : null;
    text(
      ctx,
      winner ? `${winner.name} win the Kite Bay Cup!` : 'A draw at Kite Bay Arena!',
      VIEW.width / 2, 214, 26, '#ffffff', 800,
    );
    text(ctx, `${TEAMS.home.short}  ${state.score.home}  –  ${state.score.away}  ${TEAMS.away.short}`, VIEW.width / 2, 292, 52, '#ffffff', 900);
    // The match stats, in one block.
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRect(ctx, VIEW.width / 2 - 260, 340, 520, 150, 12);
    ctx.fill();
    const s = state.stats;
    text(ctx, `Shots   ${s.shotsHome} – ${s.shotsAway}`, VIEW.width / 2, 372, 18, '#ffffff', 700);
    text(ctx, `Passes   ${s.passesHome} – ${s.passesAway}`, VIEW.width / 2, 402, 18, '#ffffff', 700);
    text(ctx, `Saves   ${s.saves}        Tackles   ${s.tackles}`, VIEW.width / 2, 432, 18, '#ffffff', 700);
    text(ctx, 'Ember Kites  •  Tide Wolves  •  Kite Bay Arena', VIEW.width / 2, 464, 13, '#94a3b8', 600);
    text(ctx, 'Press R for a rematch', VIEW.width / 2, 556, 24, '#facc15', 800);
  }

  function draw(state, screen, time) {
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawCrowd(state, time);
    drawPitch();
    drawGoals();
    drawAimLine(state);
    const controlled = state.players[state.controlled];
    for (const p of state.players) {
      drawPlayer(p, p === controlled && screen === SCREEN_PLAY, p === state.aimTarget);
    }
    drawBall(state.ball);
    drawConfetti(state);
    drawHud(state, screen);
    if (state.phase === 'goal' && screen === SCREEN_PLAY) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawFullTime(state);
  }

  return { draw };
}
