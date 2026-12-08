// Dusk Cup — the match itself: state, physics, AI and the match clock.
// One job: given the player's input, advance the world one step and say what happened.

import {
  BALL_R,
  FORMATION,
  GOAL_DEPTH,
  GOAL_HALF,
  GOAL_PAUSE_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PITCH_BOTTOM,
  PITCH_CX,
  PITCH_CY,
  PITCH_RIGHT,
  PLAYER_R,
  POST_R,
  TEAMS,
  angleTo,
  clamp,
  dist,
  lerp,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const BASE_SPEED = 235; // px/s for an outfield player at full stamina
const SPRINT_MULT = 1.38;
const BALL_FRICTION = 0.4; // per second, exponential damping
const BALL_MAX_SPEED = 1150;
const PICKUP_SPEED = 300; // a ball faster than this cannot be trapped
const PICKUP_DIST = 24;
const TACKLE_DIST = 26;

const CROWD_COLORS = ['#d8d8e2', '#e8b4b8', '#b8c8e8', '#e8d8a8', '#c8e8c8', '#f0f0f0', '#c8b8e8'];

function makePlayer(teamKey, spot) {
  const team = TEAMS[teamKey];
  return {
    team: teamKey,
    role: spot.role,
    num: spot.num,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    face: team.attackDir >= 0 ? 0 : Math.PI, // radians, toward the goal we attack
    stamina: 100,
    tackleCd: 0,
    shootCd: 0,
    diveVx: 0,
    diveVy: 0,
    diveT: 0,
    sprinting: false,
  };
}

function makeCrowd() {
  const dots = [];
  // Two stands: a deep strip across the top and a shallower one along the bottom.
  for (let i = 0; i < 520; i++) {
    dots.push({
      x: 8 + Math.random() * 1264,
      y: 4 + Math.random() * 58,
      color: CROWD_COLORS[(Math.random() * CROWD_COLORS.length) | 0],
      phase: Math.random() * Math.PI * 2,
      speed: 1.5 + Math.random() * 2.5,
    });
  }
  for (let i = 0; i < 260; i++) {
    dots.push({
      x: 8 + Math.random() * 1264,
      y: 712 + Math.random() * 6,
      color: CROWD_COLORS[(Math.random() * CROWD_COLORS.length) | 0],
      phase: Math.random() * Math.PI * 2,
      speed: 1.5 + Math.random() * 2.5,
    });
  }
  return dots;
}

export function createWorld() {
  const world = {
    screen: SCREEN_TITLE,
    time: 0,
    clock: MATCH_SECONDS,
    score: { ember: 0, azure: 0 },
    players: [],
    ball: { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, owner: null, lastTouch: 'ember', trail: [] },
    controlled: null,
    goalTimer: 0,
    goalScorer: null,
    lastGoalText: '',
    flash: 0,
    crowdWave: 0, // 0..1, the travelling wave after a goal
    crowdWaveX: 0,
    crowd: makeCrowd(),
    particles: [],
    gkMemory: [], // ball heights the keepers have "seen" (reaction delay)
    shootCharge: 0,
    shotAimY: 0, // latched aim while charging: -1 up, 0 centre, +1 down
    charging: false,
    message: '',
    messageT: 0,
    resultText: '',
    playAgain: { x: 540, y: 520, w: 200, h: 52 }, // full-time button rect
  };
  resetPositions(world, 'ember');
  world.controlled = nearestOutfielder(world, 'ember', world.ball.x, world.ball.y);
  return world;
}

function resetPositions(world, kickingTeam) {
  world.players = [];
  for (const spot of FORMATION.ember) world.players.push(makePlayer('ember', spot));
  for (const spot of FORMATION.azure) world.players.push(makePlayer('azure', spot));
  world.ball.x = PITCH_CX;
  world.ball.y = PITCH_CY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.trail = [];
  const kicker = world.players.find((p) => p.team === kickingTeam && p.role === 'fw');
  world.ball.owner = kicker;
  world.ball.lastTouch = kickingTeam;
  world.controlled = nearestOutfielder(world, 'ember', world.ball.x, world.ball.y);
}

export function resetKickoff(world, kickingTeam) {
  resetPositions(world, kickingTeam);
  world.shootCharge = 0;
  world.charging = false;
}

export function restartMatch(world) {
  world.score.ember = 0;
  world.score.azure = 0;
  world.clock = MATCH_SECONDS;
  world.resultText = '';
  resetKickoff(world, 'ember');
  world.screen = SCREEN_PLAY;
}

export function nearestOutfielder(world, teamKey, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== teamKey || p.role === 'gk') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function teamHasBall(world, teamKey) {
  return world.ball.owner !== null && world.ball.owner.team === teamKey;
}

function goalXFor(teamKey) {
  return TEAMS[teamKey].attackDir >= 0 ? PITCH_RIGHT : PITCH.x;
}

function ownGoalXFor(teamKey) {
  return TEAMS[teamKey].attackDir >= 0 ? PITCH.x : PITCH_RIGHT;
}

// ---- shooting & passing -------------------------------------------------

function shootBall(world, player, power, aimY) {
  const team = TEAMS[player.team];
  const gx = goalXFor(player.team);
  const gy = PITCH_CY + aimY * GOAL_HALF * 0.8;
  const ang = angleTo(player.x, player.y, gx, gy);
  const speed = 560 + power * 560;
  world.ball.owner = null;
  world.ball.vx = Math.cos(ang) * speed;
  world.ball.vy = Math.sin(ang) * speed;
  world.ball.lastTouch = player.team;
  player.shootCd = 0.5;
  player.face = ang;
  spawnDust(world, player.x, player.y, 6);
  return speed;
}

function passBall(world, player, tx, ty) {
  // The pass goes to the teammate best lined up with the click, not to the click itself.
  let best = null;
  let bestScore = -Infinity;
  const aimAng = angleTo(player.x, player.y, tx, ty);
  for (const mate of world.players) {
    if (mate.team !== player.team || mate === player) continue;
    const d = dist(player.x, player.y, mate.x, mate.y);
    if (d < 40 || d > 620) continue;
    const ang = angleTo(player.x, player.y, mate.x, mate.y);
    let diff = Math.abs(ang - aimAng);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const score = Math.cos(diff) * 2 - d / 620;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the receiver so the ball meets them, not where they stood.
  const lead = 0.25;
  const tx2 = best.x + best.vx * lead;
  const ty2 = best.y + best.vy * lead;
  const d = dist(player.x, player.y, tx2, ty2);
  const ang = angleTo(player.x, player.y, tx2, ty2);
  const speed = clamp(d * 1.8, 280, 600); // firm enough to travel, soft enough to trap
  world.ball.owner = null;
  world.ball.vx = Math.cos(ang) * speed;
  world.ball.vy = Math.sin(ang) * speed;
  world.ball.lastTouch = player.team;
  player.shootCd = 0.35;
  player.face = ang;
  return true;
}

// ---- particles & crowd --------------------------------------------------

function spawnDust(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 40,
      vy: -10 - Math.random() * 25,
      life: 0.5 + Math.random() * 0.3,
      maxLife: 0.8,
      size: 3 + Math.random() * 4,
      color: '#cfd8c2',
    });
  }
}

