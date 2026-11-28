// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Every character and prop is drawn
// in code (flat shapes, canvas text): the turkey, the farmer, the farmyard,
// the barn, the kitchen, the oven and the carving knives.

import { DASH, FIELD, FONT, GOAL_METRES, LIVES, PALETTE, PX_PER_METRE, TURKEY } from './config.js';
import {
  KIND_FENCE, KIND_HAYBALE, KIND_HAYSTACK, KIND_LINE, KIND_OVEN, KIND_PUMPKIN,
  KIND_RACK, KIND_STUCK_KNIFE, PICKUP_CORN, PICKUP_FEATHER, PICKUP_PIE,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 760, top: 110, line: 36, bottom: 76 };

function hash(n) {
  let h = (n * 374761393 + 668265263) ^ (n >> 13);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  // ---- scenery ----

  function drawSky(state) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    if (state.stageIndex === 2) {
      g.addColorStop(0, '#f3e2b8');
      g.addColorStop(1, '#e0b878');
    } else {
      g.addColorStop(0, PALETTE.skyTop);
      g.addColorStop(0.55, PALETTE.skyMid);
      g.addColorStop(1, PALETTE.skyLow);
    }
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    circle(1120, 96, 46, PALETTE.sun);
    circle(1120, 96, 58, 'rgba(255, 243, 176, 0.35)');
    // Clouds drift slower than the world: parallax.
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 340 - state.scroll * 0.25) % (FIELD.width + 320) + FIELD.width + 320) % (FIELD.width + 320) - 160;
      const cy = 60 + i * 36;
      ellipse(cx, cy, 62, 20, PALETTE.cloud);
      ellipse(cx + 34, cy + 6, 44, 16, PALETTE.cloud);
    }
  }

  function drawBackdrop(state) {
    if (state.stageIndex === 2) {
      // The kitchen: tiled wall, a window onto the yard, hanging pots.
      rect(0, 0, FIELD.width, FIELD.groundY, PALETTE.kitchenWall);
      rect(0, FIELD.groundY - 130, FIELD.width, 130, PALETTE.kitchenTile);
      for (let x = 0; x < FIELD.width; x += 64) {
        for (let y = FIELD.groundY - 130; y < FIELD.groundY; y += 64) {
          context.strokeStyle = 'rgba(120, 40, 20, 0.25)';
          context.strokeRect(x, y, 64, 64);
        }
      }
      rect(880, 90, 240, 170, '#7a4a26');
      rect(896, 106, 208, 138, '#ffd98a');
      ellipse(960, 150, 34, 30, PALETTE.sun);
      ellipse(1060, 210, 44, 18, PALETTE.cloud);
      for (let i = 0; i < 4; i += 1) {
        const px = 120 + i * 130;
        context.strokeStyle = '#5a3a22';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(px, 60);
        context.lineTo(px, 96);
        context.stroke();
        circle(px, 116, 22, '#3a3a44');
        circle(px, 116, 14, '#20202a');
      }
      return;
    }
    // Rolling hills, then the farm's own buildings.
    ellipse(240, FIELD.groundY, 420, 120, PALETTE.hillFar);
    ellipse(900, FIELD.groundY, 520, 150, PALETTE.hillFar);
    ellipse(620, FIELD.groundY, 460, 90, PALETTE.hillNear);
    if (state.stageIndex === 1) {
      // The big red barn.
      rect(880, 330, 300, 290, PALETTE.barn);
      context.fillStyle = PALETTE.barnRoof;
      context.beginPath();
      context.moveTo(860, 330);
      context.lineTo(1030, 220);
      context.lineTo(1200, 330);
      context.closePath();
      context.fill();
      rect(990, 470, 80, 150, PALETTE.barnRoof);
      context.strokeStyle = '#fff6e0';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(990, 470);
      context.lineTo(1070, 620);
      context.moveTo(1070, 470);
      context.lineTo(990, 620);
      context.stroke();
      circle(1030, 300, 26, '#fff6e0');
    } else {
      // A distant farmhouse and windmill in the farmyard.
      rect(920, 430, 180, 190, '#e8d9b8');
      context.fillStyle = '#a63a2a';
      context.beginPath();
      context.moveTo(900, 430);
      context.lineTo(1010, 350);
      context.lineTo(1120, 430);
      context.closePath();
      context.fill();
    }
    // Fence posts march past along the field.
    const startPost = Math.floor(state.scroll / 130);
    for (let i = startPost; i < startPost + 12; i += 1) {
      const px = i * 130 - state.scroll;
      rect(px, FIELD.groundY - 52, 10, 52, PALETTE.fence);
      rect(px - 8, FIELD.groundY - 52, 26, 8, PALETTE.fence);
    }
  }

  function drawGround(state) {
    if (state.stageIndex === 2) {
      // The kitchen floor: wooden planks instead of the farmyard dirt.
      rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, '#8a6a42');
      context.strokeStyle = 'rgba(60, 40, 20, 0.5)';
      context.lineWidth = 3;
      for (let y = FIELD.groundY + 24; y < FIELD.height; y += 26) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(FIELD.width, y);
        context.stroke();
      }
    } else {
      rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, PALETTE.ground);
      rect(0, FIELD.groundY, FIELD.width, 14, PALETTE.grass);
      rect(0, FIELD.groundY + 14, FIELD.width, 6, PALETTE.grassDark);
    }
    // Grass tufts and pebbles, seeded by their strip so they scroll steadily.
    // The kitchen floor gets none: it is indoors.
    const start = Math.floor(state.scroll / 90);
    for (let i = start; i < start + 16 && state.stageIndex !== 2; i += 1) {
      const px = i * 90 + hash(i) * 60 - state.scroll;
      const py = FIELD.groundY + 30 + hash(i + 50) * 50;
      context.strokeStyle = PALETTE.grassDark;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px, py);
      context.lineTo(px - 5, py - 12);
      context.moveTo(px + 6, py);
      context.lineTo(px + 10, py - 10);
      context.stroke();
    }
    // The freedom gate, standing at the end of the run.
    const gateX = GOAL_METRES * PX_PER_METRE - state.scroll;
    if (gateX > -200 && gateX < FIELD.width + 200) {
      rect(gateX - 14, 300, 28, FIELD.groundY - 300, '#5a3a22');
      rect(gateX + 130, 300, 28, FIELD.groundY - 300, '#5a3a22');
      rect(gateX - 14, 300, 172, 26, '#5a3a22');
      text('FREEDOM', gateX + 72, 262, 26, PALETTE.good, 'center', true);
      ellipse(gateX + 72, 330, 40, 14, PALETTE.good);
    }
  }

  // ---- characters and props ----

  function drawTurkey(player, time) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const run = Math.sin(player.runPhase * 6);
    if (player.sliding && player.onGround) {
      // Sliding low: body flat, tail up behind.
      ellipse(cx, base - 14, 34, 14, PALETTE.turkeyBody);
      for (let i = 0; i < 3; i += 1) {
        context.fillStyle = PALETTE.tail[i];
        context.beginPath();
        context.arc(cx - 30, base - 22, 16 - i * 3, Math.PI * 0.7, Math.PI * 1.6);
        context.fill();
      }
      ellipse(cx + 26, base - 20, 11, 12, PALETTE.head);
      circle(cx + 30, base - 24, 2.5, '#20202a');
      context.fillStyle = PALETTE.beak;
      context.beginPath();
      context.moveTo(cx + 36, base - 22);
      context.lineTo(cx + 48, base - 18);
      context.lineTo(cx + 36, base - 14);
      context.closePath();
      context.fill();
      return;
    }
    const squash = player.onGround ? 1 : 0.92;
    // Tail fan.
    for (let i = 0; i < 4; i += 1) {
      context.fillStyle = PALETTE.tail[i];
      context.save();
      context.translate(cx - 8, base - 26);
      context.rotate(-0.7 + i * 0.45);
      context.beginPath();
      context.ellipse(0, -26, 11, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Legs: running scissor, tucked when airborne.
    context.strokeStyle = PALETTE.beak;
    context.lineWidth = 5;
    context.beginPath();
    if (player.onGround) {
      context.moveTo(cx - 6, base - 8);
      context.lineTo(cx - 6 + run * 10, base);
      context.moveTo(cx + 8, base - 8);
      context.lineTo(cx + 8 - run * 10, base);
    } else {
      context.moveTo(cx - 6, base - 8);
      context.lineTo(cx - 2, base + 2);
      context.moveTo(cx + 8, base - 8);
      context.lineTo(cx + 12, base + 2);
    }
    context.stroke();
    // Body.
    ellipse(cx, base - 24 * squash, 30, 26 * squash, PALETTE.turkeyBody);
    ellipse(cx - 4, base - 18, 16, 14, PALETTE.turkeyDark);
    // Wing, flapping a little in the air.
    const flap = player.onGround ? 0 : Math.sin(time * 14) * 0.35;
    context.save();
    context.translate(cx - 2, base - 26);
    context.rotate(-0.3 - flap);
    ellipse(0, 0, 18, 10, PALETTE.turkeyDark);
    context.restore();
    // Head, beak, wattle, eye.
    ellipse(cx + 20, base - 52, 13, 14, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 30, base - 54);
    context.lineTo(cx + 44, base - 49);
    context.lineTo(cx + 30, base - 44);
    context.closePath();
    context.fill();
    ellipse(cx + 24, base - 38, 4, 7, PALETTE.wattle);
    circle(cx + 24, base - 56, 3, '#20202a');
    // A red headband, because this turkey means it.
    rect(cx + 8, base - 62, 26, 5, PALETTE.wattle);
  }

  function drawFarmer(state) {
    const gap = state.gap;
    const fx = state.player.x - 240 + (100 - gap) * 2.4;
    if (fx < -140) return;
    const base = FIELD.groundY;
    const run = Math.sin(state.time * 11);
    const bob = Math.abs(Math.sin(state.time * 11)) * 4;
    // Legs in overalls, pumping.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(fx + 20, base - 52 - bob);
    context.lineTo(fx + 20 + run * 16, base);
    context.moveTo(fx + 38, base - 52 - bob);
    context.lineTo(fx + 38 - run * 16, base);
    context.stroke();
    // Body: plaid shirt and overalls.
    rect(fx + 8, base - 108 - bob, 52, 58, PALETTE.farmerShirt);
    rect(fx + 12, base - 96 - bob, 44, 46, PALETTE.farmerOveralls);
    // Arms: one reaching for the turkey, one holding the pitchfork.
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(fx + 52, base - 96 - bob);
    context.lineTo(fx + 82, base - 104 - bob + run * 6);
    context.stroke();
    // Pitchfork.
    context.strokeStyle = '#8a6a42';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(fx + 2, base - 150 - bob);
    context.lineTo(fx - 8, base - 40 - bob);
    context.stroke();
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(fx + 2 + i * 9, base - 150 - bob);
      context.lineTo(fx + 2 + i * 9, base - 172 - bob);
      context.stroke();
    }
    // Head and straw hat.
    circle(fx + 34, base - 122 - bob, 17, PALETTE.farmerSkin);
    ellipse(fx + 34, base - 132 - bob, 30, 8, PALETTE.farmerHat);
    rect(fx + 18, base - 152 - bob, 32, 16, PALETTE.farmerHat);
    // Angry eyes and moustache.
    context.strokeStyle = '#20202a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(fx + 24, base - 130 - bob);
    context.lineTo(fx + 32, base - 127 - bob);
    context.moveTo(fx + 44, base - 130 - bob);
    context.lineTo(fx + 36, base - 127 - bob);
    context.stroke();
    rect(fx + 26, base - 114 - bob, 16, 4, '#7a4a26');
    if (state.spotted > 0) {
      text('!', fx + 34, base - 196 - bob, 44, PALETTE.danger, 'center', true);
    }
  }

  function drawKnife(item, state) {
    const sx = item.x - state.scroll;
    if (item.state === 'warn') {
      // The warning: a shadow on the ground and a flashing mark where it will land.
      ellipse(sx + 13, FIELD.groundY + 8, 26, 7, 'rgba(0, 0, 0, 0.35)');
      const blink = Math.floor(state.time * 8) % 2 === 0;
      text('!', sx + 13, FIELD.groundY - 64, 40, blink ? PALETTE.danger : '#fff6e0', 'center', true);
      return;
    }
    if (item.state !== 'fall') return;
    const cx = sx + 13;
    const y = item.y;
    context.save();
    context.translate(cx, y + 36);
    context.rotate(0.12);
    context.fillStyle = PALETTE.knifeHandle;
    rect(-5, -36, 10, 22, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-11, -14);
    context.lineTo(11, -14);
    context.lineTo(0, 36);
    context.closePath();
    context.fill();
    context.restore();
    ellipse(sx + 13, FIELD.groundY + 8, 22, 6, 'rgba(0, 0, 0, 0.3)');
  }

  function drawObstacle(o, state) {
    const sx = o.x - state.scroll;
    if (sx < -220 || sx > FIELD.width + 60) return;
    const y = o.y;
    if (o.kind === KIND_FENCE) {
      rect(sx, y, 8, o.height, PALETTE.fence);
      rect(sx + o.width - 8, y, 8, o.height, PALETTE.fence);
      rect(sx, y + 12, o.width, 9, PALETTE.fence);
      rect(sx, y + 38, o.width, 9, PALETTE.fence);
    } else if (o.kind === KIND_HAYBALE) {
      ellipse(sx + o.width / 2, y + o.height / 2, o.width / 2, o.height / 2, PALETTE.hay);
      context.strokeStyle = PALETTE.hayDark;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(sx + o.width / 2, y + o.height / 2, o.width / 2 - 8, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(sx + 8, y + 14);
      context.lineTo(sx + o.width - 8, y + 14);
      context.moveTo(sx + 8, y + o.height - 14);
      context.lineTo(sx + o.width - 8, y + o.height - 14);
      context.stroke();
    } else if (o.kind === KIND_PUMPKIN) {
      ellipse(sx + o.width / 2, y + o.height / 2, o.width / 2, o.height / 2, PALETTE.pumpkin);
      context.strokeStyle = '#b85a1a';
      context.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.ellipse(sx + o.width / 2 + i * 14, y + o.height / 2, 8, o.height / 2 - 4, 0, 0, Math.PI * 2);
        context.stroke();
      }
      rect(sx + o.width / 2 - 3, y - 10, 6, 12, PALETTE.grassDark);
    } else if (o.kind === KIND_LINE) {
      rect(sx, y, 6, o.height, PALETTE.fence);
      rect(sx + o.width - 6, y, 6, o.height, PALETTE.fence);
      context.strokeStyle = '#3a2a1a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(sx, y + 6);
      context.lineTo(sx + o.width, y + 6);
      context.stroke();
      const clothes = ['#e8e0d0', '#b8452f', '#3a5a8c'];
      for (let i = 0; i < 3; i += 1) {
        const cx = sx + 18 + i * 32;
        rect(cx, y + 8, 24, 98, clothes[i]);
      }
    } else if (o.kind === KIND_RACK) {
      rect(sx, y, 6, o.height, PALETTE.fence);
      rect(sx + o.width - 6, y, 6, o.height, PALETTE.fence);
      rect(sx, y + 10, o.width, 8, '#5a3a22');
      for (let i = 0; i < 3; i += 1) {
        const cx = sx + 16 + i * 34;
        context.fillStyle = PALETTE.knifeBlade;
        context.beginPath();
        context.moveTo(cx, y + 30);
        context.lineTo(cx + 14, y + 30);
        context.lineTo(cx + 7, y + 106);
        context.closePath();
        context.fill();
        rect(cx + 2, y + 18, 10, 12, PALETTE.knifeHandle);
      }
    } else if (o.kind === KIND_OVEN) {
      const flicker = Math.sin(state.time * 9 + sx) * 6;
      rect(sx, y, o.width, o.height, PALETTE.oven);
      rect(sx + 8, y + 10, o.width - 16, 18, '#3a3a44');
      ellipse(sx + o.width / 2, y + 58, 26 + flicker, 20 + flicker, PALETTE.ovenFire);
      ellipse(sx + o.width / 2, y + 58, 14, 11, '#ffe08a');
      rect(sx + o.width - 22, y - 34, 16, 34, '#3a3a44');
      text('HOT!', sx + o.width / 2, y - 30, 20, PALETTE.danger, 'center', true);
    } else if (o.kind === KIND_HAYSTACK) {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.moveTo(sx, y + o.height);
      context.lineTo(sx + 18, y + 22);
      context.quadraticCurveTo(sx + o.width / 2, y - 14, sx + o.width - 18, y + 22);
      context.lineTo(sx + o.width, y + o.height);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.hayDark;
      context.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        context.beginPath();
        context.moveTo(sx + 14 + i * 26, y + o.height - 8);
        context.lineTo(sx + 22 + i * 26, y + 34);
        context.stroke();
      }
      if (state.player.hidden) {
        // Just the tail feathers poking out of the top: the turkey is hiding.
        for (let i = 0; i < 3; i += 1) {
          context.fillStyle = PALETTE.tail[i];
          context.beginPath();
          context.ellipse(sx + o.width / 2 - 16 + i * 16, y + 4, 8, 16, (i - 1) * 0.3, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (o.kind === KIND_STUCK_KNIFE) {
      context.save();
      context.translate(sx + 13, y + 34);
      context.rotate(0.18);
      rect(-5, -34, 10, 20, PALETTE.knifeHandle);
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(-10, -14);
      context.lineTo(10, -14);
      context.lineTo(0, 34);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawPickup(p, state) {
    const sx = p.x - state.scroll;
    if (sx < -60 || sx > FIELD.width + 60) return;
    const y = p.y + Math.sin(p.bob) * 4;
    const cx = sx + p.width / 2;
    const cy = y + p.height / 2;
    if (p.kind === PICKUP_CORN) {
      ellipse(cx, cy, 9, 14, PALETTE.corn);
      context.strokeStyle = PALETTE.cornHusk;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx - 8, cy + 8);
      context.lineTo(cx - 14, cy + 18);
      context.moveTo(cx + 8, cy + 8);
      context.lineTo(cx + 14, cy + 18);
      context.stroke();
    } else if (p.kind === PICKUP_FEATHER) {
      context.save();
      context.translate(cx, cy);
      context.rotate(-0.5);
      ellipse(0, 0, 8, 16, PALETTE.feather);
      context.restore();
      context.strokeStyle = '#c9a83c';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 6, cy + 14);
      context.lineTo(cx + 6, cy - 14);
      context.stroke();
    } else if (p.kind === PICKUP_PIE) {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(cx - 14, cy + 10);
      context.lineTo(cx + 14, cy + 10);
      context.lineTo(cx, cy - 12);
      context.closePath();
      context.fill();
      ellipse(cx, cy + 10, 14, 4, '#8a5a2e');
    }
  }

  // ---- HUD and panels ----

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.wattle : 'rgba(255, 246, 224, 0.25)';
    context.beginPath();
    context.moveTo(x, y + 6);
    context.bezierCurveTo(x - 11, y - 5, x - 4, y - 13, x, y - 5);
    context.bezierCurveTo(x + 4, y - 13, x + 11, y - 5, x, y + 6);
    context.fill();
  }

  function drawHud(state, best) {
    // A dark band behind the whole top bar: the HUD has to read over a
    // bright sunset sky, a pale kitchen wall and the sun itself.
    context.fillStyle = 'rgba(20, 12, 6, 0.5)';
    context.fillRect(0, 0, FIELD.width, 118);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left', true);
    text(`${Math.floor(state.distance)}m to freedom`, 24, 54, 22, PALETTE.muted, 'left');
    text(state.stageName, FIELD.width / 2, 18, 26, PALETTE.text, 'center', true);
    for (let i = 0; i < LIVES; i += 1) drawHeart(FIELD.width - 150 + i * 34, 32, i < state.lives);
    // The farmer gap: how close he is, as a bar with both faces on it.
    const barX = FIELD.width - 330;
    const barY = 66;
    rect(barX, barY, 180, 14, 'rgba(0, 0, 0, 0.45)');
    const gapW = 180 * (state.gap / 100);
    rect(barX, barY, gapW, 14, state.gap < 30 ? PALETTE.danger : PALETTE.good);
    text('FARMER', barX - 8, barY - 2, 15, PALETTE.text, 'right', true);
    text('YOU', barX + 188, barY - 2, 15, PALETTE.text, 'left', true);
    if (state.dashCooldown > 0) {
      text(`DASH ${state.dashCooldown.toFixed(1)}s`, FIELD.width - 24, 96, 18, PALETTE.muted, 'right');
    } else {
      text('DASH READY  [Shift]', FIELD.width - 24, 96, 18, PALETTE.good, 'right', true);
    }
    if (state.spotted > 0) {
      context.fillStyle = `rgba(255, 60, 40, ${Math.min(0.25, state.spotted * 0.25)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('SPOTTED!', FIELD.width / 2, 110, 44, PALETTE.danger, 'center', true);
    }
    if (state.hideFlash > 0) {
      text('HIDDEN! The farmer runs past...', FIELD.width / 2, 110, 30, PALETTE.good, 'center', true);
    }
  }

  function drawPanel(lines, prompt, accent) {
    // Each line gets room for its own size, so a big title never sits on the line below it.
    const heights = lines.map((line) => Math.max(PANEL.line, line.size + 14));
    const height = 44 + heights.reduce((a, b) => a + b, 0) + 72;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 12, 6, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    let lineY = y + 36;
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, lineY, line.size, line.color, 'center', line.bold);
      lineY += heights[i];
    });
    if (prompt) text(prompt, FIELD.width / 2, y + height - 52, 24, PALETTE.text, 'center', true);
    return { x, y, height };
  }

  function drawField(state) {
    drawSky(state);
    drawBackdrop(state);
    drawGround(state);
    for (const o of state.obstacles) if (o.active) drawObstacle(o, state);
    for (const p of state.pickups) if (p.active) drawPickup(p, state);
    for (const k of state.knives) if (k.active) drawKnife(k, state);
    if (!state.escaped) drawFarmer(state);
    const player = state.player;
    if (!player.hidden && (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1)) {
      drawTurkey(player, state.time);
    }
    for (const m of state.messages) {
      if (!m.active) continue;
      context.globalAlpha = Math.min(1, m.life);
      text(m.text, m.x, m.y, 24, m.color, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function draw(screen, state, best) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawField(state);
      drawPanel([
        { text: "GOBBLE'S GREAT ESCAPE", size: 46, color: PALETTE.text, bold: true },
        { text: 'Thanksgiving is coming. The farmer is coming faster.', size: 22, color: PALETTE.muted },
        { text: 'Run 1200m from the farmyard, through the barn,', size: 22, color: PALETTE.muted },
        { text: 'past the oven, and out the back door to freedom.', size: 22, color: PALETTE.muted },
        { text: 'SPACE / CLICK jump (twice)   •   DOWN slide & hide in hay', size: 20, color: PALETTE.text },
        { text: 'SHIFT dash   •   LEFT / RIGHT dodge   •   P pause   •   M sound', size: 20, color: PALETTE.text },
        { text: `Best score: ${best}`, size: 20, color: PALETTE.feather },
      ], 'Press SPACE or click to run', PALETTE.panelEdge);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawField(state);
      drawHud(state, best);
      drawPanel([
        { text: 'PAUSED', size: 40, color: PALETTE.text, bold: true },
        { text: 'The farmer waits. He is patient. He is hungry.', size: 22, color: PALETTE.muted },
      ], 'Press P or SPACE to keep running', PALETTE.panelEdge);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawField(state);
      drawHud(state, best);
      if (state.escaped) {
        drawPanel([
          { text: 'ESCAPED!', size: 52, color: PALETTE.good, bold: true },
          { text: 'Gobble made it out the back door. Thanksgiving is cancelled.', size: 22, color: PALETTE.muted },
          { text: `Distance: ${Math.floor(state.distance)}m    •    ${finalLabel(state.score)}`, size: 24, color: PALETTE.text },
          { text: `${bestLabel(best)}`, size: 22, color: PALETTE.feather },
        ], 'Press SPACE or click to run again', PALETTE.good);
      } else {
        drawPanel([
          { text: 'CAUGHT!', size: 52, color: PALETTE.danger, bold: true },
          { text: 'The farmer got Gobble. Dinner is served...', size: 22, color: PALETTE.muted },
          { text: `Distance: ${Math.floor(state.distance)}m    •    ${finalLabel(state.score)}`, size: 24, color: PALETTE.text },
          { text: `${bestLabel(best)}`, size: 22, color: PALETTE.feather },
        ], 'Press SPACE or click to try again', PALETTE.danger);
      }
      return;
    }
    drawField(state);
    drawHud(state, best);
  }

  return { draw };
}
