// render.js — paints the vale each frame: ground, roads' golden route,
// decoration, landmark structures, collectibles, weather and light.
import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, LANDMARKS, LAKE, BRIDGE_Y,
  riverCenterX, biomeAt,
} from './config.js';
import { buildGroundCanvas, GROUND_SCALE, WORLD_DECOR, HOUSES } from './terrain.js';
import { drawHero, drawHorse, drawNpc, drawSprite } from './characters.js';
import { COLLECTIBLE_INFO } from './world.js';
import { clamp, dist, lerp } from './random.js';

// Camera: follows Wren with a look-ahead toward travel, clamped so the
// vale's edge never shows void. Zoom eases out at a gallop.
export function makeCamera() {
  return { x: 880, y: 2620, zoom: 1 };
}

export function updateCamera(camera, player, dt, snap = false) {
  const lookX = player.x + player.vx * 0.32;
  const lookY = player.y + player.vy * 0.32;
  const targetZoom = player.mounted && player.speedNow > 420 ? 0.86 : 1;
  if (snap) {
    camera.x = lookX;
    camera.y = lookY;
    camera.zoom = targetZoom;
  } else {
    const k = Math.min(1, dt * 4.2);
    camera.x += (lookX - camera.x) * k;
    camera.y += (lookY - camera.y) * k;
    camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2);
  }
  const halfW = VIEW_W / 2 / camera.zoom;
  const halfH = VIEW_H / 2 / camera.zoom;
  camera.x = clamp(camera.x, halfW - 120, WORLD_W - halfW + 120);
  camera.y = clamp(camera.y, halfH - 120, WORLD_H - halfH + 120);
}

export function worldToScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + VIEW_W / 2,
    y: (y - camera.y) * camera.zoom + VIEW_H / 2,
  };
}

// ------------------------------------------------------------- main paint
export function drawWorld(g, state) {
  const { camera, time } = state;
  g.fillStyle = '#3a633c';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.save();
  g.translate(VIEW_W / 2, VIEW_H / 2);
  g.scale(camera.zoom, camera.zoom);
  g.translate(-camera.x, -camera.y);

  const ground = buildGroundCanvas();
  g.drawImage(
    ground, 0, 0, ground.width, ground.height,
    0, 0, WORLD_W, WORLD_H,
  );
  void GROUND_SCALE;

  drawWaterShimmer(g, state);
  drawQuestRoute(g, state);
  drawGroundDecor(g, state);
  drawCollectibles(g, state);
  drawStructures(g, state);
  drawActorsSorted(g, state);
  drawObjectiveBeacon(g, state);
  drawParticles(g, state);
  drawLandmarkLabels(g, state);
  g.restore();

  drawCloudShadows(g, state);
  drawDaylight(g, state);
  drawWeather(g, state);
  drawVignette(g, state);
}

function viewBounds(camera, pad = 160) {
  const halfW = VIEW_W / 2 / camera.zoom + pad;
  const halfH = VIEW_H / 2 / camera.zoom + pad;
  return {
    left: camera.x - halfW, right: camera.x + halfW,
    top: camera.y - halfH, bottom: camera.y + halfH,
  };
}

// Animated sparkle lines drifting on the lake and river.
function drawWaterShimmer(g, state) {
  const { camera, time } = state;
  const b = viewBounds(camera);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const x = LAKE.x + Math.sin(seed) * LAKE.rx * 0.82;
    const y = LAKE.y + Math.cos(seed * 1.7) * LAKE.ry * 0.8 + Math.sin(time * 0.8 + i) * 6;
    if (x < b.left || x > b.right || y < b.top || y > b.bottom) continue;
    const w = 12 + (i % 5) * 5;
    g.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + i * 1.3));
    g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.stroke();
  }
  for (let y = Math.max(0, b.top); y < Math.min(WORLD_H, b.bottom); y += 130) {
    const x = riverCenterX(y) + Math.sin(time * 1.4 + y * 0.02) * 26;
    if (Math.abs(y - BRIDGE_Y) < 70) continue;
    g.globalAlpha = 0.4;
    g.beginPath(); g.moveTo(x - 18, y); g.lineTo(x + 18, y); g.stroke();
  }
  g.globalAlpha = 1;
}

// The golden dashed route to the quest objective, following real roads.
function drawQuestRoute(g, state) {
  const route = state.route;
  if (!route || route.length < 2 || state.quest.finished) return;
  const { time } = state;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(90,58,16,0.55)';
  g.lineWidth = 11;
  g.setLineDash([2, 26]);
  g.lineDashOffset = -time * 46;
  traceRoute(g, route);
  g.strokeStyle = '#ffd94d';
  g.lineWidth = 7;
  traceRoute(g, route);
  g.strokeStyle = '#fff3b0';
  g.lineWidth = 3;
  traceRoute(g, route);
  g.setLineDash([]);
  g.restore();
}

function traceRoute(g, route) {
  g.beginPath();
  g.moveTo(route[0].x, route[0].y);
  for (let i = 1; i < route.length; i++) {
    const prev = route[i - 1];
    const p = route[i];
    const mx = (prev.x + p.x) / 2;
    const my = (prev.y + p.y) / 2;
    g.quadraticCurveTo(prev.x, prev.y, mx, my);
    if (i === route.length - 1) g.lineTo(p.x, p.y);
  }
  g.stroke();
}

// ------------------------------------------------------------ decoration
function drawGroundDecor(g, state) {
  const b = viewBounds(state.camera, 220);
  for (const item of WORLD_DECOR.decor) {
    if (item.x < b.left || item.x > b.right || item.y < b.top || item.y > b.bottom) continue;
    if (item.kind === 'flowers' || item.kind === 'grass' || item.kind === 'reeds'
      || item.kind === 'mushroom' || item.kind === 'snowdrift' || item.kind === 'bones') {
      drawSmallDecor(g, item, state.time);
    }
  }
  // Fences and lamps sit under the actors.
  g.strokeStyle = '#8c6a44';
  g.lineWidth = 4;
  for (const f of WORLD_DECOR.fences) {
    if (f.x < b.left || f.x > b.right || f.y < b.top || f.y > b.bottom) continue;
    g.beginPath(); g.moveTo(f.x, f.y - 20); g.lineTo(f.x, f.y + 2); g.stroke();
    g.beginPath(); g.moveTo(f.x - 17, f.y - 14); g.lineTo(f.x + 17, f.y - 14); g.stroke();
  }
}

