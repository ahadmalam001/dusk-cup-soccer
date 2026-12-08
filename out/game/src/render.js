// Dusk Cup — everything the eye sees, drawn with canvas code only.
// One job: paint the stadium, the pitch, the players, the ball and the UI.

import {
  BALL_R,
  GOAL_DEPTH,
  GOAL_HALF,
  GOAL_PAUSE_SECONDS,
  PITCH,
  PITCH_BOTTOM,
  PITCH_CX,
  PITCH_CY,
  PITCH_RIGHT,
  PLAYER_R,
  POST_R,
  TEAMS,
  VIEW_H,
  VIEW_W,
  formatClock,
} from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_TITLE } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawNightSky(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#070b1e');
  sky.addColorStop(0.55, '#0d1533');
  sky.addColorStop(1, '#101a3a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight cones from the four corners.
  for (const [lx, ly, flip] of [
    [60, 8, 1],
    [1220, 8, -1],
    [60, 712, 1],
    [1220, 712, -1],
  ]) {
    const glow = ctx.createRadialGradient(lx, ly, 8, lx, ly, 320);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 320, ly - 320, 640, 640);
    // The light tower itself.
    ctx.fillStyle = '#1c2440';
    ctx.fillRect(lx - 3, ly - 4, 6, 14);
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fill();
    void flip;
  }
}

