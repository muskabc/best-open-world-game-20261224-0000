// world.js — the vale's inhabitants and treasures: villagers with
// dialogue, wandering thorn-sprites, and every collectible worth
// straying off the road for.
import { makeRng, dist } from './random.js';
import { WORLD_SEED } from './config.js';

// Villagers. `lines` rotate as you talk; quest givers get extra lines
// from quests.js when their step is active.
export const NPCS = [
  { id: 'marla', name: 'Elder Marla', role: 'Village Elder', x: 880, y: 2540,
    coat: '#7a4a8c', skin: '#e8b48c', hair: '#e8e4da', hat: 'bun',
    lines: [
      'The Sunshard fell beyond Frostmere, Wren. Without its light the beacon sleeps.',
      'Follow the golden route, dear. The roads remember the way even when we forget.',
      'Cinder is saddled at the stable. That horse outruns the west wind.',
    ] },
  { id: 'tobin', name: 'Miller Tobin', role: 'Windmill Keeper', x: 1840, y: 2200,
    coat: '#a06a35', skin: '#d99a68', hair: '#5a3d24', hat: 'cap',
    lines: [
      'Sunpetal flour makes bread that glows. Glows! Try sleeping after that.',
      'Thorn-sprites nest by the ruins now. Mind your ankles, and swing with SPACE.',
      'From my hill you can see the tower, the lake and the dunes all at once.',
    ] },
  { id: 'pell', name: 'Fisher Pell', role: 'Mirror Lake Fisher', x: 3560, y: 1880,
    coat: '#4d7d8c', skin: '#c98a5e', hair: '#2e2a26', hat: 'hood',
    lines: [
      'Lake pearls hum when a storm is coming. Today they are only humming a little.',
      'Swim if you must, but the deep water will turn you back. Use the bridge, hero.',
      'My boat stays tied. Last time I lent it, it came back full of frogs.',
    ] },
  { id: 'sable', name: 'Warden Sable', role: 'Emberwatch Warden', x: 2360, y: 1580,
    coat: '#8c3b34', skin: '#a8703f', hair: '#1e1a18', hat: 'helm',
    lines: [
      'Forty years I have kept this tower. Light the beacon and I can finally nap.',
      'The shrine path runs north through the pines. Snow slows feet, not horses.',
      'Star shards fall where the old bells rang. Worth a detour, every one.',
    ] },
  { id: 'pip', name: 'Pip', role: 'Village Kid', x: 760, y: 2740,
    coat: '#4a8c5a', skin: '#f0c49a', hair: '#7a4a24', hat: 'none', small: true,
    lines: [
      'I hid three apples by the well. You can have them if you find them first!',
      'When I grow up I will ride to the Dune of Bells and ring every single one.',
      'The Elder Pine has fireflies even at noon. Nobody believes me.',
    ] },
  { id: 'odo', name: 'Bell-founder Odo', role: 'Ruins Hermit', x: 4060, y: 2920,
    coat: '#6d6d7d', skin: '#d9a878', hair: '#b8b4aa', hat: 'hood',
    lines: [
      'These ruins were a chapel before the sand came. The bells still know the hymns.',
      'Thorn-sprites hate a swung blade. Two good hits and they burst into petals.',
      'Bring the shard home, Wren, and every bell in the vale will answer.',
    ] },
];

export function makeNpcState() {
  return NPCS.map((n) => ({
    ...n,
    homeX: n.x, homeY: n.y,
    facing: 1, walkPhase: Math.random() * 6,
    wanderT: 2 + Math.random() * 4, tx: n.x, ty: n.y,
    lineIndex: 0, moving: false,
  }));
}

// Villagers potter around their home spot and face the player up close.
export function updateNpcs(npcs, dt, player, time) {
  for (const npc of npcs) {
    const dPlayer = dist(npc.x, npc.y, player.x, player.y);
    if (dPlayer < 130) {
      npc.facing = player.x >= npc.x ? 1 : -1;
      npc.moving = false;
      continue;
    }
    npc.wanderT -= dt;
    if (npc.wanderT <= 0) {
      npc.wanderT = 3 + Math.random() * 5;
      const a = Math.random() * Math.PI * 2;
      const r = 40 + Math.random() * 110;
      npc.tx = npc.homeX + Math.cos(a) * r;
      npc.ty = npc.homeY + Math.sin(a) * r * 0.7;
    }
    const dx = npc.tx - npc.x;
    const dy = npc.ty - npc.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const speed = npc.small ? 95 : 55;
      npc.x += (dx / d) * speed * dt;
      npc.y += (dy / d) * speed * dt;
      npc.facing = dx >= 0 ? 1 : -1;
      npc.walkPhase += dt * 7;
      npc.moving = true;
    } else {
      npc.moving = false;
    }
    npc.bob = Math.sin(time * 2 + npc.homeX) * 1.5;
  }
}