function spawnConfetti(world) {
  const colors = ['#ffb347', '#ff5a3c', '#7cc4ff', '#ffffff', '#ffd94d', '#ff8ad8'];
  for (let i = 0; i < 170; i++) {
    world.particles.push({
      kind: 'confetti',
      x: 60 + Math.random() * 1160,
      y: 60 + Math.random() * 220,
      vx: (Math.random() - 0.5) * 90,
      vy: 60 + Math.random() * 140,
      life: 2.2 + Math.random() * 0.8,
      maxLife: 3.0,
      size: 4 + Math.random() * 5,
      color: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
    });
  }
}

function updateParticles(world, dt) {
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'confetti') {
      pt.vy = Math.min(pt.vy + 60 * dt, 190);
      pt.vx *= 1 - 0.6 * dt;
      pt.rot += pt.vr * dt;
    } else {
      pt.vy -= 12 * dt;
    }
  }
  world.particles = world.particles.filter((pt) => pt.life > 0 && pt.y < PITCH_BOTTOM + 30);
}

// ---- goals ---------------------------------------------------------------

function onGoal(world, scoringTeam) {
  world.score[scoringTeam]++;
  world.goalScorer = scoringTeam;
  world.lastGoalText = `GOAL!  ${TEAMS[scoringTeam].name}`;
  world.screen = SCREEN_GOAL;
  world.goalTimer = GOAL_PAUSE_SECONDS;
  world.flash = 1;
  world.crowdWave = 1;
  world.crowdWaveX = -100;
  world.ball.vx = 0;
  world.ball.vy = 0;
  spawnConfetti(world);
}

