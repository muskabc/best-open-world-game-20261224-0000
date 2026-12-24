// config.js — the shape of Embervale: its size, regions, landmarks and
// the road network that ties them together. Pure data; no drawing here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 4800;
export const WORLD_H = 3600;
export const WORLD_SEED = 20261224;

export const GAME_TITLE = 'EMBERVALE';
export const GAME_SUBTITLE = 'The Sunshard Trail';
export const HERO_NAME = 'Wren';
export const HORSE_NAME = 'Cinder';

// The six regions of the vale. Terrain painting and the map both read
// these colours, so the parchment map always matches the ground.
export const BIOMES = {
  meadow:  { label: 'Sunpetal Meadow', ground: '#79b657', groundAlt: '#8cc46a', deep: '#5d9a43' },
  forest:  { label: 'Pinefall Forest', ground: '#4d7d4a', groundAlt: '#5c8f57', deep: '#3a633c' },
  snow:    { label: 'Frostmere Snowfield', ground: '#e9f1f4', groundAlt: '#f7fbfd', deep: '#c8dde8' },
  dunes:   { label: 'Belldune Sands', ground: '#e6c98a', groundAlt: '#f0d9a2', deep: '#d3af6d' },
  shore:   { label: 'Mirror Lake Shore', ground: '#d9cf9e', groundAlt: '#e7dda9', deep: '#c2b57f' },
  ruins:   { label: 'Sunken Bell Ruins', ground: '#a8a583', groundAlt: '#bab793', deep: '#8d8c6c' },
  village: { label: 'Bramblewick Village', ground: '#86ba5e', groundAlt: '#96c66e', deep: '#6ea24c' },
};

export const WATER = {
  shallow: '#57b6c9',
  deep: '#2e7fa8',
  foam: '#dff6fb',
};

