// The game's rules and state, with no drawing and no browser in it: the
// turkey's run, the farmer chasing behind, the obstacles, pickups and falling
// carving knives, the three stages, hiding in haystacks, dashing, score,
// lives and the escape. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.

import {
  DASH,
  FARMER,
  FIELD,
  GOAL_METRES,
  LIVES,
  PICKUP,
  POOL_SIZE,
  PX_PER_METRE,
  STAGES,
  TURKEY,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_HAYBALE = 1;
export const KIND_PUMPKIN = 2;
export const KIND_LINE = 3;
export const KIND_RACK = 4;
export const KIND_OVEN = 5;
export const KIND_HAYSTACK = 6;
export const KIND_STUCK_KNIFE = 7;

export const PICKUP_CORN = 0;
export const PICKUP_FEATHER = 1;
export const PICKUP_PIE = 2;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_STAGE = 8;
export const EVENT_HIDE = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_JUMP = 64;
export const EVENT_DASH = 128;

const LOW_CLEARANCE = 44; // hanging things end this far above the ground: a standing turkey (58 tall) hits them, a sliding one (34 tall) passes under
const LINE_TOP = 150; // how high a clothesline or knife rack hangs above the ground

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function obstacleSize(kind) {
  switch (kind) {
    case KIND_FENCE: return { w: 46, h: 72 };
    case KIND_HAYBALE: return { w: 76, h: 66 };
    case KIND_PUMPKIN: return { w: 56, h: 46 };
    case KIND_LINE: return { w: 110, h: LINE_TOP };
    case KIND_RACK: return { w: 110, h: LINE_TOP };
    case KIND_OVEN: return { w: 96, h: 100 };
    case KIND_HAYSTACK: return { w: 120, h: 130 };
    default: return { w: 26, h: 70 };
  }
}

function isLow(kind) {
  return kind === KIND_LINE || kind === KIND_RACK;
}

export function createWorld(random) {
  const player = {
    x: TURKEY.homeX, y: FIELD.groundY - TURKEY.height,
    width: TURKEY.width, height: TURKEY.height,
    vy: 0, onGround: true, jumps: 0, sliding: false,
    hidden: false, hiddenTimer: 0, invulnerable: 0, runPhase: 0,
  };
  const obstacles = [];
  const pickups = [];
  const knives = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false });
    pickups.push({ active: false, kind: PICKUP_CORN, x: 0, y: 0, width: 0, height: 0, bob: 0 });
    knives.push({ active: false, state: 'warn', x: 0, y: 0, vy: 0, timer: 0 });
  }
  const messages = [];
  for (let i = 0; i < 8; i += 1) messages.push({ active: false, text: '', x: 0, y: 0, life: 0, color: '#fff6e0' });

  const state = {
    player, obstacles, pickups, knives, messages,
    scroll: 0, distance: 0, score: 0, pickupScore: 0, stageBonus: 0,
    lives: LIVES, gap: FARMER.gapStart, stageIndex: 0, stageName: STAGES[0].name,
    speed: STAGES[0].speed, time: 0, dashTimer: 0, dashCooldown: 0,
    nextSpawnAt: 900, knifeTimer: 6, lastHitAt: -99, over: false, frontier: 0,
    escaped: false, caught: false, spotted: 0, hideFlash: 0,
  };

  function message(text, x, y, color) {
    for (const m of messages) {
      if (m.active) continue;
      m.active = true;
      m.text = text;
      m.x = x;
      m.y = y;
      m.life = 1.1;
      m.color = color;
      return;
    }
  }

  function reset() {
    player.x = TURKEY.homeX;
    player.y = FIELD.groundY - TURKEY.height;
    player.vy = 0;
    player.onGround = true;
    player.jumps = 0;
    player.sliding = false;
    player.hidden = false;
    player.hiddenTimer = 0;
    player.invulnerable = 0;
    for (const o of obstacles) o.active = false;
    for (const p of pickups) p.active = false;
    for (const k of knives) k.active = false;
    for (const m of messages) m.active = false;
    state.scroll = 0;
    state.distance = 0;
    state.score = 0;
    state.pickupScore = 0;
    state.stageBonus = 0;
    state.lives = LIVES;
    state.gap = FARMER.gapStart;
    state.stageIndex = 0;
    state.stageName = STAGES[0].name;
    state.speed = STAGES[0].speed;
    state.time = 0;
    state.dashTimer = 0;
    state.dashCooldown = 0;
    state.nextSpawnAt = 900;
    state.frontier = 0;
    state.knifeTimer = 6;
    state.lastHitAt = -99;
    state.over = false;
    state.escaped = false;
    state.caught = false;
    state.spotted = 0;
    state.hideFlash = 0;
  }

  function freeObstacle() {
    for (const o of obstacles) if (!o.active) return o;
    return null;
  }
  function freePickup() {
    for (const p of pickups) if (!p.active) return p;
    return null;
  }
  function freeKnife() {
    for (const k of knives) if (!k.active) return k;
    return null;
  }

  function spawnObstacle(kind, x) {
    const o = freeObstacle();
    if (o === null) return null;
    const size = obstacleSize(kind);
    o.active = true;
    o.kind = kind;
    o.width = size.w;
    o.height = size.h;
    o.x = x;
    o.y = isLow(kind) ? FIELD.groundY - LINE_TOP : FIELD.groundY - size.h;
    o.passed = false;
    return o;
  }

  function spawnPickup(kind, x, y) {
    const p = freePickup();
    if (p === null) return;
    const size = kind === PICKUP_CORN ? PICKUP.corn.size : kind === PICKUP_FEATHER ? PICKUP.feather.size : PICKUP.pie.size;
    p.active = true;
    p.kind = kind;
    p.width = size;
    p.height = size;
    p.x = x;
    p.y = y;
    p.bob = random() * Math.PI * 2;
  }

  function spawnCornArc(x, topY) {
    spawnPickup(PICKUP_CORN, x - 44, topY + 34);
    spawnPickup(PICKUP_CORN, x, topY);
    spawnPickup(PICKUP_CORN, x + 44, topY + 34);
  }

  function spawnCornLine(x, count) {
    for (let i = 0; i < count; i += 1) spawnPickup(PICKUP_CORN, x + i * 44, FIELD.groundY - 60);
  }

  function stageSets(stageIndex) {
    if (stageIndex === 0) return [KIND_FENCE, KIND_FENCE, KIND_HAYBALE, KIND_PUMPKIN, KIND_LINE, KIND_HAYSTACK];
    if (stageIndex === 1) return [KIND_HAYBALE, KIND_FENCE, KIND_RACK, KIND_LINE, KIND_HAYSTACK, KIND_PUMPKIN];
    return [KIND_OVEN, KIND_RACK, KIND_OVEN, KIND_LINE, KIND_HAYBALE, KIND_FENCE];
  }

  function spawnPattern() {
    // The next pattern starts past everything this one puts down: the gap
    // is measured from the furthest obstacle, not from the scroll, so a
    // pair's second obstacle can never end up on top of the next pattern's
    // first one (that used to build a wall nothing could jump).
    const x = Math.max(state.scroll + FIELD.width + 120 + random() * 160, state.frontier + 80);
    const roll = random();
    const sets = stageSets(state.stageIndex);
    const kind = sets[Math.floor(random() * sets.length)];
    let farX = x;
    const track = (o) => {
      if (o !== null) farX = Math.max(farX, o.x + o.width);
    };
    if (roll < 0.55) {
      track(spawnObstacle(kind, x));
      if ((kind === KIND_FENCE || kind === KIND_HAYBALE || kind === KIND_PUMPKIN) && random() < 0.7) {
        spawnCornArc(x + obstacleSize(kind).w / 2 - 13, FIELD.groundY - 210);
      }
      if (kind === KIND_HAYSTACK && random() < 0.5) spawnPickup(PICKUP_FEATHER, x + 130, FIELD.groundY - 260);
    } else if (roll < 0.75) {
      track(spawnObstacle(kind, x));
      const kind2 = sets[Math.floor(random() * sets.length)];
      track(spawnObstacle(kind2, x + 460 + random() * 140));
      if (random() < 0.5) spawnCornLine(x + 220, 3);
    } else if (roll < 0.9) {
      spawnCornLine(x, 4 + Math.floor(random() * 3));
      farX = Math.max(farX, x + 260);
      if (random() < 0.25) spawnPickup(PICKUP_FEATHER, x + 260, FIELD.groundY - 250);
    } else {
      track(spawnObstacle(kind, x));
      spawnPickup(PICKUP_PIE, x + 200, FIELD.groundY - 60);
      farX = Math.max(farX, x + 230);
    }
    state.frontier = farX;
    state.nextSpawnAt = farX + 460 + random() * 240;
  }

  function spawnKnife() {
    const k = freeKnife();
    if (k === null) return;
    k.active = true;
    k.state = 'warn';
    k.x = state.scroll + 500 + random() * (FIELD.width - 600);
    k.y = -90;
    k.vy = 0;
    k.timer = 0.55;
  }

  function hurt(events) {
    state.lives -= 1;
    state.gap = Math.max(0, state.gap - FARMER.hitLoss);
    state.lastHitAt = state.time;
    state.spotted = 0.9;
    player.invulnerable = TURKEY.invulnerable;
    message('OUCH!', player.x + 10, player.y - 30, '#ff5a4b');
    if (state.lives <= 0 || state.gap <= 0) {
      state.over = true;
      state.caught = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function playerBox() {
    const h = player.sliding && player.onGround ? TURKEY.slideHeight : TURKEY.height;
    return { x: player.x + 6, y: player.y + (TURKEY.height - h), width: TURKEY.width - 12, height: h };
  }

  /**
   * One fixed step. `input` is { direction, sliding, jump, dash } where jump
   * and dash are edge-triggered (true only on the step the press arrived).
   * With `harmless` set (the title screen's backdrop) things scroll past but
   * nothing can hurt the turkey and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;

    const stageIndex = state.distance >= STAGES[2].from ? 2 : state.distance >= STAGES[1].from ? 1 : 0;
    if (stageIndex !== state.stageIndex) {
      state.stageIndex = stageIndex;
      state.stageName = STAGES[stageIndex].name;
      state.stageBonus += STAGES[stageIndex].bonus;
      message(`${STAGES[stageIndex].name.toUpperCase()}!  +${STAGES[stageIndex].bonus}`, FIELD.width / 2 - 90, 220, '#ffd94d');
      events |= EVENT_STAGE;
    }
    const baseSpeed = STAGES[state.stageIndex].speed;
    if (input.dash && state.dashCooldown <= 0) {
      state.dashTimer = DASH.seconds;
      state.dashCooldown = DASH.cooldown;
      events |= EVENT_DASH;
    }
    if (state.dashTimer > 0) state.dashTimer -= dt;
    if (state.dashCooldown > 0) state.dashCooldown -= dt;
    const speed = baseSpeed * (state.dashTimer > 0 ? DASH.speed : 1);
    state.speed = speed;
    state.scroll += speed * dt;
    state.distance = state.scroll / PX_PER_METRE;

    if (state.distance >= GOAL_METRES) {
      state.over = true;
      state.escaped = true;
      return events | EVENT_OVER | EVENT_ESCAPED;
    }

    // The farmer slowly loses ground while the turkey runs clean, and gains
    // it back the moment the turkey stumbles.
    if (!harmless && state.time - state.lastHitAt > FARMER.regenDelay) {
      state.gap = Math.min(FARMER.gapMax, state.gap + FARMER.regenPerSecond * dt);
    }

    // Horizontal steering: the turkey can dodge sideways within its lane.
    player.x += input.direction * TURKEY.moveSpeed * dt;
    player.x = Math.min(TURKEY.maxX, Math.max(TURKEY.minX, player.x));

    // Jumping (with one double jump) and sliding; sliding in the air slams down.
    player.sliding = input.sliding && player.onGround;
    if (input.jump && !player.hidden) {
      if (player.onGround) {
        player.vy = TURKEY.jumpVelocity;
        player.onGround = false;
        player.jumps = 1;
        events |= EVENT_JUMP;
      } else if (player.jumps < TURKEY.maxJumps) {
        player.vy = TURKEY.doubleJumpVelocity;
        player.jumps += 1;
        events |= EVENT_JUMP;
      }
    }
    if (input.sliding && !player.onGround) player.vy = Math.max(player.vy, 950);
    player.vy += TURKEY.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY - TURKEY.height) {
      player.y = FIELD.groundY - TURKEY.height;
      player.vy = 0;
      player.onGround = true;
      player.jumps = 0;
    } else {
      player.onGround = false;
    }
    player.runPhase += dt * (player.onGround ? speed / 34 : 0);

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.hiddenTimer > 0) {
      player.hiddenTimer -= dt;
      if (player.hiddenTimer <= 0) {
        player.hidden = false;
        player.invulnerable = Math.max(player.invulnerable, 0.6);
      }
    }
    if (state.spotted > 0) state.spotted -= dt;
    if (state.hideFlash > 0) state.hideFlash -= dt;

    // Spawning ahead of the screen.
    if (state.scroll + FIELD.width > state.nextSpawnAt) spawnPattern();
    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnife();
      const harder = state.stageIndex === 2 ? 3.2 : state.stageIndex === 1 ? 4.2 : 5.5;
      state.knifeTimer = harder + random() * 2.5;
    }

    const box = playerBox();

    // Obstacles: collision, hiding, and passing them by.
    for (const o of obstacles) {
      if (!o.active) continue;
      if (o.x + o.width < state.scroll - 200) {
        o.active = false;
        continue;
      }
      if (harmless) continue;
      const sx = o.x - state.scroll;
      // A low obstacle (clothesline, knife rack) hangs from above: its
      // collision is the hanging part itself, from the line down to where
      // the clothes end — the gap underneath is open, and a sliding turkey
      // (34 tall) fits through it while a standing one (58 tall) does not.
      const screen = isLow(o.kind)
        ? { x: sx, y: o.y, width: o.width, height: LINE_TOP - LOW_CLEARANCE }
        : { x: sx, y: o.y, width: o.width, height: o.height };
      if (player.hidden) {
        if (!o.passed && sx + o.width < player.x) o.passed = true;
        continue;
      }
      if (o.kind === KIND_HAYSTACK && player.sliding && player.onGround && overlaps(box, screen)) {
        player.hidden = true;
        player.hiddenTimer = 1.2;
        state.gap = Math.min(FARMER.gapMax, state.gap + FARMER.hideGain);
        state.hideFlash = 1;
        message('HIDDEN!', player.x + 10, player.y - 40, '#7ddb6a');
        events |= EVENT_HIDE;
        continue;
      }
      if (player.invulnerable > 0) {
        if (!o.passed && sx + o.width < player.x) o.passed = true;
        continue;
      }
      if (overlaps(box, screen)) {
        o.active = false;
        events = hurt(events);
        if (events & EVENT_OVER) return events;
      } else if (!o.passed && sx + o.width < player.x) {
        o.passed = true;
      }
    }

    // Falling carving knives: warned, then dropped, then stuck in the ground.
    for (const k of knives) {
      if (!k.active) continue;
      const sx = k.x - state.scroll;
      if (k.state === 'warn') {
        k.timer -= dt;
        if (k.timer <= 0) {
          k.state = 'fall';
          k.vy = 0;
        }
      } else if (k.state === 'fall') {
        k.vy += 5200 * dt;
        k.y += k.vy * dt;
        if (!harmless && player.invulnerable === 0 && !player.hidden) {
          const blade = { x: sx + 4, y: k.y, width: 18, height: 74 };
          if (overlaps(box, blade)) {
            k.active = false;
            events = hurt(events);
            if (events & EVENT_OVER) return events;
            continue;
          }
        }
        if (k.y >= FIELD.groundY - 70) {
          k.y = FIELD.groundY - 70;
          k.state = 'stuck';
          k.timer = 2.2;
          const stuck = spawnObstacle(KIND_STUCK_KNIFE, k.x);
          if (stuck !== null) stuck.y = FIELD.groundY - 70;
        }
      } else if (sx < -200 || sx > FIELD.width + 400) {
        k.active = false;
      }
      if (k.state === 'stuck') {
        k.timer -= dt;
        if (k.timer <= 0) k.active = false;
      }
      if (sx < -300) k.active = false;
    }

    // Pickups: bob, collect, score.
    for (const p of pickups) {
      if (!p.active) continue;
      p.bob += dt * 4;
      const sx = p.x - state.scroll;
      if (sx < -100) {
        p.active = false;
        continue;
      }
      if (harmless) continue;
      const bobY = Math.sin(p.bob) * 4;
      if (!player.hidden && overlaps(box, { x: sx, y: p.y + bobY, width: p.width, height: p.height })) {
        p.active = false;
        const points = p.kind === PICKUP_CORN ? PICKUP.corn.points : p.kind === PICKUP_FEATHER ? PICKUP.feather.points : PICKUP.pie.points;
        state.pickupScore += points;
        if (p.kind === PICKUP_CORN) state.gap = Math.min(FARMER.gapMax, state.gap + FARMER.cornGain);
        message(`+${points}`, sx, p.y - 10, p.kind === PICKUP_CORN ? '#f2c94c' : '#ffd94d');
        events |= EVENT_PICKUP;
      }
    }

    for (const m of messages) {
      if (!m.active) continue;
      m.life -= dt;
      m.y -= 26 * dt;
      if (m.life <= 0) m.active = false;
    }

    state.score = Math.floor(state.distance) + state.pickupScore + state.stageBonus;
    return events;
  }

  reset();
  return { state, reset, step };
}