// ---- movement helpers ----------------------------------------------------

function movePlayerToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const ang = angleTo(p.x, p.y, tx, ty);
  p.vx = Math.cos(ang) * speed;
  p.vy = Math.sin(ang) * speed;
  p.face = ang;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

function clampToPitch(p, margin) {
  p.x = clamp(p.x, PITCH.x + margin, PITCH_RIGHT - margin);
  p.y = clamp(p.y, PITCH.y + margin, PITCH_BOTTOM - margin);
}

function supportSpot(p, ball, teamKey) {
  // A team shape that slides with the ball: anchors drift toward the play.
  const bx = clamp(ball.x, PITCH.x, PITCH_RIGHT);
  const by = clamp(ball.y, PITCH.y, PITCH_BOTTOM);
  const shiftX = (bx - PITCH_CX) * 0.28;
  const shiftY = (by - PITCH_CY) * 0.3;
  const dir = TEAMS[teamKey].attackDir;
  const push = teamHasBall({ ball }, teamKey) ? dir * 60 : 0;
  return { x: clamp(p.homeX + shiftX + push, PITCH.x + 30, PITCH_RIGHT - 30), y: clamp(p.homeY + shiftY, PITCH.y + 30, PITCH_BOTTOM - 30) };
}

// ---- AI ------------------------------------------------------------------

function updateGoalkeeper(world, gk, dt) {
  const ball = world.ball;
  // A slow loose ball near my goal is mine to collect.
  if (ball.owner === null && Math.hypot(ball.vx, ball.vy) < 300) {
    const d = dist(gk.x, gk.y, ball.x, ball.y);
    if (d < 170) {
      movePlayerToward(gk, ball.x, ball.y, 240, dt);
      clampToPitch(gk, 8);
      return;
    }
  }
  const lineX = ownGoalXFor(gk.team) + (TEAMS[gk.team].attackDir >= 0 ? 22 : -22);
  // Reaction delay: the keeper tracks where the ball was a quarter of a
  // second ago, not where it is — a well-aimed shot beats a standing keeper.
  const memory = world.gkMemory;
  const seenY = memory.length > 0 ? memory[0].y : ball.y;
  const targetY = clamp(seenY, PITCH_CY - GOAL_HALF - 26, PITCH_CY + GOAL_HALF + 26);
  const speed = 175;
  // Dive: only for a fast ball already close to the line, and only sideways
  // toward where it will cross the goal line — never a sprint out to meet it.
  // Kept modest on purpose: a corner shot from distance must beat the dive.
  const goalX = ownGoalXFor(gk.team);
  const ballToGoal = Math.abs(ball.x - goalX);
  const comingIn = ball.owner === null && Math.abs(ball.vx) > 380 &&
    ((TEAMS[gk.team].attackDir >= 0 && ball.vx < 0) || (TEAMS[gk.team].attackDir < 0 && ball.vx > 0));
  if (comingIn && ballToGoal < 190 && gk.diveT <= 0) {
    const tHit = ballToGoal / Math.abs(ball.vx);
    const crossY = ball.y + ball.vy * tHit;
    if (crossY > PITCH_CY - GOAL_HALF - 10 && crossY < PITCH_CY + GOAL_HALF + 10 &&
        Math.abs(crossY - gk.y) > 30) {
      gk.diveT = 0.45;
      const dir = crossY > gk.y ? 1 : -1;
      gk.diveVx = 0;
      gk.diveVy = dir * 250;
    }
  }
  if (gk.diveT > 0) {
    gk.diveT -= dt;
    gk.x += gk.diveVx * dt;
    gk.y += gk.diveVy * dt;
    gk.x = clamp(gk.x, PITCH.x - 10, PITCH_RIGHT + 10);
    gk.y = clamp(gk.y, PITCH.y + 10, PITCH_BOTTOM - 10);
    return;
  }
  movePlayerToward(gk, lineX, targetY, speed, dt);
  clampToPitch(gk, 8);
}

