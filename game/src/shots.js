// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (jump the fences, slide under the lines,
// hide in a haystack when the farmer is close, dash past a falling knife),
// so the frame is what a real game looks like and the same seed always
// gives the same frame.
import { FIELD, PX_PER_METRE, STEP } from './config.js';
import {
  EVENT_OVER, KIND_HAYSTACK, KIND_LINE, KIND_OVEN, KIND_RACK, KIND_STUCK_KNIFE,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const KITCHEN_SECONDS = 7;
const END_LIMIT_SECONDS = 600;

const LOW_KINDS = new Set([KIND_LINE, KIND_RACK]);

function screenX(entity, state) {
  return entity.x - state.scroll;
}

/** The nearest obstacle the turkey has not passed yet, in screen pixels. */
function nearestObstacle(state) {
  let best = null;
  let bestX = Infinity;
  for (const o of state.obstacles) {
    if (!o.active || o.passed) continue;
    const sx = screenX(o, state);
    if (sx + o.width < state.player.x - 10) continue;
    if (sx < bestX) {
      bestX = sx;
      best = o;
    }
  }
  return best;
}

/** A knife about to land on the turkey, if any: warned or already falling. */
function knifeThreat(state) {
  for (const k of state.knives) {
    if (!k.active || (k.state !== 'fall' && k.state !== 'warn')) continue;
    const sx = screenX(k, state);
    // The warning lasts half a second before the knife drops: steer clear
    // while it is still high, not once it is already falling.
    if (Math.abs(sx + 13 - (state.player.x + 32)) < 110) return k;
  }
  return null;
}

/**
 * One step of input for the autopilot. `skill` is how far ahead, in pixels,
 * it reacts: the play scenes react early and keep all their lives; the end
 * scene reacts late, so it is caught out once the run speeds up.
 * Obstacles always win over a knife dodge: steering away from a knife must
 * never carry the turkey into a fence.
 */
export function autopilot(state, skill) {
  const player = state.player;
  const input = { direction: 0, sliding: false, jump: false, dash: false };
  const o = nearestObstacle(state);
  const obstacleNear = o !== null && (screenX(o, state) - (player.x + player.width)) < 260;
  if (o !== null) {
    const sx = screenX(o, state);
    const gap = sx - (player.x + player.width);
    if (LOW_KINDS.has(o.kind)) {
      if (gap < skill * 0.7 && player.onGround) input.sliding = true;
    } else if (o.kind === KIND_HAYSTACK && state.gap < 55) {
      if (gap < skill * 0.7 && player.onGround) input.sliding = true;
    } else {
      // Tall obstacles get an earlier jump: a haystack or an oven needs the
      // whole jump, and a late one lands the turkey on top of it.
      const trigger = (o.kind === KIND_HAYSTACK || o.kind === KIND_OVEN) ? skill + 80 : skill;
      if (gap < trigger && gap > -20) {
        if (player.onGround) {
          input.jump = true;
        } else if (player.jumps < 2 && o.kind !== KIND_STUCK_KNIFE) {
          const top = o.y;
          if (player.y + player.height > top + 10) input.jump = true;
        }
      }
    }
  }
  const knife = knifeThreat(state);
  if (knife !== null && !obstacleNear) {
    const sx = screenX(knife, state);
    input.direction = sx + 13 > player.x + 32 ? -1 : 1;
    if (knife.state === 'fall' && Math.abs(sx + 13 - (player.x + 32)) < 46) input.dash = true;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other
 * name is start) and return the screen to draw over it and the best score
 * to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  // A staged scene is painted, not played: the turkey is never caught
  // mid-blink after a hit, so it is always visible in the picture.
  const finish = () => {
    state.player.invulnerable = 0;
  };
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(state, 260), true);
    }
    finish();
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    // Jump the run into the kitchen stage, then play a few seconds of it.
    state.scroll = 820 * PX_PER_METRE;
    state.distance = 820;
    state.nextSpawnAt = state.scroll + 300;
    state.knifeTimer = 1.5;
    for (let i = 0; i < KITCHEN_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(state, 300), false) & EVENT_OVER) break;
    }
    finish();
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skill = name === 'end' ? 110 : 340;
  for (let i = 0; i < limit / STEP; i += 1) {
    // The end scene plays well for a while, then the player gives up: the
    // turkey runs on into the next fence, and the farmer catches it. That is
    // a real game over, reached by the real rules.
    const input = name === 'end' && i > 14 / STEP
      ? { direction: 0, sliding: false, jump: false, dash: false }
      : autopilot(state, skill);
    if (world.step(STEP, input, false) & EVENT_OVER) break;
  }
  const over = state.over;
  finish();
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