// ------------------------------------------------------------ collectibles
// Sunpetals feed the quest; star shards are the completionist prize;
// apples heal; coins are pure village pride.
function scatterCollectibles() {
  const rng = makeRng(WORLD_SEED ^ 0xc011);
  const items = [];
  const add = (kind, x, y) => items.push({
    kind, x, y, taken: false, phase: rng.range(0, Math.PI * 2),
  });
  // Sunpetals cluster in the meadow between village and windmill.
  const petalSpots = [
    [1250, 2280], [1380, 2520], [1520, 2200], [1660, 2440], [1480, 2680],
    [1900, 2320], [2050, 2180], [1180, 2720], [1720, 2620], [1980, 2520],
  ];
  for (const [x, y] of petalSpots) add('sunpetal', x, y);
  // Lake pearls along the shore and the dock.
  const pearlSpots = [
    [3450, 1520], [3520, 1960], [3660, 2050], [3380, 1760], [4480, 1500], [4200, 2050],
  ];
  for (const [x, y] of pearlSpots) add('pearl', x, y);
  // Star shards hide at far-flung pretty places.
  const shardSpots = [
    [760, 820], [2520, 330], [3660, 2840], [4140, 2940], [2430, 1400],
    [2960, 2300], [620, 1500], [4520, 3300], [420, 3200], [2050, 640],
  ];
  for (const [x, y] of shardSpots) add('starshard', x, y);
  // Apples near the village and orchards.
  const appleSpots = [
    [830, 2660], [930, 2580], [700, 2540], [1080, 2620], [1600, 2060], [2320, 1720],
  ];
  for (const [x, y] of appleSpots) add('apple', x, y);
  // Coins scattered along roads as a breadcrumb reward.
  const coinRoads = [
    [1030, 2550], [1290, 2430], [1590, 2260], [1920, 2060], [2250, 1800],
    [1800, 1780], [1180, 1300], [2600, 2380], [3260, 2260], [3520, 2020],
    [3520, 2820], [3860, 2970], [1200, 2770], [1960, 2860], [2620, 2800],
  ];
  for (const [x, y] of coinRoads) add('coin', x, y);
  return items;
}

export const COLLECTIBLE_INFO = {
  sunpetal: { label: 'Sunpetal', color: '#ffb43c', glyph: '✿' },
  pearl: { label: 'Lake Pearl', color: '#bfe8f2', glyph: '●' },
  starshard: { label: 'Star Shard', color: '#ffe98a', glyph: '★' },
  apple: { label: 'Apple', color: '#d94f3d', glyph: '●' },
  coin: { label: 'Coin', color: '#f2c94c', glyph: '◉' },
};

export function makeCollectibles() {
  return scatterCollectibles();
}

// -------------------------------------------------------------- thorn-sprites
// Spiky little hazards that drift toward Wren and burst into petals
// after two sword hits. They guard the ruins, the forest and the dunes.
const SPRITE_HOMES = [
  [3980, 2960], [4280, 3100], [4100, 3220], [3720, 3060],
  [980, 1180], [560, 760], [1320, 980],
  [3380, 2620], [3860, 2680],
  [2260, 1240], [2680, 1080],
  [1980, 700],
];

export function makeSprites() {
  const rng = makeRng(WORLD_SEED ^ 0x5917);
  return SPRITE_HOMES.map(([x, y], i) => ({
    id: i, x, y, homeX: x, homeY: y,
    hp: 2, alive: true, phase: rng.range(0, Math.PI * 2),
    vx: 0, vy: 0, hurtT: 0, respawnT: 0,
  }));
}

export function updateSprites(sprites, dt, player, onTouch) {
  for (const s of sprites) {
    if (!s.alive) {
      s.respawnT -= dt;
      if (s.respawnT <= 0 && dist(s.homeX, s.homeY, player.x, player.y) > 700) {
        s.alive = true;
        s.hp = 2;
        s.x = s.homeX;
        s.y = s.homeY;
      }
      continue;
    }
    s.hurtT = Math.max(0, s.hurtT - dt);
    const d = dist(s.x, s.y, player.x, player.y);
    let tx = s.homeX + Math.sin(s.phase) * 90;
    let ty = s.homeY + Math.cos(s.phase * 1.3) * 70;
    let speed = 42;
    if (d < 330 && !player.mounted) {
      tx = player.x;
      ty = player.y;
      speed = 118;
    }
    const dx = tx - s.x;
    const dy = ty - s.y;
    const len = Math.hypot(dx, dy) || 1;
    s.vx += ((dx / len) * speed - s.vx) * Math.min(1, dt * 2.4);
    s.vy += ((dy / len) * speed - s.vy) * Math.min(1, dt * 2.4);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.phase += dt * 2.2;
    if (d < 40 && player.hurtCooldown <= 0) onTouch(s);
  }
}

// Ambient wildlife: birds crossing the sky, butterflies in the meadow,
// fireflies that wake at dusk. Pure decoration, zero menace.
export function makeWildlife() {
  const rng = makeRng(WORLD_SEED ^ 0xb12d);
  const birds = Array.from({ length: 14 }, () => ({
    x: rng.range(0, 4800), y: rng.range(0, 3600),
    vx: rng.range(28, 52) * rng.sign(), phase: rng.range(0, 6),
  }));
  const butterflies = Array.from({ length: 26 }, () => ({
    x: rng.range(500, 2800), y: rng.range(1500, 3200),
    phase: rng.range(0, 6), hue: rng.pick(['#f2a65a', '#e88cc0', '#8cc0e8', '#f7e07a']),
  }));
  const fireflies = Array.from({ length: 40 }, () => ({
    x: rng.range(300, 2200), y: rng.range(400, 2400), phase: rng.range(0, 6),
  }));
  return { birds, butterflies, fireflies };
}

export function updateWildlife(wild, dt, time) {
  for (const b of wild.birds) {
    b.x += b.vx * dt;
    b.y += Math.sin(time * 0.7 + b.phase) * 12 * dt;
    if (b.x < -80) b.x = 4880;
    if (b.x > 4880) b.x = -80;
  }
  for (const f of wild.butterflies) {
    f.x += Math.sin(time * 0.9 + f.phase) * 26 * dt;
    f.y += Math.cos(time * 1.1 + f.phase * 1.7) * 20 * dt;
  }
  for (const f of wild.fireflies) {
    f.x += Math.sin(time * 0.5 + f.phase) * 16 * dt;
    f.y += Math.cos(time * 0.4 + f.phase * 2.1) * 13 * dt;
  }
}