function updateOutfielderAI(world, p, dt) {
  const ball = world.ball;
  const myTeamHasIt = teamHasBall(world, p.team);
  const carrier = ball.owner;
  const speed = BASE_SPEED * (p.role === 'fw' ? 1.04 : 0.97);

  if (carrier === p) {
    // I have the ball: dribble toward the goal I attack, steering off the nearest marker.
    const gx = goalXFor(p.team);
    let tx = gx;
    let ty = PITCH_CY;
    let nearest = null;
    let nearestD = Infinity;
    for (const opp of world.players) {
      if (opp.team === p.team) continue;
      const d = dist(p.x, p.y, opp.x, opp.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = opp;
      }
    }
    if (nearest && nearestD < 90) {
      // Sidestep the marker instead of running straight into them.
      const away = angleTo(nearest.x, nearest.y, p.x, p.y);
      tx = p.x + Math.cos(away) * 120 + TEAMS[p.team].attackDir * 120;
      ty = p.y + Math.sin(away) * 120;
    }
    const distGoal = Math.abs(gx - p.x);
    if (distGoal < 250 && p.shootCd <= 0) {
      // In range: take the shot, picking a corner rather than the keeper.
      shootBall(world, p, 0.65 + Math.random() * 0.3, (Math.random() - 0.5) * 2);
      return;
    }
    if (nearest && nearestD < 42 && p.shootCd <= 0) {
      // Pressured: lay it off to a teammate.
      const mate = world.players.find((m) => m.team === p.team && m !== p && m.role !== 'gk');
      if (mate && passBall(world, p, mate.x, mate.y)) return;
    }
    movePlayerToward(p, tx, ty, speed, dt);
    clampToPitch(p, PLAYER_R);
    return;
  }

  if (!carrier) {
    // Loose ball: the nearest outfielder of each team hunts it down, the
    // rest hold their shape. Without this a loose ball stops the match.
    const hunters = world.players
      .filter((q) => q.team === p.team && q.role !== 'gk')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (hunters[0] === p) {
      movePlayerToward(p, ball.x, ball.y, speed * 1.1, dt);
    } else {
      const spot = supportSpot(p, ball, p.team);
      movePlayerToward(p, spot.x, spot.y, speed * 0.85, dt);
    }
    clampToPitch(p, PLAYER_R);
    return;
  }

  if (!myTeamHasIt && carrier) {
    // We are chasing: the two nearest outfielders press, the rest stay goal-side.
    const pressers = world.players
      .filter((q) => q.team === p.team && q.role !== 'gk')
      .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    const rank = pressers.indexOf(p);
    if (rank === 0) {
      movePlayerToward(p, carrier.x, carrier.y, speed * 1.08, dt);
      tryTackle(world, p, carrier, dt);
    } else if (rank === 1) {
      const midX = (carrier.x + ownGoalXFor(p.team)) / 2;
      movePlayerToward(p, midX, carrier.y, speed, dt);
    } else {
      const spot = supportSpot(p, ball, p.team);
      movePlayerToward(p, spot.x, spot.y, speed * 0.85, dt);
    }
    clampToPitch(p, PLAYER_R);
    return;
  }

  // Our team has it and someone else carries: open up for the pass.
  const spot = supportSpot(p, ball, p.team);
  const lane = p.role === 'fw' ? 90 : 30;
  movePlayerToward(p, spot.x + TEAMS[p.team].attackDir * lane, spot.y, speed * 0.9, dt);
  clampToPitch(p, PLAYER_R);
}

