// terrain.js — grows the physical vale: ground painting, roads, the
// river and lake, scattered decoration, solid obstacles, and the road
// route planner that draws the golden quest route.
import {
  WORLD_W, WORLD_H, WORLD_SEED, BIOMES, WATER, LANDMARKS,
  ROAD_NODES, ROAD_EDGES, roadNodeById, biomeAt, isWater,
  riverCenterX, RIVER_HALF_WIDTH, BRIDGE_Y, FORD_Y, LAKE, lakeFactor,
} from './config.js';
import { makeRng, makeNoise, clamp, dist } from './random.js';

const noise = makeNoise(WORLD_SEED);

// ---------------------------------------------------------------- houses
// Village cottages and outlying farmhouses. Each is a solid rectangle
// with a roof colour; render.js dresses them up.
export const HOUSES = [
  { x: 700, y: 2440, w: 120, h: 92, roof: '#b5543c', wall: '#f3e2c2', name: 'Marla\'s Cottage' },
  { x: 980, y: 2420, w: 104, h: 84, roof: '#7a5aa0', wall: '#f7ecd4', name: 'Plum Tea House' },
  { x: 640, y: 2660, w: 112, h: 88, roof: '#4d7d8c', wall: '#efe0bd', name: 'Baker\'s House' },
  { x: 1040, y: 2720, w: 118, h: 90, roof: '#a06a35', wall: '#f3e6c8', name: 'Cartwright' },
  { x: 820, y: 2840, w: 100, h: 80, roof: '#96503f', wall: '#f8efdb', name: 'Herb Cottage' },
  { x: 1180, y: 2380, w: 150, h: 96, roof: '#8c5a33', wall: '#e8d3ac', name: 'Stable', stable: true },
  { x: 1680, y: 2280, w: 96, h: 76, roof: '#b5543c', wall: '#f3e2c2', name: 'Miller\'s House' },
  { x: 3520, y: 1980, w: 92, h: 72, roof: '#4d7d8c', wall: '#eef0da', name: 'Fisher\'s Hut' },
  { x: 2280, y: 1660, w: 88, h: 70, roof: '#6d7d4a', wall: '#efe4c4', name: 'Watch Cottage' },
];