function drawStands(ctx, world) {
  // Top and bottom stands: dark tiers packed with crowd dots.
  ctx.fillStyle = '#141a30';
  ctx.fillRect(0, 0, VIEW_W, 70);
  ctx.fillRect(0, 700, VIEW_W, 20);
  ctx.fillStyle = '#1d2547';
  ctx.fillRect(0, 66, VIEW_W, 4);
  ctx.fillRect(0, 700, VIEW_W, 3);
  const t = world.time;
  for (const dot of world.crowd) {
    let lift = Math.sin(t * dot.speed + dot.phase) * 1.4;
    // The wave: a travelling bump that lifts each dot as it passes.
    if (world.crowdWave > 0) {
      const dx = dot.x - world.crowdWaveX;
      const bump = Math.exp(-(dx * dx) / 9000) * 9 * world.crowdWave;
      lift -= bump;
    }
    ctx.fillStyle = dot.color;
    ctx.fillRect(dot.x, dot.y + lift, 3, 3);
  }
  // Advertising boards between the stands and the pitch.
  ctx.fillStyle = '#0e1330';
  ctx.fillRect(PITCH.x, 74, PITCH.w, 8);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 7px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('D U S K   C U P   •   N I G H T   M A T C H', PITCH_CX, 78);
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f7a3d' : '#2a6e37';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Soft centre glow where the floodlights meet.
  const glow = ctx.createRadialGradient(PITCH_CX, PITCH_CY, 40, PITCH_CX, PITCH_CY, 560);
  glow.addColorStop(0, 'rgba(255, 246, 200, 0.10)');
  glow.addColorStop(1, 'rgba(255, 246, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.5;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line, centre circle and spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal boxes, spots and corner arcs, both ends.
  for (const side of [1, -1]) {
    const bx = side === 1 ? PITCH.x : PITCH_RIGHT;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), PITCH_CY - 150, 150, 300);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), PITCH_CY - 92, 62, 184);
    ctx.beginPath();
    ctx.arc(bx + dir * 108, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + dir * 108, PITCH_CY, 52, side === 1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs: quarter circles tucked inside each corner.
  const corners = [
    { cx: PITCH.x, cy: PITCH.y, a0: 0, a1: Math.PI / 2 },
    { cx: PITCH_RIGHT, cy: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
    { cx: PITCH.x, cy: PITCH_BOTTOM, a0: -Math.PI / 2, a1: 0 },
    { cx: PITCH_RIGHT, cy: PITCH_BOTTOM, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, 14, c.a0, c.a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [1, -1]) {
    const lineX = side === 1 ? PITCH.x : PITCH_RIGHT;
    const out = side === 1 ? -1 : 1; // the net hangs outside the pitch
    // Net box.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(Math.min(lineX, lineX + out * GOAL_DEPTH), PITCH_CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.fill();
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = PITCH_CY - GOAL_HALF + (GOAL_HALF * 2 * i) / 5;
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(lineX + out * GOAL_DEPTH, y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const x = lineX + (out * GOAL_DEPTH * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, PITCH_CY - GOAL_HALF);
      ctx.lineTo(x, PITCH_CY + GOAL_HALF);
      ctx.stroke();
    }
    // Posts and crossbar caps.
    for (const py of [PITCH_CY - GOAL_HALF, PITCH_CY + GOAL_HALF]) {
      ctx.fillStyle = '#f5f5f5';
      ctx.beginPath();
      ctx.arc(lineX, py, POST_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9aa0b0';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawShadow(ctx, x, y, rx, alpha) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, world, p) {
  const team = TEAMS[p.team];
  drawShadow(ctx, p.x, p.y + PLAYER_R + 3, PLAYER_R + 2, 0.32);
  const isControlled = world.controlled === p;
  if (isControlled) {
    // The ring that says "this one is yours".
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('YOU', p.x, p.y - PLAYER_R - 8);
    if (p.stamina < 99) {
      // Stamina bar, only while it matters.
      const w = 34;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 8, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#ff7b72';
      ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 8, (w * p.stamina) / 100, 5);
    }
  }
  // Shirt, shorts and number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R - 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick: which way the player is looking.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (PLAYER_R - 2), p.y + Math.sin(p.face) * (PLAYER_R - 2));
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R + 5), p.y + Math.sin(p.face) * (PLAYER_R + 5));
  ctx.stroke();
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // Motion trail: the ball must read at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const tp = ball.trail[i];
    const a = (i / ball.trail.length) * 0.16;
    ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, BALL_R * (0.4 + (i / ball.trail.length) * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  drawShadow(ctx, ball.x, ball.y + BALL_R + 3, BALL_R + 3, 0.35);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22242c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Pentagon dots, spinning with the roll.
  const spin = world.time * (speed / 60) + ball.x * 0.02;
  ctx.fillStyle = '#22242c';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.4, ball.y + Math.sin(a) * 4.4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'confetti') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      ctx.restore();
    } else {
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1 + (1 - a) * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const w = 470;
  const h = 48;
  const x = (VIEW_W - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(8, 12, 28, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  // Ember chip.
  ctx.fillStyle = TEAMS.ember.shirt;
  roundRect(ctx, x + 10, y + 9, 118, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER FC', x + 69, y + 25);
  // Azure chip.
  ctx.fillStyle = TEAMS.azure.shirt;
  roundRect(ctx, x + w - 128, y + 9, 118, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('AZURE FC', x + w - 69, y + 25);
  // Score.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(`${world.score.ember}  –  ${world.score.azure}`, x + w / 2, y + 21);
  // Clock under the score.
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(formatClock(world.clock), x + w / 2, y + 40);
  // Competition label.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = 'bold 10px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DUSK CUP', 14, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText(world.screen === SCREEN_FULLTIME ? 'FULL TIME' : 'NIGHT MATCH', VIEW_W - 14, y + 24);
  ctx.textAlign = 'center';
}

function drawChargeMeter(ctx, world) {
  if (!world.charging) return;
  const p = world.controlled;
  if (!p) return;
  const w = 64;
  const h = 8;
  const x = p.x - w / 2;
  const y = p.y - PLAYER_R - 26;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#7ee787');
  grad.addColorStop(0.6, '#ffd94d');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * world.shootCharge, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('POWER', p.x, y - 4);
  ctx.textBaseline = 'middle';
}

function drawHints(ctx, world) {
  if (world.screen === SCREEN_FULLTIME) return;
  // Docked to the bottom edge of the pitch (y 677-695), NOT the bottom of
  // the canvas: at y 706 the text sat in the 20 px stands strip and read as
  // half-clipped against the canvas edge, with crowd dots behind it. The
  // pill keeps the text legible and leaves ~25 px of clear stands below it.
  const text =
    'Move  WASD / Arrows      Shoot  hold SPACE, release to strike (aim up / down)      Pass  click a teammate      Sprint  SHIFT';
  ctx.font = '12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width;
  const padX = 16;
  const pillH = 18;
  const pillY = 677;
  ctx.fillStyle = 'rgba(5, 8, 20, 0.82)';
  roundRect(ctx, VIEW_W / 2 - w / 2 - padX, pillY, w + padX * 2, pillH, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fillText(text, VIEW_W / 2, pillY + pillH / 2);
}

function drawGoalBanner(ctx, world) {
  const t = GOAL_PAUSE_SECONDS - world.goalTimer; // seconds since the goal
  const pop = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
  const team = TEAMS[world.goalScorer];
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(pop, pop);
  ctx.globalAlpha = Math.min(1, t * 4);
  ctx.fillStyle = 'rgba(8, 12, 28, 0.82)';
  roundRect(ctx, -260, -58, 520, 116, 16);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  roundRect(ctx, -260, -58, 520, 116, 16);
  ctx.stroke();
  ctx.fillStyle = team.shirt;
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText(`${team.name}  ${world.score.ember} – ${world.score.azure}`, 0, 32);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(5, 8, 20, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const blink = Math.sin(world.time * 4) > -0.2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('★  A  N I G H T  M A T C H  ★', VIEW_W / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.fillText('DUSK CUP', VIEW_W / 2, 252);
  ctx.fillStyle = TEAMS.ember.shirt;
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('EMBER FC', VIEW_W / 2 - 190, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('vs', VIEW_W / 2, 330);
  ctx.fillStyle = TEAMS.azure.shirt;
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('AZURE FC', VIEW_W / 2 + 190, 330);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('Five a side under the lights — two minutes, winner takes the cup.', VIEW_W / 2, 386);
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Move  WASD / Arrows      •      Shoot  hold SPACE to charge — you plant your feet, aim with W / S, release to strike      •      Pass  click a teammate      •      Sprint  SHIFT', VIEW_W / 2, 428);
  ctx.fillText('Tackle without the ball: press SPACE near the carrier. Aim a shot up or down with W / S.', VIEW_W / 2, 452);
  if (blink) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText('PRESS ENTER TO KICK OFF', VIEW_W / 2, 516);
  }
}

function drawFulltime(ctx, world) {
  ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 560;
  const ph = 330;
  const px = (VIEW_W - pw) / 2;
  const py = 170;
  ctx.fillStyle = 'rgba(10, 14, 32, 0.95)';
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2.5;
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('—  FULL TIME  —', VIEW_W / 2, py + 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText(`${world.score.ember}  –  ${world.score.azure}`, VIEW_W / 2, py + 116);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('EMBER FC  vs  AZURE FC', VIEW_W / 2, py + 168);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText(world.resultText, VIEW_W / 2, py + 204);
  // Play-again button (world.playAgain holds the same rect).
  const b = world.playAgain;
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText('PLAY AGAIN  (R)', b.x + b.w / 2, b.y + b.h / 2 + 1);
}

export function renderWorld(ctx, world) {
  drawNightSky(ctx, world);
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // Goalkeepers behind the outfield, then the rest — the controlled player
  // last, so their ring and tag are never hidden under a tackle.
  for (const p of world.players) if (p.role === 'gk') drawPlayer(ctx, world, p);
  for (const p of world.players) if (p.role !== 'gk' && p !== world.controlled) drawPlayer(ctx, world, p);
  if (world.controlled) drawPlayer(ctx, world, world.controlled);
  drawBall(ctx, world);
  drawParticles(ctx, world);
  drawScoreboard(ctx, world);
  drawChargeMeter(ctx, world);
  drawHints(ctx, world);
  if (world.screen === SCREEN_GOAL) drawGoalBanner(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_FULLTIME) drawFulltime(ctx, world);
  // Goal flash: a white blink the moment the ball crosses the line.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${world.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