function drawSmallDecor(g, item, time) {
  const { x, y, size, phase } = item;
  const sway = Math.sin(time * 1.8 + phase) * 2;
  if (item.kind === 'flowers') {
    const colors = ['#f7e07a', '#e88cc0', '#ffffff', '#f2994a'];
    for (let i = 0; i < 5; i++) {
      const fx = x + Math.sin(phase + i * 2.4) * size;
      const fy = y + Math.cos(phase + i * 1.9) * size * 0.6;
      g.strokeStyle = '#4d7d3a';
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(fx, fy + 6); g.lineTo(fx + sway * 0.4, fy); g.stroke();
      g.fillStyle = colors[(item.variant + i) % colors.length];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(fx + sway * 0.4 + Math.cos(a) * 3.4, fy + Math.sin(a) * 3.4, 2.8, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ffb43c';
      g.beginPath(); g.arc(fx + sway * 0.4, fy, 2.2, 0, Math.PI * 2); g.fill();
    }
  } else if (item.kind === 'grass') {
    g.strokeStyle = item.biome === 'forest' ? '#3f7038' : '#5d9a43';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(x + i * 4, y);
      g.quadraticCurveTo(x + i * 5 + sway, y - size * 0.7, x + i * 6 + sway * 1.6, y - size);
      g.stroke();
    }
  } else if (item.kind === 'reeds') {
    g.strokeStyle = '#4a7d5a';
    g.lineWidth = 2.6;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(x + i * 5, y + 6);
      g.quadraticCurveTo(x + i * 5 + sway, y - size * 0.6, x + i * 6 + sway * 1.8, y - size);
      g.stroke();
      g.fillStyle = '#7a4a24';
      g.beginPath();
      g.ellipse(x + i * 6 + sway * 1.8, y - size, 2.6, 6, 0.2, 0, Math.PI * 2);
      g.fill();
    }
  } else if (item.kind === 'mushroom') {
    g.fillStyle = '#f3e2c2';
    g.fillRect(x - 2.4, y - size * 0.5, 4.8, size * 0.5);
    g.fillStyle = item.variant % 2 ? '#c94f3d' : '#8c5aa0';
    g.beginPath();
    g.arc(x, y - size * 0.5, size * 0.62, Math.PI, 0);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x - 3, y - size * 0.72, 1.8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + 3.4, y - size * 0.62, 1.4, 0, Math.PI * 2); g.fill();
  } else if (item.kind === 'snowdrift') {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(x, y, size, size * 0.34, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(200,221,232,0.7)';
    g.beginPath();
    g.ellipse(x + size * 0.2, y + 3, size * 0.7, size * 0.22, 0, 0, Math.PI * 2);
    g.fill();
  } else if (item.kind === 'bones') {
    g.strokeStyle = '#f0e8d8';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(x, y, size * (0.5 + i * 0.24), Math.PI * 1.05, Math.PI * 1.95);
      g.stroke();
    }
  }
}