// ------------------------------------------------------------- decoration
// One deterministic scatter pass. Decor carries its own seed-ish jitter
// so animation (sway, sparkle) can be derived from position alone.
function scatterWorld() {
  const rng = makeRng(WORLD_SEED ^ 0x5eed);
  const decor = [];
  const solids = [];

  const nearRoad = (x, y, pad) => {
    for (const [a, b] of ROAD_EDGES) {
      const na = roadNodeById(a);
      const nb = roadNodeById(b);
      if (segmentDistance(x, y, na.x, na.y, nb.x, nb.y) < pad) return true;
    }
    return false;
  };
  const nearHouse = (x, y, pad) => HOUSES.some(
    (h) => Math.abs(x - h.x) < h.w / 2 + pad && Math.abs(y - h.y) < h.h / 2 + pad,
  );
  const nearLandmark = (x, y, pad) => LANDMARKS.some((l) => dist(x, y, l.x, l.y) < pad);

  const place = (kind, count, accept, sizeRange) => {
    let placed = 0;
    let guard = count * 40;
    while (placed < count && guard-- > 0) {
      const x = rng.range(60, WORLD_W - 60);
      const y = rng.range(60, WORLD_H - 60);
      const biome = biomeAt(x, y);
      if (isWater(x, y)) continue;
      if (!accept(biome, x, y)) continue;
      if (nearRoad(x, y, 52) || nearHouse(x, y, 26) || nearLandmark(x, y, 90)) continue;
      const item = {
        kind, x, y, biome,
        size: rng.range(sizeRange[0], sizeRange[1]),
        phase: rng.range(0, Math.PI * 2),
        variant: rng.int(0, 3),
      };
      decor.push(item);
      if (kind === 'pine' || kind === 'oak' || kind === 'snowpine' || kind === 'boulder') {
        solids.push({ x, y: y + item.size * 0.18, r: Math.max(10, item.size * 0.16) });
      }
      placed++;
    }
  };

  place('pine', 520, (b) => b === 'forest', [54, 96]);
  place('snowpine', 300, (b) => b === 'snow', [50, 88]);
  place('oak', 240, (b) => b === 'meadow' || b === 'village' || b === 'shore', [48, 84]);
  place('birch', 90, (b) => b === 'forest' || b === 'meadow', [44, 70]);
  place('cactus', 110, (b) => b === 'dunes' || b === 'ruins', [30, 52]);
  place('boulder', 150, () => true, [20, 46]);
  place('flowers', 620, (b) => b === 'meadow' || b === 'village' || b === 'forest', [10, 18]);
  place('grass', 700, (b) => b !== 'snow' && b !== 'dunes', [10, 20]);
  place('reeds', 130, (b, x, y) => b === 'shore' || Math.abs(x - riverCenterX(y)) < 190, [16, 28]);
  place('mushroom', 90, (b) => b === 'forest', [8, 15]);
  place('bones', 26, (b) => b === 'dunes' || b === 'ruins', [18, 34]);
  place('snowdrift', 120, (b) => b === 'snow', [26, 60]);
  place('pillar', 34, (b) => b === 'ruins', [26, 58]);

  // Lamps along the roads near settlements, and signposts at junctions.
  const lamps = [];
  for (const node of ROAD_NODES) {
    lamps.push({ x: node.x + 34, y: node.y - 30, phase: rng.range(0, 6) });
    if (rng.chance(0.6)) lamps.push({ x: node.x - 36, y: node.y + 28, phase: rng.range(0, 6) });
  }
  const signs = ROAD_NODES
    .filter((n) => ['crossroads', 'forestgate', 'bridgewest', 'dunegate', 'meadowgate'].includes(n.id))
    .map((n) => ({ x: n.x + 44, y: n.y + 40 }));

  // Fences around the stable paddock and village gardens.
  const fences = [];
  const fenceRun = (x0, y0, x1, y1) => {
    const steps = Math.floor(dist(x0, y0, x1, y1) / 34);
    for (let i = 0; i <= steps; i++) {
      fences.push({ x: x0 + (x1 - x0) * (i / steps), y: y0 + (y1 - y0) * (i / steps) });
    }
  };
  fenceRun(1080, 2560, 1330, 2560);
  fenceRun(1330, 2560, 1330, 2680);
  fenceRun(1080, 2680, 1330, 2680);
  fenceRun(560, 2560, 560, 2760);
  fenceRun(560, 2760, 760, 2760);

  for (const h of HOUSES) solids.push({ x: h.x, y: h.y + 6, r: Math.max(h.w, h.h) * 0.42, rect: h });
  for (const l of LANDMARKS) {
    if (['tower', 'windmill', 'shrine', 'elderpine'].includes(l.kind)) {
      solids.push({ x: l.x, y: l.y + 10, r: l.kind === 'elderpine' ? 34 : 52 });
    }
  }

  decor.sort((a, b) => a.y - b.y);
  return { decor, solids, lamps, signs, fences };
}

export function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}

export const WORLD_DECOR = scatterWorld();

// Push a circle out of every solid it overlaps; returns corrected pos.
export function resolveCollisions(x, y, radius) {
  let cx = clamp(x, 40, WORLD_W - 40);
  let cy = clamp(y, 40, WORLD_H - 40);
  for (const s of WORLD_DECOR.solids) {
    const d = dist(cx, cy, s.x, s.y);
    const min = radius + s.r;
    if (d > 0.001 && d < min) {
      cx = s.x + ((cx - s.x) / d) * min;
      cy = s.y + ((cy - s.y) / d) * min;
    }
  }
  return { x: cx, y: cy };
}

// ---------------------------------------------------------- ground canvas
// The static ground (biomes, roads, river, lake, bridge deck, village
// plaza) is painted once at half scale and blitted each frame.
export const GROUND_SCALE = 0.5;
let groundCanvas = null;

export function buildGroundCanvas() {
  if (groundCanvas) return groundCanvas;
  const c = document.createElement('canvas');
  c.width = WORLD_W * GROUND_SCALE;
  c.height = WORLD_H * GROUND_SCALE;
  const g = c.getContext('2d');
  g.scale(GROUND_SCALE, GROUND_SCALE);
  paintBiomeTiles(g);
  paintLake(g);
  paintRiver(g);
  paintRoads(g);
  paintVillagePlaza(g);
  paintBridgeDeck(g);
  paintShoreFoam(g);
  groundCanvas = c;
  return c;
}

