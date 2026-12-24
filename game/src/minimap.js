// minimap.js — the parchment cartography of Embervale: an always-on
// minimap in the corner and the full map (M) with every region named,
// the road network, the golden quest route and a legend.
import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, BIOMES, LANDMARKS, ROAD_EDGES,
  roadNodeById, biomeAt, riverCenterX, LAKE, GAME_TITLE,
} from './config.js';
import { clamp } from './random.js';
import { questProgressText } from './quests.js';

// A tiny painted map of the whole vale, rendered once and reused by
// both the minimap and the full map so they always agree.
let mapCanvas = null;
const MAP_SCALE = 0.22;

export function buildMapCanvas() {
  if (mapCanvas) return mapCanvas;
  const c = document.createElement('canvas');
  c.width = Math.ceil(WORLD_W * MAP_SCALE);
  c.height = Math.ceil(WORLD_H * MAP_SCALE);
  const g = c.getContext('2d');
  g.scale(MAP_SCALE, MAP_SCALE);
  const tile = 48;
  for (let y = 0; y < WORLD_H; y += tile) {
    for (let x = 0; x < WORLD_W; x += tile) {
      g.fillStyle = BIOMES[biomeAt(x + tile / 2, y + tile / 2)].ground;
      g.fillRect(x - 1, y - 1, tile + 2, tile + 2);
    }
  }
  // Lake and river in map blue.
  g.fillStyle = '#57b6c9';
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#57b6c9';
  g.lineWidth = 150;
  g.lineJoin = 'round';
  g.beginPath();
  for (let y = -40; y <= WORLD_H + 40; y += 80) {
    const x = riverCenterX(y);
    if (y === -40) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  // Roads as worn brown lines.
  g.strokeStyle = 'rgba(122,90,58,0.85)';
  g.lineWidth = 34;
  g.lineCap = 'round';
  for (const [a, b] of ROAD_EDGES) {
    const na = roadNodeById(a);
    const nb = roadNodeById(b);
    g.beginPath();
    g.moveTo(na.x, na.y);
    g.lineTo(nb.x, nb.y);
    g.stroke();
  }
  g.strokeStyle = '#e3cda0';
  g.lineWidth = 18;
  for (const [a, b] of ROAD_EDGES) {
    const na = roadNodeById(a);
    const nb = roadNodeById(b);
    g.beginPath();
    g.moveTo(na.x, na.y);
    g.lineTo(nb.x, nb.y);
    g.stroke();
  }
  mapCanvas = c;
  return c;
}

function parchmentPanel(g, x, y, w, h, radius = 14) {
  g.save();
  g.shadowColor = 'rgba(10,16,10,0.55)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 5;
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#f7ecd4');
  grad.addColorStop(1, '#ecd9ae');
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.fill();
  g.restore();
  g.strokeStyle = '#8c6a44';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.stroke();
  g.strokeStyle = 'rgba(140,106,68,0.5)';
  g.lineWidth = 1.6;
  g.beginPath(); g.roundRect(x + 6, y + 6, w - 12, h - 12, radius - 5); g.stroke();
}

export { parchmentPanel };

// -------------------------------------------------------------- minimap
export function drawMinimap(g, state) {
  const size = 208;
  const x = VIEW_W - size - 18;
  const y = 18;
  parchmentPanel(g, x - 8, y - 8, size + 16, size + 58, 16);
  g.fillStyle = '#5a4316';
  g.font = 'bold 16px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('✦ EMBERVALE MAP ✦', x + size / 2, y + 14);

  const map = buildMapCanvas();
  const view = 1750; // world units across the minimap window
  const sx = clamp(state.player.x - view / 2, 0, WORLD_W - view);
  const sy = clamp(state.player.y - view / 2, 0, WORLD_H - view);
  g.save();
  g.beginPath(); g.roundRect(x, y + 22, size, size, 10); g.clip();
  g.drawImage(
    map,
    sx * MAP_SCALE, sy * MAP_SCALE, view * MAP_SCALE, view * MAP_SCALE,
    x, y + 22, size, size,
  );
  const toMini = (wx, wy) => ({
    x: x + ((wx - sx) / view) * size,
    y: y + 22 + ((wy - sy) / view) * size,
  });
  drawRouteOnMap(g, state, toMini, 3.4);
  // Landmark pins.
  g.font = 'bold 13px Georgia, serif';
  g.textAlign = 'center';
  for (const landmark of LANDMARKS) {
    const p = toMini(landmark.x, landmark.y);
    if (p.x < x - 8 || p.x > x + size + 8 || p.y < y + 14 || p.y > y + 22 + size + 8) continue;
    g.fillStyle = 'rgba(247,236,212,0.95)';
    g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8c6a44';
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#5a4316';
    g.fillText(landmark.icon, p.x, p.y + 4.5);
  }
  drawObjectivePin(g, state, toMini, 11);
  drawPlayerPin(g, state, toMini(state.player.x, state.player.y), 8);
  g.restore();
  g.strokeStyle = '#8c6a44';
  g.lineWidth = 2.6;
  g.beginPath(); g.roundRect(x, y + 22, size, size, 10); g.stroke();
  // Region name under the minimap.
  g.fillStyle = '#5a4316';
  g.font = 'italic bold 15px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(BIOMES[biomeAt(state.player.x, state.player.y)].label, x + size / 2, y + size + 40);
}

function drawRouteOnMap(g, state, project, width) {
  const route = state.route;
  if (!route || route.length < 2 || state.quest.finished) return;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(120,80,10,0.65)';
  g.lineWidth = width + 2.4;
  g.setLineDash([1, width * 2.6]);
  g.lineDashOffset = -state.time * 26;
  g.beginPath();
  route.forEach((p, i) => {
    const s = project(p.x, p.y);
    if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y);
  });
  g.stroke();
  g.strokeStyle = '#e8a81c';
  g.lineWidth = width;
  g.beginPath();
  route.forEach((p, i) => {
    const s = project(p.x, p.y);
    if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y);
  });
  g.stroke();
  g.restore();
}