function tryTackle(world, tackler, carrier, dt) {
  if (tackler.tackleCd > 0) return;
  const d = dist(tackler.x, tackler.y, carrier.x, carrier.y);
  if (d > TACKLE_DIST) return;
  tackler.tackleCd = 1.1;
  // A tackle from the front wins more often than one from behind.
  const facing = Math.abs(((angleTo(carrier.x, carrier.y, tackler.x, tackler.y) - carrier.face) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
  const chance = facing < Math.PI / 2 ? 0.62 : 0.34;
  if (Math.random() < chance) {
    world.ball.owner = tackler;
    world.ball.lastTouch = tackler.team;
    world.ball.vx = 0;
    world.ball.vy = 0;
    spawnDust(world, tackler.x, tackler.y, 5);
  }
}

// ---- the controlled player -------------------------------------------------

function updateControlled(world, input, dt) {
  const p = world.controlled;
  if (!p) return;
  const ball = world.ball;
  // Planting feet: while the ball is held and SPACE is down, the player does
  // not move — W/S only aim the shot. Otherwise a shooter aiming up or down
  // walks toward the aim point and the keeper simply follows the ball.
  const planting = ball.owner === p && input.keys.has('Space');
  let mx = 0;
  let my = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  const moving = !planting && (mx !== 0 || my !== 0);
  const wantSprint = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && p.stamina > 4;
  p.sprinting = moving && wantSprint;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 15 * dt);

  const speed = BASE_SPEED * (p.sprinting ? SPRINT_MULT : 1) * (ball.owner === p ? 0.92 : 1);
  if (moving) {
    const len = Math.sqrt(mx * mx + my * my);
    const nx = mx / len;
    const ny = my / len;
    p.vx = nx * speed;
    p.vy = ny * speed;
    p.face = Math.atan2(ny, nx);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.sprinting && Math.random() < 0.35) spawnDust(world, p.x, p.y + 10, 1);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  clampToPitch(p, PLAYER_R);

  // Space: hold to charge a shot, release to shoot. Without the ball it is a tackle lunge.
  const space = input.keys.has('Space');
  if (ball.owner === p) {
    if (space) {
      world.charging = true;
      world.shootCharge = Math.min(1, world.shootCharge + dt / 0.9);
      // Latch the aim while the shot is charging, so letting go of W/S in
      // the same instant as SPACE still strikes where the player aimed.
      world.shotAimY = (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? -1 : 0) +
        (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0);
    } else if (world.charging) {
      shootBall(world, p, world.shootCharge, world.shotAimY);
      world.charging = false;
      world.shootCharge = 0;
      world.shotAimY = 0;
    }
  } else if (space && input.pressed.has('Space')) {
    // Lunge at the ball: a short burst toward it, and a steal if we arrive.
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < 130 && p.tackleCd <= 0) {
      p.tackleCd = 0.9;
      const ang = angleTo(p.x, p.y, ball.x, ball.y);
      p.x += Math.cos(ang) * 26;
      p.y += Math.sin(ang) * 26;
      clampToPitch(p, PLAYER_R);
      if (ball.owner && dist(p.x, p.y, ball.owner.x, ball.owner.y) < TACKLE_DIST) {
        tryTackle(world, p, ball.owner, 0);
      }
    }
  }

  // Click: pass to the teammate best lined up with the click.
  const click = input.consumeClick();
  if (click && ball.owner === p) {
    passBall(world, p, click.x, click.y);
  }
}

// ---- ball physics ----------------------------------------------------------

function updateBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its carrier.
    const carrier = ball.owner;
    ball.x = carrier.x + Math.cos(carrier.face) * (PLAYER_R + BALL_R + 2);
    ball.y = carrier.y + Math.sin(carrier.face) * (PLAYER_R + BALL_R + 2);
    ball.x = clamp(ball.x, PITCH.x + 2, PITCH_RIGHT - 2);
    ball.y = clamp(ball.y, PITCH.y + 2, PITCH_BOTTOM - 2);
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 8) ball.trail.shift();
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();

  // Goal mouths: the ball may cross the line between the posts. A goal is
  // the whole ball over the line; outside the mouth the line is a wall.
  const inMouth = ball.y > PITCH_CY - GOAL_HALF + BALL_R && ball.y < PITCH_CY + GOAL_HALF - BALL_R;
  if (ball.x - BALL_R <= PITCH.x && ball.vx < 0) {
    if (inMouth) {
      if (ball.x + BALL_R < PITCH.x) {
        onGoal(world, 'azure'); // Azure attacked the left goal
        return;
      }
    } else {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
  }
  if (ball.x + BALL_R >= PITCH_RIGHT && ball.vx > 0) {
    if (inMouth) {
      if (ball.x - BALL_R > PITCH_RIGHT) {
        onGoal(world, 'ember'); // Ember attacked the right goal
        return;
      }
    } else {
      ball.x = PITCH_RIGHT - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }
  if (ball.y - BALL_R <= PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + BALL_R >= PITCH_BOTTOM) {
    ball.y = PITCH_BOTTOM - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  // The posts are round: bounce off them.
  for (const px of [PITCH.x, PITCH_RIGHT]) {
    for (const py of [PITCH_CY - GOAL_HALF, PITCH_CY + GOAL_HALF]) {
      const d = dist(ball.x, ball.y, px, py);
      const min = BALL_R + POST_R;
      if (d < min && d > 0.01) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.8;
          ball.vy *= 0.8;
        }
        ball.x = px + nx * min;
        ball.y = py + ny * min;
      }
    }
  }

  // The keeper is solid: a fast ball is parried, a slow one is trapped by the
  // pickup rule below. Without this every on-target shot scores — the ball
  // would fly straight through the keeper standing in its path.
  for (const p of world.players) {
    if (p.role !== 'gk') continue;
    const d = dist(ball.x, ball.y, p.x, p.y);
    const min = BALL_R + 16;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (d < min && d > 0.01 && speed > PICKUP_SPEED) {
      const nx = (ball.x - p.x) / d;
      const ny = (ball.y - p.y) / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * 0.5;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.5;
      }
      ball.x = p.x + nx * min;
      ball.y = p.y + ny * min;
      p.shootCd = 0.6; // brief recovery so the parried ball is not re-trapped at once
      spawnDust(world, ball.x, ball.y, 4);
    }
  }

  // A slow loose ball is trapped by the nearest player.
  if (speed < PICKUP_SPEED) {
    let best = null;
    let bestD = Infinity;
    for (const p of world.players) {
      if (p.shootCd > 0.25) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < PICKUP_DIST) {
      ball.owner = best;
      ball.lastTouch = best.team;
      ball.vx = 0;
      ball.vy = 0;
    }
  }
}