function paintBiomeTiles(g) {
  const tile = 96;
  for (let y = 0; y < WORLD_H; y += tile) {
    for (let x = 0; x < WORLD_W; x += tile) {
      const biome = BIOMES[biomeAt(x + tile / 2, y + tile / 2)];
      const n = noise.fbm(x * 0.0016, y * 0.0016, 3);
      g.fillStyle = n > 0.62 ? biome.groundAlt : n < 0.36 ? biome.deep : biome.ground;
      g.fillRect(x - 1, y - 1, tile + 2, tile + 2);
    }
  }
  // Soft mottling so large fields of one colour still feel hand-painted.
  const rng = makeRng(WORLD_SEED ^ 0xbeef);
  for (let i = 0; i < 2600; i++) {
    const x = rng.range(0, WORLD_W);
    const y = rng.range(0, WORLD_H);
    const biome = BIOMES[biomeAt(x, y)];
    g.globalAlpha = rng.range(0.05, 0.16);
    g.fillStyle = rng.chance(0.5) ? biome.groundAlt : biome.deep;
    g.beginPath();
    g.ellipse(x, y, rng.range(24, 90), rng.range(14, 44), rng.range(0, 3), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Dune ripple arcs.
  g.strokeStyle = 'rgba(180,140,80,0.35)';
  g.lineWidth = 3;
  for (let i = 0; i < 130; i++) {
    const x = rng.range(3150, 4750);
    const y = rng.range(2250, 3550);
    if (biomeAt(x, y) !== 'dunes' && biomeAt(x, y) !== 'ruins') continue;
    g.beginPath();
    g.arc(x, y, rng.range(30, 90), 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  }
}

function paintLake(g) {
  const grad = g.createRadialGradient(LAKE.x, LAKE.y, 60, LAKE.x, LAKE.y, LAKE.rx);
  grad.addColorStop(0, WATER.deep);
  grad.addColorStop(0.75, WATER.shallow);
  grad.addColorStop(1, '#8fd0dc');
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  g.fill();
  // Sun glitter speckles baked into the shallows.
  const rng = makeRng(WORLD_SEED ^ 0x1a4e);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 240; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next()) * 0.92;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * r;
    const y = LAKE.y + Math.sin(a) * LAKE.ry * r;
    g.fillRect(x, y, rng.range(4, 14), 2);
  }
}

function paintRiver(g) {
  const trace = (halfWidth, style) => {
    g.strokeStyle = style;
    g.lineWidth = halfWidth * 2;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    for (let y = -60; y <= WORLD_H + 60; y += 60) {
      const x = riverCenterX(y);
      if (y === -60) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  };
  trace(RIVER_HALF_WIDTH + 26, '#cbbd8d'); // sandy banks
  trace(RIVER_HALF_WIDTH, WATER.shallow);
  trace(RIVER_HALF_WIDTH - 34, WATER.deep);
  // The shallow ford south of the bridge.
  g.fillStyle = 'rgba(220,205,160,0.85)';
  g.beginPath();
  g.ellipse(riverCenterX(FORD_Y), FORD_Y, RIVER_HALF_WIDTH + 30, 52, 0, 0, Math.PI * 2);
  g.fill();
}

function paintRoads(g) {
  const strokeRoad = (width, style, dash) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.setLineDash(dash || []);
    for (const [a, b] of ROAD_EDGES) {
      const na = roadNodeById(a);
      const nb = roadNodeById(b);
      // A gentle bow so roads feel walked-in rather than ruled.
      const mx = (na.x + nb.x) / 2 + Math.sin((na.x + nb.y) * 0.01) * 36;
      const my = (na.y + nb.y) / 2 + Math.cos((nb.x + na.y) * 0.01) * 36;
      g.beginPath();
      g.moveTo(na.x, na.y);
      g.quadraticCurveTo(mx, my, nb.x, nb.y);
      g.stroke();
    }
    g.setLineDash([]);
  };
  strokeRoad(46, 'rgba(120,92,58,0.55)');
  strokeRoad(36, '#c8a878');
  strokeRoad(28, '#d9bc8c');
  strokeRoad(3, 'rgba(255,244,214,0.8)', [16, 22]);
}

function paintVillagePlaza(g) {
  g.fillStyle = '#d9bc8c';
  g.beginPath();
  g.ellipse(880, 2620, 210, 150, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(140,110,70,0.6)';
  g.lineWidth = 4;
  for (const r of [60, 110, 160]) {
    g.beginPath();
    g.ellipse(880, 2620, r * 1.35, r, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // The village well at the plaza heart.
  g.fillStyle = '#8d8d94';
  g.beginPath(); g.arc(880, 2620, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = WATER.deep;
  g.beginPath(); g.arc(880, 2620, 20, 0, Math.PI * 2); g.fill();
}

function paintBridgeDeck(g) {
  const cx = riverCenterX(BRIDGE_Y);
  g.save();
  g.translate(cx, BRIDGE_Y);
  g.fillStyle = '#9a9aa2';
  g.fillRect(-RIVER_HALF_WIDTH - 110, -56, (RIVER_HALF_WIDTH + 110) * 2, 112);
  g.fillStyle = '#b5b5bc';
  g.fillRect(-RIVER_HALF_WIDTH - 110, -48, (RIVER_HALF_WIDTH + 110) * 2, 96);
  g.strokeStyle = 'rgba(90,90,100,0.55)';
  g.lineWidth = 3;
  for (let x = -RIVER_HALF_WIDTH - 100; x < RIVER_HALF_WIDTH + 110; x += 42) {
    g.beginPath(); g.moveTo(x, -48); g.lineTo(x, 48); g.stroke();
  }
  g.restore();
}

function paintShoreFoam(g) {
  g.strokeStyle = WATER.foam;
  g.globalAlpha = 0.75;
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx - 4, LAKE.ry - 4, 0, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
}

// ------------------------------------------------------------ route planner
// Dijkstra over the road graph. The quest route is: walk to the nearest
// road node, follow roads, then strike out to the objective.
function nearestRoadNode(x, y) {
  let best = ROAD_NODES[0];
  let bestD = Infinity;
  for (const n of ROAD_NODES) {
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function planRoute(fromX, fromY, toX, toY) {
  const start = nearestRoadNode(fromX, fromY);
  const goal = nearestRoadNode(toX, toY);
  const adjacency = new Map(ROAD_NODES.map((n) => [n.id, []]));
  for (const [a, b] of ROAD_EDGES) {
    const na = roadNodeById(a);
    const nb = roadNodeById(b);
    const w = dist(na.x, na.y, nb.x, nb.y);
    adjacency.get(a).push({ to: b, w });
    adjacency.get(b).push({ to: a, w });
  }
  const distTo = new Map([[start.id, 0]]);
  const cameFrom = new Map();
  const open = new Set([start.id]);
  while (open.size > 0) {
    let current = null;
    let best = Infinity;
    for (const id of open) {
      if ((distTo.get(id) ?? Infinity) < best) { best = distTo.get(id); current = id; }
    }
    if (current === goal.id) break;
    open.delete(current);
    for (const edge of adjacency.get(current)) {
      const alt = best + edge.w;
      if (alt < (distTo.get(edge.to) ?? Infinity)) {
        distTo.set(edge.to, alt);
        cameFrom.set(edge.to, current);
        open.add(edge.to);
      }
    }
  }
  const ids = [goal.id];
  let cursor = goal.id;
  while (cursor !== start.id && cameFrom.has(cursor)) {
    cursor = cameFrom.get(cursor);
    ids.unshift(cursor);
  }
  const points = [{ x: fromX, y: fromY }];
  for (const id of ids) {
    const n = roadNodeById(id);
    points.push({ x: n.x, y: n.y });
  }
  points.push({ x: toX, y: toY });
  // Drop near-duplicate points so the dashed line stays clean.
  return points.filter((p, i) => i === 0 || dist(p.x, p.y, points[i - 1].x, points[i - 1].y) > 60);
}

export function routeLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  }
  return total;
}

export { lakeFactor };