// Landmarks the player can discover. `kind` picks the drawn structure,
// `icon` is the glyph stamped on the map and minimap.
export const LANDMARKS = [
  { id: 'village', name: 'Bramblewick Village', kind: 'village', icon: '⌂', x: 880, y: 2620, region: 'village',
    blurb: 'Home. Lanterns, thatch, and Elder Marla\'s famous plum tea.' },
  { id: 'windmill', name: 'Windmill Hill', kind: 'windmill', icon: '✦', x: 1760, y: 2140, region: 'meadow',
    blurb: 'Miller Tobin grinds sunpetal flour when the west wind agrees.' },
  { id: 'tower', name: 'Emberwatch Tower', kind: 'tower', icon: '♜', x: 2430, y: 1480, region: 'meadow',
    blurb: 'The old watchtower. Its beacon has slept for forty years.' },
  { id: 'elderpine', name: 'The Elder Pine', kind: 'elderpine', icon: '♣', x: 760, y: 920, region: 'forest',
    blurb: 'Older than the village. Fireflies nest in its crown.' },
  { id: 'shrine', name: 'Frostmere Shrine', kind: 'shrine', icon: '❄', x: 2520, y: 430, region: 'snow',
    blurb: 'Where the Sunshard fell, the snow never quite melts.' },
  { id: 'lake', name: 'Mirror Lake', kind: 'dock', icon: '≈', x: 3620, y: 1760, region: 'shore',
    blurb: 'Still as glass at dawn. Fisher Pell swears the pearls sing.' },
  { id: 'bridge', name: 'Stonebridge', kind: 'bridge', icon: '⌒', x: 2960, y: 2380, region: 'meadow',
    blurb: 'Three arches over the Bramble River, built by bell-founders.' },
  { id: 'ruins', name: 'Sunken Bell Ruins', kind: 'ruins', icon: '♔', x: 4140, y: 3020, region: 'ruins',
    blurb: 'A drowned chapel. Its bells ring under the sand on windy nights.' },
  { id: 'dunes', name: 'Dune of Bells', kind: 'dune', icon: '△', x: 3560, y: 2920, region: 'dunes',
    blurb: 'The tallest dune in the vale. You can see three regions from its crest.' },
  { id: 'stable', name: 'Cinder\'s Stable', kind: 'stable', icon: '♞', x: 1180, y: 2480, region: 'village',
    blurb: 'Cinder the horse waits here, saddled and impatient.' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Road graph nodes. Roads are drawn along these polylines and the quest
// route planner walks the graph, so the golden route line follows real
// roads instead of cutting through the lake.
export const ROAD_NODES = [
  { id: 'village', x: 880, y: 2620 },
  { id: 'stable', x: 1180, y: 2480 },
  { id: 'meadowgate', x: 1420, y: 2380 },
  { id: 'windmill', x: 1760, y: 2140 },
  { id: 'crossroads', x: 2080, y: 1980 },
  { id: 'towerfoot', x: 2430, y: 1620 },
  { id: 'forestgate', x: 1500, y: 1500 },
  { id: 'elderpine', x: 880, y: 1080 },
  { id: 'northpass', x: 1760, y: 760 },
  { id: 'shrine', x: 2520, y: 560 },
  { id: 'bridgewest', x: 2780, y: 2380 },
  { id: 'bridgeeast', x: 3140, y: 2380 },
  { id: 'lakeroad', x: 3420, y: 2140 },
  { id: 'dock', x: 3620, y: 1900 },
  { id: 'dunegate', x: 3380, y: 2720 },
  { id: 'dune', x: 3660, y: 2920 },
  { id: 'ruins', x: 4040, y: 3020 },
  { id: 'southmeadow', x: 1500, y: 2920 },
  { id: 'riversouth', x: 2300, y: 2880 },
  { id: 'bridgesouth', x: 2820, y: 2720 },
];

export const ROAD_EDGES = [
  ['village', 'stable'], ['stable', 'meadowgate'], ['meadowgate', 'windmill'],
  ['windmill', 'crossroads'], ['crossroads', 'towerfoot'],
  ['crossroads', 'forestgate'], ['forestgate', 'elderpine'],
  ['forestgate', 'northpass'], ['northpass', 'shrine'],
  ['towerfoot', 'shrine'],
  ['crossroads', 'bridgewest'], ['bridgewest', 'bridgeeast'],
  ['bridgeeast', 'lakeroad'], ['lakeroad', 'dock'],
  ['bridgeeast', 'dunegate'], ['dunegate', 'dune'], ['dune', 'ruins'],
  ['village', 'southmeadow'], ['southmeadow', 'riversouth'],
  ['riversouth', 'bridgesouth'], ['bridgesouth', 'bridgewest'],
  ['meadowgate', 'southmeadow'],
];

export const roadNodeById = (id) => ROAD_NODES.find((n) => n.id === id);

// The Bramble River: a meandering north-south band. Stonebridge and a
// shallow ford are the dry crossings; elsewhere Wren can swim slowly.
export function riverCenterX(y) {
  return 2960 + Math.sin(y * 0.0016) * 130 + Math.sin(y * 0.0042 + 1.7) * 46;
}
export const RIVER_HALF_WIDTH = 92;
export const BRIDGE_Y = 2380;
export const BRIDGE_HALF = 58;
export const FORD_Y = 3120;

// Mirror Lake is an ellipse east of the river.
export const LAKE = { x: 3960, y: 1620, rx: 560, ry: 400 };

export function lakeFactor(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy; // < 1 is open water
}

// Which region a point belongs to. Borders wobble with a sine field so
// they never look like ruled rectangles on the map.
export function biomeAt(x, y) {
  const wobble = Math.sin(x * 0.0011 + y * 0.0007) * 140 + Math.sin(y * 0.0021) * 70;
  if (lakeFactor(x, y) < 1.18) return 'shore';
  if (y + wobble < 720) return 'snow';
  if (x < 1500 && y < 1750) return 'forest';
  if (x > 3450 && y > 2450) return x > 3850 && y > 2750 ? 'ruins' : 'dunes';
  if (x > 3200 && y > 2200) return 'dunes';
  const dv = Math.hypot(x - 880, y - 2620);
  if (dv < 430) return 'village';
  return 'meadow';
}

export function isWater(x, y) {
  if (lakeFactor(x, y) < 0.97) return true;
  if (Math.abs(x - riverCenterX(y)) < RIVER_HALF_WIDTH) {
    if (Math.abs(y - BRIDGE_Y) < BRIDGE_HALF) return false; // the bridge deck
    return true;
  }
  return false;
}

export function isDeepWater(x, y) {
  if (lakeFactor(x, y) < 0.72) return true;
  if (Math.abs(x - riverCenterX(y)) < RIVER_HALF_WIDTH - 26
    && Math.abs(y - BRIDGE_Y) >= BRIDGE_HALF
    && Math.abs(y - FORD_Y) >= 46) return true;
  return false;
}

export function onBridge(x, y) {
  return Math.abs(y - BRIDGE_Y) < BRIDGE_HALF
    && Math.abs(x - riverCenterX(y)) < RIVER_HALF_WIDTH + 90;
}

// Player tuning, in one place so feel can be adjusted without hunting.
export const TUNING = {
  walkSpeed: 215,
  sprintSpeed: 345,
  swimSpeed: 105,
  horseWalk: 330,
  horseGallop: 565,
  playerRadius: 15,
  horseRadius: 24,
  interactRange: 86,
  dayLengthSeconds: 420,
};