function drawObjectivePin(g, state, project, radius) {
  const step = state.questStep;
  if (!step || state.quest.finished) return;
  const p = project(step.target.x, step.target.y);
  const pulse = 1 + Math.sin(state.time * 4.4) * 0.16;
  g.fillStyle = '#ffd94d';
  g.strokeStyle = '#8c6a16';
  g.lineWidth = 2.2;
  g.beginPath(); g.arc(p.x, p.y, radius * pulse, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#5a4316';
  g.font = `bold ${radius + 3}px Georgia, serif`;
  g.textAlign = 'center';
  g.fillText('★', p.x, p.y + radius * 0.42);
}

function drawPlayerPin(g, state, p, radius) {
  const heading = state.player.heading;
  g.save();
  g.translate(p.x, p.y);
  g.rotate(heading);
  g.fillStyle = '#1f7a72';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(radius + 5, 0);
  g.lineTo(-radius, -radius * 0.78);
  g.lineTo(-radius * 0.4, 0);
  g.lineTo(-radius, radius * 0.78);
  g.closePath();
  g.fill(); g.stroke();
  g.restore();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(p.x, p.y, 3, 0, Math.PI * 2); g.fill();
}

// -------------------------------------------------------------- full map
const REGION_LABELS = [
  { text: 'FROSTMERE SNOWFIELD', x: 1500, y: 360 },
  { text: 'PINEFALL FOREST', x: 820, y: 1420 },
  { text: 'SUNPETAL MEADOW', x: 1850, y: 2620 },
  { text: 'MIRROR LAKE', x: 4160, y: 1560 },
  { text: 'BELLDUNE SANDS', x: 3480, y: 3300 },
  { text: 'BRAMBLE RIVER', x: 2960, y: 980, rotate: true },
];

export function drawFullMap(g, state) {
  g.fillStyle = 'rgba(14,22,16,0.72)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const panelW = 1010;
  const panelH = 652;
  const px = (VIEW_W - panelW) / 2;
  const py = (VIEW_H - panelH) / 2;
  parchmentPanel(g, px, py, panelW, panelH, 20);

  g.fillStyle = '#5a4316';
  g.textAlign = 'center';
  g.font = 'bold 34px Georgia, serif';
  g.fillText(`✦ ${GAME_TITLE} ✦`, VIEW_W / 2, py + 46);
  g.font = 'italic 17px Georgia, serif';
  g.fillStyle = '#7a5a38';
  g.fillText('The Sunshard Trail — every road, landmark and region of the vale', VIEW_W / 2, py + 72);

  const mapX = px + 34;
  const mapY = py + 92;
  const mapW = 700;
  const mapH = 525;
  const map = buildMapCanvas();
  g.save();
  g.beginPath(); g.roundRect(mapX, mapY, mapW, mapH, 12); g.clip();
  g.drawImage(map, mapX, mapY, mapW, mapH);
  const project = (wx, wy) => ({
    x: mapX + (wx / WORLD_W) * mapW,
    y: mapY + (wy / WORLD_H) * mapH,
  });
  drawRouteOnMap(g, state, project, 4.6);
  // Region names lettered across the parchment.
  g.textAlign = 'center';
  for (const label of REGION_LABELS) {
    const p = project(label.x, label.y);
    g.save();
    g.translate(p.x, p.y);
    if (label.rotate) g.rotate(Math.PI / 2 - 0.06);
    g.font = 'bold 17px Georgia, serif';
    g.fillStyle = 'rgba(247,236,212,0.85)';
    g.fillText(label.text, 1.5, 1.5);
    g.fillStyle = 'rgba(74,56,32,0.92)';
    g.fillText(label.text, 0, 0);
    g.restore();
  }
  // Landmark pins with names.
  for (const landmark of LANDMARKS) {
    const p = project(landmark.x, landmark.y);
    const discovered = state.discovered.has(landmark.id);
    g.fillStyle = discovered ? '#fff7e0' : 'rgba(247,236,212,0.75)';
    g.beginPath(); g.arc(p.x, p.y, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8c6a44';
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(p.x, p.y, 13, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#5a4316';
    g.font = 'bold 15px Georgia, serif';
    g.fillText(landmark.icon, p.x, p.y + 5);
    g.font = 'bold 14.5px Georgia, serif';
    const label = discovered ? landmark.name : 'Undiscovered';
    const w = g.measureText(label).width + 12;
    const below = ['village', 'stable', 'dune'].includes(landmark.id);
    const ly = below ? p.y + 34 : p.y - 24;
    g.fillStyle = 'rgba(247,236,212,0.92)';
    g.beginPath(); g.roundRect(p.x - w / 2, ly - 13, w, 19, 6); g.fill();
    g.fillStyle = '#43331d';
    g.fillText(label, p.x, ly + 1);
  }
  drawObjectivePin(g, state, project, 15);
  // Cinder's pin when left behind.
  if (!state.player.mounted) {
    const hp = project(state.horse.x, state.horse.y);
    g.fillStyle = '#a05e33';
    g.beginPath(); g.arc(hp.x, hp.y, 10, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(hp.x, hp.y, 10, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff';
    g.font = 'bold 12px Georgia, serif';
    g.fillText('♞', hp.x, hp.y + 4);
  }
  drawPlayerPin(g, state, project(state.player.x, state.player.y), 11);
  g.restore();
  g.strokeStyle = '#8c6a44';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(mapX, mapY, mapW, mapH, 12); g.stroke();

  drawMapSidePanel(g, state, px + 758, mapY, 218, mapH);
  g.fillStyle = '#7a5a38';
  g.font = 'italic 16px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Press M or TAB to close the map · the golden route follows the roads', VIEW_W / 2, py + panelH - 18);
}

function drawMapSidePanel(g, state, x, y, w, h) {
  g.fillStyle = 'rgba(255,250,236,0.65)';
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(140,106,68,0.6)';
  g.lineWidth = 2;
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.stroke();
  let cy = y + 34;
  g.textAlign = 'left';
  g.fillStyle = '#5a4316';
  g.font = 'bold 19px Georgia, serif';
  g.fillText('★ CURRENT TASK', x + 16, cy);
  cy += 26;
  g.font = '15.5px Georgia, serif';
  g.fillStyle = '#43331d';
  cy = wrapText(g, questProgressText(state.quest, state.inventory), x + 16, cy, w - 32, 21);
  cy += 14;
  g.fillStyle = '#5a4316';
  g.font = 'bold 19px Georgia, serif';
  g.fillText('✦ LEGEND', x + 16, cy);
  cy += 28;
  const legend = [
    ['➤', 'You (Wren)', '#1f7a72'],
    ['♞', 'Cinder the horse', '#a05e33'],
    ['★', 'Quest objective', '#c99a2c'],
    ['⌂', 'Village', '#5a4316'],
    ['♜', 'Emberwatch Tower', '#5a4316'],
    ['❄', 'Frostmere Shrine', '#4d7d8c'],
    ['≈', 'Mirror Lake dock', '#4d7d8c'],
    ['♔', 'Sunken Bell Ruins', '#5a4316'],
  ];
  g.font = '15.5px Georgia, serif';
  for (const [glyph, label, color] of legend) {
    g.fillStyle = color;
    g.font = 'bold 16px Georgia, serif';
    g.fillText(glyph, x + 16, cy);
    g.fillStyle = '#43331d';
    g.font = '15.5px Georgia, serif';
    g.fillText(label, x + 42, cy);
    cy += 22;
  }
  cy += 6;
  g.fillStyle = '#5a4316';
  g.font = 'bold 19px Georgia, serif';
  g.fillText('✿ JOURNAL', x + 16, cy);
  cy += 27;
  g.font = '15.5px Georgia, serif';
  g.fillStyle = '#43331d';
  const lines = [
    `Landmarks found  ${state.discovered.size}/10`,
    `Star shards  ${state.inventory.starshard || 0}/10`,
    `Coins  ${state.inventory.coin || 0}`,
    `Sprites burst  ${state.spritesBurst}`,
    `Trail steps  ${state.quest.completed.length}/8`,
  ];
  for (const line of lines) {
    g.fillText(line, x + 16, cy);
    cy += 22;
  }
  // Compass rose, tucked into the panel's bottom-right corner.
  const cx = x + w - 50;
  const cyy = y + h - 50;
  g.strokeStyle = '#8c6a44';
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cyy, 30, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - Math.PI / 2;
    g.fillStyle = i === 0 ? '#c94f3d' : '#8c6a44';
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 28, cyy + Math.sin(a) * 28);
    g.lineTo(cx + Math.cos(a + 0.32) * 8, cyy + Math.sin(a + 0.32) * 8);
    g.lineTo(cx + Math.cos(a - 0.32) * 8, cyy + Math.sin(a - 0.32) * 8);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#5a4316';
  g.font = 'bold 15px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('N', cx, cyy - 36);
}

export function wrapText(g, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (g.measureText(trial).width > maxWidth && line) {
      g.fillText(line, x, cy);
      cy += lineHeight;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) {
    g.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}
