// Dusk Cup — boot the game and run the loop.
// One job: wire the canvas, input, world and renderer together, then step it.

import { VIEW_H, VIEW_W } from './config.js';
import { createInput } from './input.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';
import { createSoundBank } from './audio.js';
import { createWorld, updateWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const world = createWorld();
const input = createInput(canvas);
const sounds = createSoundBank();

// A screenshot scene (?shot=kickoff|action|goal|fulltime) stages a real match
// state before the first frame, so the render loop paints exactly that moment.
// While a shot is staged the world is frozen: the same query always paints
// the same frame, and no tackle can rewrite the scene before the capture.
const shot = new URLSearchParams(window.location.search).get('shot');
const frozenShot = !!shot;
if (shot) stageShot(shot, world);

// Fixed-step loop: the match advances in 1/60s slices no matter the display.
let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;
const status = document.getElementById('status');

function frame(now) {
  const elapsed = Math.min(250, now - last);
  last = now;
  if (!frozenShot) {
    acc += elapsed;
    while (acc >= STEP) {
      updateWorld(world, input, sounds, STEP / 1000);
      input.endFrame();
      acc -= STEP;
    }
  }
  renderWorld(ctx, world);
  if (status) {
    status.textContent = `Dusk Cup: Ember FC ${world.score.ember}, Azure FC ${world.score.azure}, ${world.clock.toFixed(0)} seconds left.`;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