// Trees, cacti, boulders and ruin pillars: the tall decor, y-sorted
// together with actors so Wren can walk behind a pine.
function drawTallDecor(g, item, time) {
  const { x, y, size, phase } = item;
  const sway = Math.sin(time * 1.1 + phase) * 1.6;
  if (item.kind === 'pine' || item.kind === 'snowpine') {
    const snowy = item.kind === 'snowpine';
    g.fillStyle = 'rgba(20,30,18,0.25)';
    g.beginPath(); g.ellipse(x + 8, y + 4, size * 0.42, size * 0.13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3d24';
    g.fillRect(x - 4, y - size * 0.22, 8, size * 0.24);
    const tiers = [[0.52, 0.34], [0.42, 0.58], [0.3, 0.8]];
    for (const [w, h] of tiers) {
      g.fillStyle = snowy ? '#3f6d5a' : '#2f5d3a';
      g.beginPath();
      g.moveTo(x - size * w + sway * h, y - size * (h - 0.24));
      g.lineTo(x + sway * h, y - size * (h + 0.28));
      g.lineTo(x + size * w + sway * h, y - size * (h - 0.24));
      g.quadraticCurveTo(x + sway * h, y - size * (h - 0.36), x - size * w + sway * h, y - size * (h - 0.24));
      g.fill();
      g.fillStyle = snowy ? 'rgba(255,255,255,0.9)' : 'rgba(120,190,110,0.5)';
      g.beginPath();
      g.moveTo(x - size * w * 0.55 + sway * h, y - size * (h - 0.05));
      g.lineTo(x + sway * h, y - size * (h + 0.28));
      g.lineTo(x + size * w * 0.4 + sway * h, y - size * (h - 0.02));
      g.quadraticCurveTo(x + sway * h, y - size * (h - 0.14), x - size * w * 0.55 + sway * h, y - size * (h - 0.05));
      g.fill();
    }
  } else if (item.kind === 'oak' || item.kind === 'birch') {
    const birch = item.kind === 'birch';
    g.fillStyle = 'rgba(20,30,18,0.25)';
    g.beginPath(); g.ellipse(x + 10, y + 4, size * 0.5, size * 0.15, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = birch ? '#e8e4da' : '#6d4a2c';
    g.lineWidth = birch ? 7 : 11;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 3, y - size * 0.4, x + sway, y - size * 0.62);
    g.stroke();
    if (birch) {
      g.strokeStyle = '#3a3a3a';
      g.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(x - 3, y - size * (0.18 + i * 0.16));
        g.lineTo(x + 4, y - size * (0.18 + i * 0.16));
        g.stroke();
      }
    }
    const blobs = [[0, -0.78, 0.46], [-0.34, -0.62, 0.34], [0.34, -0.64, 0.36], [0.05, -0.98, 0.34]];
    for (const [ox, oy, r] of blobs) {
      g.fillStyle = birch ? '#6fae56' : '#4d8c3f';
      g.beginPath();
      g.arc(x + ox * size + sway, y + oy * size, r * size, 0, Math.PI * 2);
      g.fill();
    }
    for (const [ox, oy, r] of blobs) {
      g.fillStyle = birch ? 'rgba(170,220,140,0.75)' : 'rgba(140,205,105,0.7)';
      g.beginPath();
      g.arc(x + ox * size - r * size * 0.3 + sway, y + oy * size - r * size * 0.34, r * size * 0.55, 0, Math.PI * 2);
      g.fill();
    }
    if (!birch && item.variant === 0) {
      g.fillStyle = '#d94f3d';
      for (let i = 0; i < 6; i++) {
        const a = phase + i * 1.05;
        g.beginPath();
        g.arc(x + Math.cos(a) * size * 0.4 + sway, y - size * 0.74 + Math.sin(a) * size * 0.26, 3.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (item.kind === 'cactus') {
    g.fillStyle = 'rgba(90,60,30,0.25)';
    g.beginPath(); g.ellipse(x + 6, y + 3, size * 0.4, size * 0.12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a8c5a';
    g.beginPath(); g.roundRect(x - 7, y - size, 14, size, 7); g.fill();
    g.beginPath(); g.roundRect(x - 20, y - size * 0.72, 10, size * 0.4, 5); g.fill();
    g.beginPath(); g.roundRect(x + 11, y - size * 0.84, 10, size * 0.48, 5); g.fill();
    g.fillRect(x - 20, y - size * 0.42, 14, 8);
    g.fillRect(x + 6, y - size * 0.44, 15, 8);
    g.fillStyle = '#e88cc0';
    g.beginPath(); g.arc(x, y - size - 2, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f7e07a';
    g.beginPath(); g.arc(x, y - size - 2, 2.2, 0, Math.PI * 2); g.fill();
  } else if (item.kind === 'boulder') {
    g.fillStyle = 'rgba(20,30,18,0.25)';
    g.beginPath(); g.ellipse(x + 5, y + 3, size * 0.55, size * 0.16, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = item.biome === 'snow' ? '#b9c9d4' : '#8d8d94';
    g.beginPath();
    g.moveTo(x - size * 0.55, y);
    g.lineTo(x - size * 0.34, y - size * 0.62);
    g.lineTo(x + size * 0.08, y - size * 0.84);
    g.lineTo(x + size * 0.5, y - size * 0.4);
    g.lineTo(x + size * 0.58, y);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.moveTo(x - size * 0.34, y - size * 0.62);
    g.lineTo(x + size * 0.08, y - size * 0.84);
    g.lineTo(x + size * 0.2, y - size * 0.34);
    g.lineTo(x - size * 0.12, y - size * 0.3);
    g.closePath(); g.fill();
    if (item.biome === 'snow') {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(x, y - size * 0.72, size * 0.3, size * 0.12, -0.2, 0, Math.PI * 2);
      g.fill();
    }
  } else if (item.kind === 'pillar') {
    g.fillStyle = 'rgba(60,50,30,0.3)';
    g.beginPath(); g.ellipse(x + 6, y + 3, size * 0.4, size * 0.12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c9c2a8';
    g.fillRect(x - 9, y - size, 18, size);
    g.fillStyle = '#b3ab8f';
    g.fillRect(x + 2, y - size, 7, size);
    g.fillStyle = '#d9d2b8';
    g.fillRect(x - 13, y - size - 9, 26, 10);
    g.fillRect(x - 13, y - 8, 26, 8);
    g.strokeStyle = 'rgba(120,110,80,0.6)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 4, y - size + 6); g.lineTo(x - 4, y - 12); g.stroke();
    g.beginPath(); g.moveTo(x + 5, y - size + 6); g.lineTo(x + 5, y - 12); g.stroke();
  }
}

// ------------------------------------------------------------- structures
function drawStructures(g, state) {
  const b = viewBounds(state.camera, 320);
  for (const house of HOUSES) {
    if (house.x < b.left || house.x > b.right || house.y < b.top || house.y > b.bottom) continue;
    drawHouse(g, house, state);
  }
  for (const sign of WORLD_DECOR.signs) {
    if (sign.x < b.left || sign.x > b.right || sign.y < b.top || sign.y > b.bottom) continue;
    drawSignpost(g, sign);
  }
  for (const lamp of WORLD_DECOR.lamps) {
    if (lamp.x < b.left || lamp.x > b.right || lamp.y < b.top || lamp.y > b.bottom) continue;
    drawLamp(g, lamp, state);
  }
  for (const landmark of LANDMARKS) {
    if (landmark.x < b.left - 200 || landmark.x > b.right + 200
      || landmark.y < b.top - 200 || landmark.y > b.bottom + 200) continue;
    drawLandmarkStructure(g, landmark, state);
  }
}

function drawHouse(g, house, state) {
  const { x, y, w, h } = house;
  const night = state.darkness > 0.35;
  g.fillStyle = 'rgba(20,30,18,0.3)';
  g.beginPath(); g.ellipse(x + 10, y + h / 2 + 6, w * 0.58, 14, 0, 0, Math.PI * 2); g.fill();
  // Walls.
  g.fillStyle = house.wall;
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 5); g.fill();
  g.strokeStyle = 'rgba(122,90,58,0.7)';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 5); g.stroke();
  // Timber beams.
  g.strokeStyle = 'rgba(122,74,36,0.55)';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(x - w / 2 + 4, y); g.lineTo(x + w / 2 - 4, y); g.stroke();
  g.beginPath(); g.moveTo(x - w / 4, y - h / 2); g.lineTo(x - w / 4, y + h / 2); g.stroke();
  g.beginPath(); g.moveTo(x + w / 4, y - h / 2); g.lineTo(x + w / 4, y + h / 2); g.stroke();
  // Roof with ridge and shingle lines.
  g.fillStyle = house.roof;
  g.beginPath();
  g.moveTo(x - w / 2 - 16, y - h / 2 + 8);
  g.lineTo(x, y - h / 2 - 52);
  g.lineTo(x + w / 2 + 16, y - h / 2 + 8);
  g.quadraticCurveTo(x, y - h / 2 - 8, x - w / 2 - 16, y - h / 2 + 8);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.moveTo(x - w / 2 - 16, y - h / 2 + 8);
  g.lineTo(x, y - h / 2 - 52);
  g.lineTo(x + 6, y - h / 2 - 4);
  g.quadraticCurveTo(x - w / 4, y - h / 2 - 2, x - w / 2 - 16, y - h / 2 + 8);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 2.4;
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    g.beginPath();
    g.moveTo(lerp(x - w / 2 - 16, x, t), lerp(y - h / 2 + 8, y - h / 2 - 52, t));
    g.lineTo(lerp(x + w / 2 + 16, x, t), lerp(y - h / 2 + 8, y - h / 2 - 52, t));
    g.stroke();
  }
  // Chimney with drifting smoke.
  g.fillStyle = '#9a6a52';
  g.fillRect(x + w * 0.26, y - h / 2 - 58, 16, 34);
  g.fillStyle = '#7a5040';
  g.fillRect(x + w * 0.26 - 2, y - h / 2 - 62, 20, 7);
  for (let i = 0; i < 4; i++) {
    const t = (state.time * 0.22 + i * 0.25 + x * 0.001) % 1;
    g.globalAlpha = 0.34 * (1 - t);
    g.fillStyle = '#f4f6f8';
    g.beginPath();
    g.arc(x + w * 0.26 + 8 + t * 34, y - h / 2 - 68 - t * 52, 7 + t * 15, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Door and glowing windows.
  g.fillStyle = '#6d4525';
  g.beginPath();
  g.roundRect(x - 13, y + h / 2 - 44, 26, 44, [12, 12, 0, 0]);
  g.fill();
  g.fillStyle = '#f2c94c';
  g.beginPath(); g.arc(x + 7, y + h / 2 - 22, 2.8, 0, Math.PI * 2); g.fill();
  for (const wx of [x - w / 2 + 22, x + w / 2 - 22]) {
    if (night) {
      const glow = g.createRadialGradient(wx, y + 4, 2, wx, y + 4, 44);
      glow.addColorStop(0, 'rgba(255,190,80,0.5)');
      glow.addColorStop(1, 'rgba(255,190,80,0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(wx, y + 4, 44, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = night ? '#ffd94d' : '#a8d4e6';
    g.beginPath(); g.roundRect(wx - 11, y - 8, 22, 24, 3); g.fill();
    g.strokeStyle = '#7a4a24';
    g.lineWidth = 3;
    g.beginPath(); g.roundRect(wx - 11, y - 8, 22, 24, 3); g.stroke();
    g.beginPath(); g.moveTo(wx, y - 8); g.lineTo(wx, y + 16); g.stroke();
    g.beginPath(); g.moveTo(wx - 11, y + 4); g.lineTo(wx + 11, y + 4); g.stroke();
    // Flower box.
    g.fillStyle = '#8c5a33';
    g.fillRect(wx - 13, y + 16, 26, 7);
    g.fillStyle = '#e88cc0';
    for (let i = 0; i < 4; i++) {
      g.beginPath(); g.arc(wx - 9 + i * 6, y + 15, 3, 0, Math.PI * 2); g.fill();
    }
  }
  if (house.stable) {
    g.fillStyle = '#f7ecd4';
    g.beginPath(); g.roundRect(x - 52, y - h / 2 - 92, 104, 26, 6); g.fill();
    g.strokeStyle = '#7a4a24';
    g.lineWidth = 2.6;
    g.beginPath(); g.roundRect(x - 52, y - h / 2 - 92, 104, 26, 6); g.stroke();
    g.fillStyle = '#5a3d24';
    g.font = 'bold 17px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('♞ STABLE', x, y - h / 2 - 74);
  }
}

function drawSignpost(g, sign) {
  g.fillStyle = 'rgba(20,30,18,0.25)';
  g.beginPath(); g.ellipse(sign.x + 4, sign.y + 3, 14, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7a5a38';
  g.fillRect(sign.x - 3, sign.y - 52, 6, 54);
  g.fillStyle = '#a87c4c';
  g.beginPath(); g.roundRect(sign.x - 30, sign.y - 58, 62, 15, 3); g.fill();
  g.beginPath(); g.roundRect(sign.x - 24, sign.y - 40, 52, 14, 3); g.fill();
  g.fillStyle = '#5a3d24';
  g.beginPath();
  g.moveTo(sign.x + 32, sign.y - 58); g.lineTo(sign.x + 42, sign.y - 50); g.lineTo(sign.x + 32, sign.y - 43);
  g.fill();
  g.beginPath();
  g.moveTo(sign.x - 24, sign.y - 40); g.lineTo(sign.x - 34, sign.y - 33); g.lineTo(sign.x - 24, sign.y - 26);
  g.fill();
}

function drawLamp(g, lamp, state) {
  const lit = state.darkness > 0.18;
  g.strokeStyle = '#3a3a42';
  g.lineWidth = 4.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(lamp.x, lamp.y);
  g.lineTo(lamp.x, lamp.y - 54);
  g.quadraticCurveTo(lamp.x, lamp.y - 64, lamp.x + 13, lamp.y - 62);
  g.stroke();
  if (lit) {
    const flicker = 0.85 + Math.sin(state.time * 9 + lamp.phase) * 0.12;
    const glow = g.createRadialGradient(lamp.x + 13, lamp.y - 54, 2, lamp.x + 13, lamp.y - 54, 74 * flicker);
    glow.addColorStop(0, 'rgba(255,205,90,0.55)');
    glow.addColorStop(1, 'rgba(255,205,90,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(lamp.x + 13, lamp.y - 54, 74 * flicker, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = lit ? '#ffd94d' : '#d9e6ec';
  g.beginPath();
  g.roundRect(lamp.x + 6, lamp.y - 62, 14, 17, 3);
  g.fill();
  g.strokeStyle = '#3a3a42';
  g.lineWidth = 2.6;
  g.beginPath(); g.roundRect(lamp.x + 6, lamp.y - 62, 14, 17, 3); g.stroke();
  g.fillStyle = '#3a3a42';
  g.beginPath();
  g.moveTo(lamp.x + 3, lamp.y - 62); g.lineTo(lamp.x + 13, lamp.y - 70); g.lineTo(lamp.x + 23, lamp.y - 62);
  g.fill();
}

function drawLandmarkStructure(g, landmark, state) {
  const { x, y } = landmark;
  const time = state.time;
  switch (landmark.kind) {
    case 'windmill': {
      g.fillStyle = 'rgba(20,30,18,0.3)';
      g.beginPath(); g.ellipse(x + 14, y + 8, 62, 15, 0, 0, Math.PI * 2); g.fill();
      // Tapered stone tower.
      const grad = g.createLinearGradient(x - 44, 0, x + 44, 0);
      grad.addColorStop(0, '#cbbd9e');
      grad.addColorStop(0.5, '#efe4c4');
      grad.addColorStop(1, '#b3a37e');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x - 46, y + 6); g.lineTo(x - 28, y - 168); g.lineTo(x + 28, y - 168); g.lineTo(x + 46, y + 6);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(140,120,84,0.6)';
      g.lineWidth = 2.4;
      for (let i = 1; i < 5; i++) {
        const yy = y + 6 - i * 34;
        const half = 46 - i * 3.6;
        g.beginPath(); g.moveTo(x - half, yy); g.lineTo(x + half, yy); g.stroke();
      }
      g.fillStyle = '#6d4525';
      g.beginPath(); g.roundRect(x - 14, y - 42, 28, 48, [13, 13, 0, 0]); g.fill();
      g.fillStyle = state.darkness > 0.35 ? '#ffd94d' : '#a8d4e6';
      g.beginPath(); g.roundRect(x - 10, y - 118, 20, 24, 8); g.fill();
      g.strokeStyle = '#7a4a24'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(x - 10, y - 118, 20, 24, 8); g.stroke();
      // Cap and turning sails.
      g.fillStyle = '#b5543c';
      g.beginPath();
      g.moveTo(x - 40, y - 166); g.lineTo(x, y - 216); g.lineTo(x + 40, y - 166);
      g.quadraticCurveTo(x, y - 156, x - 40, y - 166);
      g.fill();
      const hubX = x;
      const hubY = y - 178;
      const rot = time * 0.55 + 0.65;
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        g.save();
        g.translate(hubX, hubY);
        g.rotate(a);
        g.strokeStyle = '#7a5a38';
        g.lineWidth = 5;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -104); g.stroke();
        g.fillStyle = 'rgba(247,236,212,0.92)';
        g.beginPath();
        g.moveTo(3, -100); g.lineTo(30, -88); g.lineTo(28, -34); g.lineTo(3, -28);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(140,110,70,0.7)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(3, -100); g.lineTo(30, -88); g.lineTo(28, -34); g.lineTo(3, -28); g.closePath(); g.stroke();
        g.restore();
      }
      g.fillStyle = '#5a3d24';
      g.beginPath(); g.arc(hubX, hubY, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f2c94c';
      g.beginPath(); g.arc(hubX, hubY, 5, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'tower': {
      const lit = state.beaconLit;
      g.fillStyle = 'rgba(20,30,18,0.32)';
      g.beginPath(); g.ellipse(x + 16, y + 10, 74, 17, 0, 0, Math.PI * 2); g.fill();
      const grad = g.createLinearGradient(x - 52, 0, x + 52, 0);
      grad.addColorStop(0, '#8d8d94');
      grad.addColorStop(0.45, '#c4c4cc');
      grad.addColorStop(1, '#7d7d86');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x - 54, y + 8); g.lineTo(x - 40, y - 238); g.lineTo(x + 40, y - 238); g.lineTo(x + 54, y + 8);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(90,90,100,0.55)';
      g.lineWidth = 2.4;
      for (let i = 1; i < 7; i++) {
        const yy = y + 8 - i * 35;
        const half = 54 - i * 2;
        g.beginPath(); g.moveTo(x - half, yy); g.lineTo(x + half, yy); g.stroke();
      }
      // Ivy and a banner.
      g.fillStyle = 'rgba(77,125,74,0.8)';
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.arc(x - 40 + Math.sin(i * 2.2) * 8, y - 20 - i * 26, 11 - i * 0.6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#8c3b34';
      g.beginPath();
      g.moveTo(x + 16, y - 196);
      g.lineTo(x + 44, y - 196);
      g.lineTo(x + 44, y - 128 + Math.sin(time * 2.4) * 4);
      g.lineTo(x + 30, y - 142 + Math.sin(time * 2.4) * 4);
      g.lineTo(x + 16, y - 128);
      g.closePath(); g.fill();
      g.fillStyle = '#ffd94d';
      g.font = 'bold 24px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('☀', x + 30, y - 158);
      g.fillStyle = '#4a3a2c';
      g.beginPath(); g.roundRect(x - 15, y - 46, 30, 54, [14, 14, 0, 0]); g.fill();
      g.fillStyle = state.darkness > 0.35 ? '#ffd94d' : '#7fa8bc';
      g.beginPath(); g.roundRect(x - 9, y - 150, 18, 26, 8); g.fill();
      g.beginPath(); g.roundRect(x - 9, y - 96, 18, 26, 8); g.fill();
      // Crenellations and the beacon brazier.
      g.fillStyle = '#9a9aa2';
      g.fillRect(x - 48, y - 252, 96, 18);
      for (let i = 0; i < 5; i++) g.fillRect(x - 48 + i * 20, y - 266, 12, 16);
      g.fillStyle = '#5a4632';
      g.beginPath();
      g.moveTo(x - 20, y - 252); g.lineTo(x + 20, y - 252); g.lineTo(x + 11, y - 276); g.lineTo(x - 11, y - 276);
      g.closePath(); g.fill();
      if (lit) {
        const flicker = 1 + Math.sin(time * 11) * 0.14;
        const glow = g.createRadialGradient(x, y - 292, 4, x, y - 292, 190 * flicker);
        glow.addColorStop(0, 'rgba(255,205,90,0.75)');
        glow.addColorStop(0.4, 'rgba(255,150,60,0.32)');
        glow.addColorStop(1, 'rgba(255,150,60,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(x, y - 292, 190 * flicker, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 3; i++) {
          g.fillStyle = ['#f2994a', '#ffb43c', '#fff3b0'][i];
          g.beginPath();
          g.moveTo(x - 15 + i * 5, y - 274);
          g.quadraticCurveTo(x - 8 + i * 6 + Math.sin(time * 9 + i * 2) * 6, y - 308 - i * 8, x + Math.sin(time * 7 + i) * 5, y - 326 + i * 10);
          g.quadraticCurveTo(x + 12 - i * 4, y - 300, x + 15 - i * 5, y - 274);
          g.closePath(); g.fill();
        }
      } else {
        g.fillStyle = '#3a3a42';
        g.beginPath(); g.ellipse(x, y - 278, 14, 6, 0, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case 'elderpine': {
      g.fillStyle = 'rgba(20,30,18,0.32)';
      g.beginPath(); g.ellipse(x + 18, y + 8, 96, 22, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#4a3421';
      g.lineWidth = 30;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y + 6);
      g.quadraticCurveTo(x - 12, y - 120, x + 6, y - 220);
      g.stroke();
      g.lineWidth = 13;
      for (const [dx, dy] of [[-86, -150], [88, -168], [-64, -216], [70, -238]]) {
        g.beginPath();
        g.moveTo(x, y - 150);
        g.quadraticCurveTo(x + dx * 0.6, y + dy + 40, x + dx, y + dy);
        g.stroke();
      }
      const canopy = [[0, -286, 96], [-86, -216, 66], [88, -232, 70], [-40, -330, 62], [48, -336, 58]];
      for (const [ox, oy, r] of canopy) {
        g.fillStyle = '#2f5d3a';
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
      }
      for (const [ox, oy, r] of canopy) {
        g.fillStyle = 'rgba(120,195,110,0.65)';
        g.beginPath(); g.arc(x + ox - r * 0.32, y + oy - r * 0.36, r * 0.58, 0, Math.PI * 2); g.fill();
      }
      // Hanging lanterns and fireflies in the crown.
      for (let i = 0; i < 7; i++) {
        const lx = x + Math.sin(i * 2.4) * 84;
        const ly = y - 190 - (i % 3) * 44 + Math.sin(time * 1.6 + i) * 4;
        g.strokeStyle = 'rgba(60,44,28,0.8)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(lx, ly - 26); g.lineTo(lx, ly); g.stroke();
        const glow = g.createRadialGradient(lx, ly + 8, 1, lx, ly + 8, 30);
        glow.addColorStop(0, 'rgba(255,214,110,0.85)');
        glow.addColorStop(1, 'rgba(255,214,110,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(lx, ly + 8, 30, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffd94d';
        g.beginPath(); g.roundRect(lx - 6, ly, 12, 15, 3); g.fill();
      }
      break;
    }
    case 'shrine': {
      const claimed = state.shardClaimed;
      g.fillStyle = 'rgba(90,120,150,0.3)';
      g.beginPath(); g.ellipse(x, y + 14, 110, 24, 0, 0, Math.PI * 2); g.fill();
      // Stepped stone platform.
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ['#8aa4b8', '#9db4c6', '#b3c6d4'][i];
        g.beginPath();
        g.ellipse(x, y + 8 - i * 12, 104 - i * 22, 30 - i * 5, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Four pillars and a lintel, snow-capped.
      for (const px of [-72, -26, 26, 72]) {
        g.fillStyle = '#7d94a8';
        g.fillRect(x + px - 10, y - 128, 20, 112);
        g.fillStyle = '#637d92';
        g.fillRect(x + px + 3, y - 128, 7, 112);
        g.fillStyle = '#ffffff';
        g.beginPath(); g.ellipse(x + px, y - 130, 15, 6, 0, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#7d94a8';
      g.fillRect(x - 96, y - 152, 192, 24);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(x, y - 154, 100, 11, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.font = 'bold 21px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('❄ FROSTMERE ❄', x, y - 135);
      // The Sunshard itself, hovering and turning.
      if (!claimed) {
        const hoverY = y - 84 + Math.sin(time * 1.8) * 7;
        const glow = g.createRadialGradient(x, hoverY, 2, x, hoverY, 92);
        glow.addColorStop(0, 'rgba(255,230,140,0.9)');
        glow.addColorStop(1, 'rgba(255,190,80,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(x, hoverY, 92, 0, Math.PI * 2); g.fill();
        g.save();
        g.translate(x, hoverY);
        g.rotate(Math.sin(time * 0.9) * 0.22);
        const shardGrad = g.createLinearGradient(0, -38, 0, 38);
        shardGrad.addColorStop(0, '#fff7cc');
        shardGrad.addColorStop(0.55, '#ffd94d');
        shardGrad.addColorStop(1, '#f2994a');
        g.fillStyle = shardGrad;
        g.beginPath();
        g.moveTo(0, -42); g.lineTo(17, -8); g.lineTo(9, 36); g.lineTo(-9, 36); g.lineTo(-17, -8);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.75)';
        g.beginPath();
        g.moveTo(0, -42); g.lineTo(7, -8); g.lineTo(2, 30); g.lineTo(-4, -8);
        g.closePath(); g.fill();
        g.restore();
        for (let i = 0; i < 8; i++) {
          const a = time * 1.4 + (i * Math.PI) / 4;
          g.fillStyle = '#fff3b0';
          g.beginPath();
          g.arc(x + Math.cos(a) * 46, hoverY + Math.sin(a) * 26, 2.6, 0, Math.PI * 2);
          g.fill();
        }
      }
      break;
    }
    case 'dock': {
      // Wooden dock reaching into the lake, with Pell's boat.
      g.save();
      g.translate(x, y);
      g.fillStyle = 'rgba(60,40,20,0.3)';
      g.beginPath(); g.ellipse(70, 30, 120, 18, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#a87c4c';
      g.fillRect(-30, -6, 190, 34);
      g.strokeStyle = 'rgba(90,61,36,0.7)';
      g.lineWidth = 2.6;
      for (let px = -30; px < 160; px += 24) {
        g.beginPath(); g.moveTo(px, -6); g.lineTo(px, 28); g.stroke();
      }
      g.fillStyle = '#7a5a38';
      for (const px of [-18, 52, 122]) {
        g.beginPath(); g.arc(px, 34, 7, 0, Math.PI * 2); g.fill();
      }
      // Boat bobbing alongside.
      const bob = Math.sin(time * 1.7) * 3;
      g.translate(96, 66 + bob);
      g.rotate(Math.sin(time * 1.3) * 0.03);
      g.fillStyle = '#8c5a33';
      g.beginPath();
      g.moveTo(-58, 0); g.quadraticCurveTo(0, 30, 58, 0); g.lineTo(44, -14); g.lineTo(-44, -14);
      g.closePath(); g.fill();
      g.fillStyle = '#b5543c';
      g.fillRect(-46, -18, 92, 7);
      g.strokeStyle = '#6d4525';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, -14); g.lineTo(0, -72); g.stroke();
      g.fillStyle = '#f7ecd4';
      g.beginPath();
      g.moveTo(3, -70); g.quadraticCurveTo(38, -44, 3, -20);
      g.closePath(); g.fill();
      g.fillStyle = '#4d7d8c';
      g.font = 'bold 15px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('≈', 16, -36);
      g.restore();
      break;
    }
    case 'bridge': {
      const cx = riverCenterX(BRIDGE_Y);
      g.save();
      g.translate(cx, BRIDGE_Y);
      // Stone parapets with lamp posts.
      for (const side of [-1, 1]) {
        g.fillStyle = '#8d8d94';
        g.fillRect(-196, side * 52 - 9, 392, 18);
        g.fillStyle = '#b5b5bc';
        g.fillRect(-196, side * 52 - 13, 392, 7);
        for (let px = -176; px <= 176; px += 44) {
          g.fillStyle = '#7d7d86';
          g.fillRect(px - 5, side * 52 - 22, 10, 14);
        }
      }
      g.restore();
      break;
    }
    case 'ruins': {
      // Broken chapel: standing columns, a bell arch, rubble.
      g.fillStyle = 'rgba(60,50,30,0.3)';
      g.beginPath(); g.ellipse(x, y + 16, 150, 28, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c9c2a8';
      g.beginPath(); g.ellipse(x, y + 8, 138, 36, 0, 0, Math.PI * 2); g.fill();
      const columns = [[-104, 150], [-58, 196], [58, 176], [104, 118], [-104, 84], [104, 196]];
      for (const [ox, hgt] of columns) {
        const baseY = y + (Math.abs(ox) > 90 ? 22 : -6);
        g.fillStyle = '#d9d2b8';
        g.fillRect(x + ox - 11, baseY - hgt, 22, hgt);
        g.fillStyle = '#b3ab8f';
        g.fillRect(x + ox + 4, baseY - hgt, 7, hgt);
        g.fillStyle = '#e6dfc6';
        g.fillRect(x + ox - 15, baseY - hgt - 10, 30, 11);
        g.fillRect(x + ox - 15, baseY - 9, 30, 9);
      }
      // Bell arch across the two tall columns.
      g.strokeStyle = '#c9c2a8';
      g.lineWidth = 17;
      g.beginPath();
      g.arc(x, y - 128, 84, Math.PI * 1.02, Math.PI * 1.98);
      g.stroke();
      const sway = Math.sin(time * 0.9) * 0.06;
      g.save();
      g.translate(x, y - 196);
      g.rotate(sway);
      g.strokeStyle = '#6d5a38';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 20); g.stroke();
      const bellGrad = g.createLinearGradient(-24, 20, 24, 20);
      bellGrad.addColorStop(0, '#a87c2c');
      bellGrad.addColorStop(0.5, '#f2c94c');
      bellGrad.addColorStop(1, '#96702a');
      g.fillStyle = bellGrad;
      g.beginPath();
      g.moveTo(-9, 20);
      g.quadraticCurveTo(-22, 34, -25, 58);
      g.lineTo(25, 58);
      g.quadraticCurveTo(22, 34, 9, 20);
      g.closePath(); g.fill();
      g.fillStyle = '#7a5a1e';
      g.beginPath(); g.ellipse(0, 60, 26, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a4316';
      g.beginPath(); g.arc(0, 66, 6, 0, Math.PI * 2); g.fill();
      g.restore();
      // Rubble and a fallen column drum.
      g.fillStyle = '#b3ab8f';
      for (const [ox, oy, r] of [[-70, 34, 15], [64, 40, 12], [8, 48, 10], [-128, 8, 11]]) {
        g.beginPath(); g.arc(x + ox, y + oy, r, Math.PI, 0); g.fill();
      }
      g.save();
      g.translate(x + 118, y + 52);
      g.rotate(0.5);
      g.fillStyle = '#d9d2b8';
      g.fillRect(-34, -11, 68, 22);
      g.fillStyle = '#b3ab8f';
      g.beginPath(); g.ellipse(34, 0, 7, 11, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      break;
    }
    case 'dune': {
      g.fillStyle = '#e0bd7e';
      g.beginPath();
      g.ellipse(x, y + 26, 210, 62, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = '#f0d9a2';
      g.beginPath();
      g.ellipse(x - 30, y + 18, 150, 46, 0, Math.PI, 0);
      g.fill();
      // Prayer flags on the crest.
      g.strokeStyle = '#7a5a38';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y - 86); g.stroke();
      const flagColors = ['#c94f3d', '#f2c94c', '#4d8c5a', '#4d7d8c', '#e88cc0'];
      for (let i = 0; i < 5; i++) {
        const fy = y - 82 + i * 13;
        const wave = Math.sin(time * 5 + i * 1.2) * 4;
        g.fillStyle = flagColors[i];
        g.beginPath();
        g.moveTo(x, fy);
        g.quadraticCurveTo(x + 22, fy + 3 + wave, x + 38, fy + 8 + wave);
        g.quadraticCurveTo(x + 20, fy + 11, x, fy + 12);
        g.closePath(); g.fill();
      }
      break;
    }
    default:
      break;
  }
}

// ------------------------------------------------------------ collectibles
function drawCollectibles(g, state) {
  const b = viewBounds(state.camera, 80);
  for (const item of state.collectibles) {
    if (item.taken) continue;
    if (item.x < b.left || item.x > b.right || item.y < b.top || item.y > b.bottom) continue;
    const bob = Math.sin(state.time * 2.6 + item.phase) * 3.4;
    const info = COLLECTIBLE_INFO[item.kind];
    g.save();
    g.translate(item.x, item.y + bob);
    // Soft halo so treasures read at a glance.
    const halo = g.createRadialGradient(0, 0, 1, 0, 0, 26);
    halo.addColorStop(0, 'rgba(255,240,180,0.55)');
    halo.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill();
    if (item.kind === 'sunpetal') {
      g.strokeStyle = '#4d7d3a';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 2); g.stroke();
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2 + state.time * 0.6;
        g.fillStyle = '#ffb43c';
        g.beginPath();
        g.ellipse(Math.cos(a) * 9, -6 + Math.sin(a) * 9, 7, 4.4, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#f2994a';
      g.beginPath(); g.arc(0, -6, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff3b0';
      g.beginPath(); g.arc(-2, -8, 2.4, 0, Math.PI * 2); g.fill();
    } else if (item.kind === 'pearl') {
      const grad = g.createRadialGradient(-4, -6, 1, 0, 0, 13);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.6, '#cfeef6');
      grad.addColorStop(1, '#8fc6d8');
      g.fillStyle = grad;
      g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(-4, -5, 3, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(120,180,200,0.8)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 14 + Math.sin(state.time * 3 + item.phase) * 2, 0, Math.PI * 2); g.stroke();
    } else if (item.kind === 'starshard') {
      g.rotate(Math.sin(state.time * 1.6 + item.phase) * 0.24);
      g.fillStyle = '#ffe98a';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 15 : 6.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      g.fillStyle = '#fffbe0';
      g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill();
    } else if (item.kind === 'apple') {
      g.fillStyle = '#d94f3d';
      g.beginPath(); g.arc(-4.5, 2, 8, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(4.5, 2, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#6d4525';
      g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(2, -10, 5, -12); g.stroke();
      g.fillStyle = '#5d9a43';
      g.beginPath(); g.ellipse(8, -10, 6, 3.4, 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath(); g.arc(-5, -2, 2.6, 0, Math.PI * 2); g.fill();
    } else if (item.kind === 'coin') {
      const squish = Math.abs(Math.sin(state.time * 3 + item.phase));
      g.scale(0.35 + squish * 0.65, 1);
      g.fillStyle = '#f2c94c';
      g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#c99a2c';
      g.lineWidth = 2.6;
      g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#c99a2c';
      g.font = 'bold 11px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('☀', 0, 4);
    }
    void info;
    g.restore();
  }
}

// Actors and tall decor share one y-sorted pass for believable overlap.
function drawActorsSorted(g, state) {
  const b = viewBounds(state.camera, 240);
  const drawables = [];
  for (const item of WORLD_DECOR.decor) {
    if (!['pine', 'snowpine', 'oak', 'birch', 'cactus', 'boulder', 'pillar'].includes(item.kind)) continue;
    if (item.x < b.left || item.x > b.right || item.y < b.top || item.y > b.bottom) continue;
    drawables.push({ y: item.y, draw: () => drawTallDecor(g, item, state.time) });
  }
  for (const npc of state.npcs) {
    drawables.push({ y: npc.y, draw: () => drawNpcWithName(g, npc, state) });
  }
  for (const sprite of state.sprites) {
    if (sprite.alive) drawables.push({ y: sprite.y, draw: () => drawSprite(g, sprite, state.time) });
  }
  if (!state.player.mounted) {
    drawables.push({
      y: state.horse.y,
      draw: () => {
        drawHorse(g, state.horse, null, state.time);
        drawNamePlate(g, state.horse.x, state.horse.y - 118, 'Cinder ♞', '#7a4a24');
      },
    });
    drawables.push({ y: state.player.y, draw: () => drawHero(g, state.player, state.time) });
  } else {
    drawables.push({
      y: state.player.y,
      draw: () => drawHorse(g, state.horse, state.player, state.time),
    });
  }
  drawables.sort((a, c) => a.y - c.y);
  for (const d of drawables) d.draw();
}

export function drawNamePlate(g, x, y, text, color = '#3a2c1c') {
  g.font = 'bold 15px Georgia, serif';
  const w = g.measureText(text).width + 18;
  g.fillStyle = 'rgba(247,236,212,0.92)';
  g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 23, 7); g.fill();
  g.strokeStyle = 'rgba(122,90,58,0.8)';
  g.lineWidth = 1.8;
  g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 23, 7); g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.fillText(text, x, y + 2);
}

function drawNpcWithName(g, npc, state) {
  drawNpc(g, npc, state.time);
  const near = dist(npc.x, npc.y, state.player.x, state.player.y) < 340;
  if (near) {
    drawNamePlate(g, npc.x, npc.y - (npc.small ? 72 : 92), npc.name);
    // Quest marker when this person is the current objective.
    const step = state.questStep;
    if (step && step.kind === 'talk' && step.npc === npc.id) {
      const bob = Math.sin(state.time * 4) * 4;
      g.fillStyle = '#ffd94d';
      g.strokeStyle = '#8c6a16';
      g.lineWidth = 2;
      g.beginPath(); g.arc(npc.x, npc.y - 128 + bob, 14, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#5a4316';
      g.font = 'bold 19px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('!', npc.x, npc.y - 121 + bob);
    }
  }
}

// A pillar of light and a bouncing marker over the objective.
function drawObjectiveBeacon(g, state) {
  const step = state.questStep;
  if (!step || state.quest.finished) return;
  const { x, y } = step.target;
  const time = state.time;
  const grad = g.createLinearGradient(0, y - 260, 0, y);
  grad.addColorStop(0, 'rgba(255,217,77,0)');
  grad.addColorStop(1, 'rgba(255,217,77,0.4)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x - 16, y);
  g.lineTo(x - 34, y - 260);
  g.lineTo(x + 34, y - 260);
  g.lineTo(x + 16, y);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,217,77,0.85)';
  g.lineWidth = 3.4;
  const ringR = 34 + Math.sin(time * 3) * 6;
  g.beginPath(); g.ellipse(x, y, ringR, ringR * 0.36, 0, 0, Math.PI * 2); g.stroke();
  const bob = Math.sin(time * 3.4) * 7;
  g.fillStyle = '#ffd94d';
  g.strokeStyle = '#8c6a16';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(x, y - 66 + bob);
  g.lineTo(x - 15, y - 94 + bob);
  g.lineTo(x + 15, y - 94 + bob);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#5a4316';
  g.font = 'bold 17px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('★', x, y - 80 + bob);
}

function drawLandmarkLabels(g, state) {
  for (const landmark of LANDMARKS) {
    const d = dist(landmark.x, landmark.y, state.camera.x, state.camera.y);
    if (d > 980) continue;
    const lift = { tower: 300, windmill: 250, elderpine: 400, shrine: 196, ruins: 240, dock: 96, bridge: 96, dune: 130, village: 150, stable: 150 }[landmark.kind] || 120;
    const discovered = state.discovered.has(landmark.id);
    g.save();
    g.globalAlpha = clamp(1.25 - d / 980, 0.35, 1);
    drawNamePlate(
      g, landmark.x, landmark.y - lift,
      `${landmark.icon} ${landmark.name}${discovered ? '' : ' ?'}`,
      '#43331d',
    );
    g.restore();
  }
}

// ------------------------------------------------------------ particles
export function makeParticles() {
  return [];
}

export function spawnParticles(particles, kind, x, y, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    particles.push({
      kind, x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (kind === 'spark' ? 70 : 24),
      t: 0,
      life: 0.55 + Math.random() * 0.7,
      size: 2.4 + Math.random() * 3.6,
      hue: Math.random(),
    });
  }
}

function drawParticles(g, state) {
  const dt = state.frameDt || 0;
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.t += dt;
    if (p.t >= p.life) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.kind === 'petal' ? -12 : 130) * dt;
    p.vx *= Math.pow(0.4, dt);
    const alpha = 1 - p.t / p.life;
    if (p.kind === 'dust') {
      g.globalAlpha = alpha * 0.4;
      g.fillStyle = '#d9c8a8';
      g.beginPath(); g.arc(p.x, p.y, p.size * (1 + p.t * 2.4), 0, Math.PI * 2); g.fill();
    } else if (p.kind === 'petal') {
      g.globalAlpha = alpha;
      g.fillStyle = p.hue > 0.5 ? '#ffb43c' : '#e88cc0';
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.t * 6 + p.hue * 6);
      g.beginPath(); g.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    } else if (p.kind === 'spark') {
      g.globalAlpha = alpha;
      g.fillStyle = '#ffe98a';
      g.beginPath(); g.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2); g.fill();
    } else if (p.kind === 'ripple') {
      g.globalAlpha = alpha * 0.7;
      g.strokeStyle = '#dff6fb';
      g.lineWidth = 2.4;
      g.beginPath();
      g.ellipse(p.x, p.y, 10 + p.t * 52, (10 + p.t * 52) * 0.36, 0, 0, Math.PI * 2);
      g.stroke();
    } else if (p.kind === 'leaf') {
      g.globalAlpha = alpha;
      g.fillStyle = '#5d9a43';
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.t * 5);
      g.beginPath(); g.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
  g.globalAlpha = 1;
}

// ------------------------------------------------------- light & weather
// Day fraction 0..1 (0 = midnight). Darkness drives tint, lamps, stars.
export function darknessAt(dayFraction) {
  const hour = dayFraction * 24;
  if (hour < 5 || hour > 20.5) return 1;
  if (hour < 7.5) return 1 - (hour - 5) / 2.5;
  if (hour > 18) return (hour - 18) / 2.5;
  return 0;
}

function drawDaylight(g, state) {
  const dark = state.darkness;
  const hour = state.dayFraction * 24;
  // Golden-hour warmth near dawn and dusk.
  const golden = Math.max(0, 1 - Math.abs(hour - 18.6) / 1.7)
    + Math.max(0, 1 - Math.abs(hour - 6.6) / 1.4);
  if (golden > 0.02) {
    const grad = g.createLinearGradient(0, 0, VIEW_W, VIEW_H);
    grad.addColorStop(0, `rgba(255,166,77,${0.2 * golden})`);
    grad.addColorStop(1, `rgba(200,80,90,${0.12 * golden})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (dark > 0.02) {
    g.fillStyle = `rgba(16,24,58,${0.52 * dark})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    // Stars.
    for (let i = 0; i < 130; i++) {
      const sx = (i * 379.3) % VIEW_W;
      const sy = (i * 211.7) % (VIEW_H * 0.72);
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.6 + i * 1.7));
      g.globalAlpha = dark * twinkle * 0.9;
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(sx, sy, i % 9 === 0 ? 2.1 : 1.2, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // Aurora ribbons over the northern snowfield.
    if (state.player.y < 1100) {
      for (let band = 0; band < 3; band++) {
        g.beginPath();
        for (let sx = -40; sx <= VIEW_W + 40; sx += 40) {
          const sy = 66 + band * 34 + Math.sin(sx * 0.006 + state.time * 0.35 + band * 1.7) * 26;
          if (sx === -40) g.moveTo(sx, sy); else g.lineTo(sx, sy);
        }
        for (let sx = VIEW_W + 40; sx >= -40; sx -= 40) {
          const sy = 128 + band * 34 + Math.sin(sx * 0.006 + state.time * 0.35 + band * 1.7) * 26;
          g.lineTo(sx, sy);
        }
        g.closePath();
        const auroraGrad = g.createLinearGradient(0, 40, 0, 230);
        const hues = ['90,230,170', '110,200,240', '190,140,240'];
        auroraGrad.addColorStop(0, `rgba(${hues[band]},${0.22 * dark})`);
        auroraGrad.addColorStop(1, `rgba(${hues[band]},0)`);
        g.fillStyle = auroraGrad;
        g.fill();
      }
    }
    // Moon.
    const mx = VIEW_W - 190;
    const my = 96;
    const moonGlow = g.createRadialGradient(mx, my, 8, mx, my, 92);
    moonGlow.addColorStop(0, `rgba(240,246,255,${0.5 * dark})`);
    moonGlow.addColorStop(1, 'rgba(240,246,255,0)');
    g.fillStyle = moonGlow;
    g.beginPath(); g.arc(mx, my, 92, 0, Math.PI * 2); g.fill();
    g.globalAlpha = dark;
    g.fillStyle = '#f4f7fb';
    g.beginPath(); g.arc(mx, my, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d5dee8';
    g.beginPath(); g.arc(mx - 9, my - 6, 6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(mx + 10, my + 9, 4.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(mx + 4, my - 14, 3.4, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    // A warm pool of lantern light around Wren.
    const p = worldToScreen(state.camera, state.player.x, state.player.y - 30);
    const lantern = g.createRadialGradient(p.x, p.y, 10, p.x, p.y, 260);
    lantern.addColorStop(0, `rgba(255,205,110,${0.34 * dark})`);
    lantern.addColorStop(1, 'rgba(255,205,110,0)');
    g.fillStyle = lantern;
    g.beginPath(); g.arc(p.x, p.y, 260, 0, Math.PI * 2); g.fill();
  }
}

function drawCloudShadows(g, state) {
  g.fillStyle = 'rgba(30,50,40,0.13)';
  for (let i = 0; i < 6; i++) {
    const speed = 14 + i * 3;
    const cx = ((i * 430 + state.time * speed) % (VIEW_W + 560)) - 280;
    const cy = 70 + ((i * 173) % 560) + Math.sin(state.time * 0.1 + i) * 22;
    for (const [ox, oy, r] of [[0, 0, 120], [90, 18, 84], [-92, 22, 76]]) {
      g.beginPath();
      g.ellipse(cx + ox, cy + oy, r, r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

// Drifting petals in the meadow, snowflakes in Frostmere, sand motes in
// the dunes, fireflies after dark — weather follows the region.
function drawWeather(g, state) {
  const biome = biomeAt(state.player.x, state.player.y);
  const time = state.time;
  if (biome === 'snow') {
    g.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 110; i++) {
      const sx = ((i * 173.3 + time * (26 + (i % 5) * 9)) % (VIEW_W + 40)) - 20;
      const sy = ((i * 241.7 + time * (52 + (i % 7) * 11)) % (VIEW_H + 30)) - 15;
      g.beginPath(); g.arc(sx, sy, 1.6 + (i % 3), 0, Math.PI * 2); g.fill();
    }
  } else if (biome === 'dunes' || biome === 'ruins') {
    g.strokeStyle = 'rgba(240,217,162,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const sx = ((i * 211.3 + time * (130 + (i % 6) * 36)) % (VIEW_W + 90)) - 45;
      const sy = (i * 149.7) % VIEW_H + Math.sin(time * 2 + i) * 9;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 26, sy - 3); g.stroke();
    }
  } else {
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 191.3 + time * (20 + (i % 4) * 8)) % (VIEW_W + 40)) - 20;
      const sy = ((i * 167.7 + time * (13 + (i % 5) * 6)) % (VIEW_H + 30)) - 15
        + Math.sin(time * 1.7 + i * 2.1) * 12;
      g.save();
      g.translate(sx, sy);
      g.rotate(time * 1.8 + i);
      g.globalAlpha = 0.75;
      g.fillStyle = i % 3 === 0 ? '#f7c8dc' : '#cde8a8';
      g.beginPath(); g.ellipse(0, 0, 5.4, 2.9, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }
  if (state.darkness > 0.45) {
    for (const fly of state.wildlife.fireflies) {
      const p = worldToScreen(state.camera, fly.x, fly.y);
      if (p.x < -20 || p.x > VIEW_W + 20 || p.y < -20 || p.y > VIEW_H + 20) continue;
      const glowA = (0.5 + 0.5 * Math.sin(time * 2.6 + fly.phase * 3)) * state.darkness;
      const grad = g.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 15);
      grad.addColorStop(0, `rgba(255,240,160,${0.9 * glowA})`);
      grad.addColorStop(1, 'rgba(255,240,160,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(p.x, p.y, 15, 0, Math.PI * 2); g.fill();
    }
  }
  // Birds cross the sky as little chevrons.
  g.strokeStyle = state.darkness > 0.6 ? 'rgba(200,215,240,0.7)' : 'rgba(46,64,52,0.8)';
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  for (const bird of state.wildlife.birds) {
    const p = worldToScreen(state.camera, bird.x, bird.y);
    if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -40 || p.y > VIEW_H + 40) continue;
    const flap = Math.sin(time * 7 + bird.phase) * 6;
    const dir = bird.vx >= 0 ? 1 : -1;
    g.beginPath();
    g.moveTo(p.x - 11 * dir, p.y - flap);
    g.quadraticCurveTo(p.x, p.y + 3, p.x + 11 * dir, p.y - flap);
    g.stroke();
  }
  // Butterflies.
  if (state.darkness < 0.5) {
    for (const fly of state.wildlife.butterflies) {
      const p = worldToScreen(state.camera, fly.x, fly.y);
      if (p.x < -20 || p.x > VIEW_W + 20 || p.y < -20 || p.y > VIEW_H + 20) continue;
      const flap = Math.abs(Math.sin(time * 11 + fly.phase)) * 0.8 + 0.2;
      g.fillStyle = fly.hue;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(p.x + side * 5 * flap, p.y - 2, 6 * flap, 4.4, side * 0.5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#3a2c1c';
      g.beginPath(); g.ellipse(p.x, p.y, 1.8, 5, 0, 0, Math.PI * 2); g.fill();
    }
  }
}

function drawVignette(g, state) {
  const grad = g.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.52,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98,
  );
  grad.addColorStop(0, 'rgba(10,18,12,0)');
  grad.addColorStop(1, 'rgba(10,18,12,0.34)');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  if (state.player.hurtFlash > 0) {
    g.fillStyle = `rgba(200,50,40,${state.player.hurtFlash * 0.4})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
