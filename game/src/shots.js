// Dusk Cup — the screenshot scenes behind ?shot=kickoff|action|goal|fulltime.
// Each one sets a real match state (never a mock-up) and lets the normal
// render loop paint it, so every screenshot is what the game really looks like.
// Same query, same frame.

import { BALL_R, GOAL_PAUSE_SECONDS, PITCH_CX, PITCH_CY, PITCH_RIGHT, PLAYER_R } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, nearestOutfielder, resetKickoff } from './world.js';

function placePlayer(world, teamKey, num, x, y, face) {
  const p = world.players.find((q) => q.team === teamKey && q.num === num);
  if (!p) return null;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  if (face !== undefined) p.face = face;
  return p;
}

function seedConfetti(world, count) {
  const colors = ['#ffb347', '#ff5a3c', '#7cc4ff', '#ffffff', '#ffd94d', '#ff8ad8'];
  for (let i = 0; i < count; i++) {
    world.particles.push({
      kind: 'confetti',
      x: 60 + Math.random() * 1160,
      y: 60 + Math.random() * 260,
      vx: (Math.random() - 0.5) * 60,
      vy: 60 + Math.random() * 120,
      life: 2.4,
      maxLife: 3.0,
      size: 4 + Math.random() * 5,
      color: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 6,
    });
  }
}

export function stageShot(name, world) {
  resetKickoff(world, 'ember');
  world.particles = [];
  world.flash = 0;
  world.crowdWave = 0;

  if (name === 'action') {
    // Mid-match: Ember's No. 9 dribbling through the middle, two Azure shirts
    // closing in, a teammate open on the right. 1-0, 1:23 left on the clock.
    world.screen = SCREEN_PLAY;
    world.clock = 83;
    world.score.ember = 1;
    world.score.azure = 0;
    placePlayer(world, 'ember', 1, 78, 390);
    placePlayer(world, 'ember', 2, 330, 260);
    placePlayer(world, 'ember', 3, 330, 520);
    placePlayer(world, 'ember', 4, 560, 470, 0);
    const striker = placePlayer(world, 'ember', 9, 700, 360, 0);
    placePlayer(world, 'azure', 1, 1202, 390);
    placePlayer(world, 'azure', 2, 790, 300, Math.PI);
    placePlayer(world, 'azure', 3, 820, 440, Math.PI);
    placePlayer(world, 'azure', 4, 620, 300, Math.PI);
    placePlayer(world, 'azure', 9, 560, 430, Math.PI);
    if (striker) {
      world.ball.owner = striker;
      world.ball.lastTouch = 'ember';
      world.controlled = striker;
      striker.sprinting = true;
      // The staged frame is frozen, so put the ball at the carrier's feet now
      // (updateBall would do this on the first live step).
      world.ball.x = striker.x + Math.cos(striker.face) * (PLAYER_R + BALL_R + 2);
      world.ball.y = striker.y + Math.sin(striker.face) * (PLAYER_R + BALL_R + 2);
    }
    world.ball.vx = 0;
    world.ball.vy = 0;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    // The moment after the winner: the ball in the net, the GOAL! banner up,
    // confetti falling and the crowd wave rolling. 2-1, 0:47 left.
    world.screen = SCREEN_GOAL;
    world.clock = 47;
    world.score.ember = 2;
    world.score.azure = 1;
    world.goalScorer = 'ember';
    world.lastGoalText = 'GOAL!  EMBER FC';
    world.goalTimer = GOAL_PAUSE_SECONDS - 0.9; // banner already up, still 2.1s to run
    world.flash = 0.25;
    world.crowdWave = 1;
    world.crowdWaveX = 320;
    placePlayer(world, 'ember', 1, 78, 390);
    placePlayer(world, 'ember', 2, 330, 260);
    placePlayer(world, 'ember', 3, 330, 520);
    placePlayer(world, 'ember', 4, 760, 300, 0);
    placePlayer(world, 'ember', 9, 1080, 380, 0);
    placePlayer(world, 'azure', 1, 1180, 420, Math.PI);
    placePlayer(world, 'azure', 2, 980, 300, Math.PI);
    placePlayer(world, 'azure', 3, 980, 500, Math.PI);
    placePlayer(world, 'azure', 4, 760, 460, Math.PI);
    placePlayer(world, 'azure', 9, 640, 390, Math.PI);
    world.ball.owner = null;
    world.ball.x = PITCH_RIGHT + 12;
    world.ball.y = PITCH_CY + 8;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.trail = [];
    seedConfetti(world, 150);
    return { screen: SCREEN_GOAL };
  }

  if (name === 'fulltime') {
    // The final whistle: the result panel over the pitch. Ember take it 3-2.
    world.screen = SCREEN_FULLTIME;
    world.clock = 0;
    world.score.ember = 3;
    world.score.azure = 2;
    world.resultText = 'Ember FC take the Dusk Cup!';
    placePlayer(world, 'ember', 1, 78, 390);
    placePlayer(world, 'ember', 2, 300, 250);
    placePlayer(world, 'ember', 3, 300, 530);
    placePlayer(world, 'ember', 4, 520, 390);
    placePlayer(world, 'ember', 9, 640, 360);
    placePlayer(world, 'azure', 1, 1202, 390);
    placePlayer(world, 'azure', 2, 980, 250);
    placePlayer(world, 'azure', 3, 980, 530);
    placePlayer(world, 'azure', 4, 760, 390);
    placePlayer(world, 'azure', 9, 660, 420);
    world.ball.owner = null;
    world.ball.x = PITCH_CX;
    world.ball.y = PITCH_CY;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.trail = [];
    return { screen: SCREEN_FULLTIME };
  }

  // Default: the kick-off title card over the waiting formation.
  world.screen = SCREEN_TITLE;
  world.clock = 120;
  world.score.ember = 0;
  world.score.azure = 0;
  world.controlled = nearestOutfielder(world, 'ember', world.ball.x, world.ball.y);
  return { screen: SCREEN_TITLE };
}