// ---- main step -------------------------------------------------------------

export function updateWorld(world, input, sounds, dt) {
  world.time += dt;
  // The keepers' memory of the ball: a quarter-second of heights, so their
  // positioning always lags the real ball (see updateGoalkeeper).
  world.gkMemory.push({ t: world.time, y: world.ball.y });
  while (world.gkMemory.length > 0 && world.time - world.gkMemory[0].t > 0.25) {
    world.gkMemory.shift();
  }
  for (const p of world.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.shootCd = Math.max(0, p.shootCd - dt);
  }
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.4);
  if (world.crowdWave > 0) {
    world.crowdWave = Math.max(0, world.crowdWave - dt * 0.22);
    world.crowdWaveX += dt * 420;
  }
  if (world.messageT > 0) world.messageT -= dt;
  updateParticles(world, dt);

  if (world.screen === SCREEN_TITLE) {
    // Enter (or a click) kicks off; the formation waits behind the title card.
    if (input.pressed.has('Enter') || input.consumeClick()) {
      world.screen = SCREEN_PLAY;
      sounds.unlock();
      sounds.whistle(1);
    }
    return;
  }

  if (world.screen === SCREEN_GOAL) {
    world.goalTimer -= dt;
    updateBall(world, dt);
    if (world.goalTimer <= 0) {
      const conceding = world.goalScorer === 'ember' ? 'azure' : 'ember';
      resetKickoff(world, conceding);
      world.screen = SCREEN_PLAY;
      world.goalScorer = null;
    }
    return;
  }

  if (world.screen === SCREEN_FULLTIME) {
    if (input.pressed.has('KeyR') || input.pressed.has('Enter')) {
      restartMatch(world);
      sounds.whistle(1);
      return;
    }
    const click = input.consumeClick();
    if (click) {
      const b = world.playAgain;
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        restartMatch(world);
        sounds.whistle(1);
      }
    }
    return;
  }

  // SCREEN_PLAY
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.screen = SCREEN_FULLTIME;
    world.charging = false;
    world.shootCharge = 0;
    const e = world.score.ember;
    const a = world.score.azure;
    world.resultText =
      e > a ? 'Ember FC take the Dusk Cup!' : a > e ? 'Azure FC take the Dusk Cup!' : 'All square — honours shared under the lights.';
    sounds.whistle(3);
    return;
  }

  // Who do I control? The Ember player nearest the ball (the owner, when we have it).
  const owner = world.ball.owner;
  if (owner && owner.team === 'ember') world.controlled = owner;
  else {
    const near = nearestOutfielder(world, 'ember', world.ball.x, world.ball.y);
    if (near) world.controlled = near;
  }

  updateControlled(world, input, dt);
  for (const p of world.players) {
    if (p === world.controlled) continue;
    if (p.role === 'gk') updateGoalkeeper(world, p, dt);
    else updateOutfielderAI(world, p, dt);
  }
  updateBall(world, dt);
  // NOTE: main.js calls input.endFrame() after every step, so pressed keys
  // never leak from one screen (title / goal / full time) into the next.
}
