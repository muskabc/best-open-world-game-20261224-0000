// shots.js — deterministic scene staging for the entry screenshots.
// Opening the game with ?shot=cover|map|lake|night arranges Wren,
// Cinder, the quest and the light into a representative moment of
// real play, so the screenshots are honest renders of the game code.
import { spawnParticles } from './render.js';

export function shotNameFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const name = params.get('shot');
  return ['cover', 'map', 'lake', 'night'].includes(name) ? name : null;
}

function setQuest(state, stepIndex, gatheredAtStepStart = 0) {
  state.quest.stepIndex = stepIndex;
  state.quest.completed = state.quest.completed.slice(0, stepIndex);
  for (let i = state.quest.completed.length; i < stepIndex; i++) {
    state.quest.completed.push(['elder', 'petals', 'deliver', 'pearls', 'ruins', 'shrine', 'beacon', 'home'][i]);
  }
  state.quest.gatheredAtStepStart = gatheredAtStepStart;
  state.quest.finished = false;
  state.quest.banner = null;
}

function placeMounted(state, x, y, facing, speed) {
  const p = state.player;
  p.x = x;
  p.y = y;
  p.mounted = true;
  p.facing = facing;
  p.heading = facing > 0 ? 0 : Math.PI;
  p.vx = facing * speed;
  p.vy = 0;
  p.speedNow = speed;
  p.moving = true;
  p.walkPhase = 2.2;
  p.stamina = 0.82;
  state.horse.x = x;
  state.horse.y = y;
  state.horse.facing = facing;
  state.horse.heading = p.heading;
  state.horse.moving = true;
  state.horse.speedNow = speed;
  state.horse.gallopPhase = 2.2;
}

function placeOnFoot(state, x, y, facing) {
  const p = state.player;
  p.x = x;
  p.y = y;
  p.mounted = false;
  p.facing = facing;
  p.heading = facing > 0 ? 0 : Math.PI;
  p.vx = 0;
  p.vy = 0;
  p.speedNow = 0;
  p.moving = false;
  p.walkPhase = 0.8;
}

export function applyShotStaging(state, name) {
  state.mode = 'play';
  state.time = 12.5;
  state.toast = null;
  state.dialogue = null;
  state.prompt = null;

  if (name === 'cover') {
    // Golden hour gallop past Windmill Hill, route running east to
    // Mirror Lake, Tobin waving from the road.
    state.dayFraction = 18.35 / 24;
    setQuest(state, 3, 0);
    state.inventory = { sunpetal: 5, pearl: 0, starshard: 2, apple: 3, coin: 7 };
    state.discovered = new Set(['village', 'stable', 'windmill', 'tower']);
    placeMounted(state, 1990, 2045, 1, 520);
    const tobin = state.npcs.find((n) => n.id === 'tobin');
    tobin.x = 1862;
    tobin.y = 2132;
    tobin.homeX = tobin.x;
    tobin.homeY = tobin.y;
    tobin.facing = 1;
    state.toast = {
      title: '✦ Windmill Hill discovered',
      body: 'Miller Tobin grinds sunpetal flour when the west wind agrees.',
      t: 0.6, life: 30,
    };
    for (let i = 0; i < 16; i++) {
      spawnParticles(state.particles, 'dust', 1990 - 46 - i * 17, 2062 + (i % 3) * 5, 1);
    }
    spawnParticles(state.particles, 'petal', 1930, 1980, 8);
    for (const p of state.particles) { p.life = 60; p.vx *= 0.15; p.vy *= 0.15; }
    state.camera.x = 2010;
    state.camera.y = 1915;
    state.camera.zoom = 0.88;
  } else if (name === 'map') {
    // The full parchment map mid-trail, route crossing Stonebridge.
    state.dayFraction = 10.4 / 24;
    setQuest(state, 3, 0);
    state.inventory = { sunpetal: 5, pearl: 1, starshard: 3, apple: 3, coin: 9 };
    state.discovered = new Set(['village', 'stable', 'windmill', 'tower', 'elderpine', 'bridge']);
    state.spritesBurst = 2;
    placeMounted(state, 2240, 1905, 1, 330);
    state.mode = 'map';
    state.camera.x = 2240;
    state.camera.y = 1905;
    state.camera.zoom = 1;
  } else if (name === 'lake') {
    // Morning at Mirror Lake: Pell, his boat, pearls on the shore and
    // a conversation about the shrine offering.
    state.dayFraction = 9.6 / 24;
    setQuest(state, 3, 0);
    state.inventory = { sunpetal: 5, pearl: 1, starshard: 3, apple: 3, coin: 9 };
    state.discovered = new Set(['village', 'stable', 'windmill', 'tower', 'bridge', 'lake']);
    placeOnFoot(state, 3548, 1918, 1);
    state.horse.x = 3396;
    state.horse.y = 1896;
    state.horse.facing = 1;
    state.horse.heading = 0;
    const pell = state.npcs.find((n) => n.id === 'pell');
    pell.x = 3636;
    pell.y = 1906;
    pell.homeX = pell.x;
    pell.homeY = pell.y;
    pell.facing = -1;
    for (const item of state.collectibles) {
      if (item.kind === 'pearl' && item.x === 3520) item.taken = true;
    }
    state.dialogue = {
      npcId: 'pell',
      speaker: 'Fisher Pell',
      role: 'Mirror Lake Fisher',
      lines: [
        'Three lake pearls for the shrine offering, Wren. They hum when a storm is coming — today only a little.',
        'Gather them along the shore, then ride for the Sunken Bell Ruins. Odo will know the rest.',
      ],
      index: 0,
      t: 1,
      questId: null,
    };
    state.camera.x = 3610;
    state.camera.y = 1886;
    state.camera.zoom = 1;
  } else if (name === 'night') {
    // Night arrival at Frostmere Shrine: aurora, snowfall, lamplight
    // and the Sunshard hovering over the altar.
    state.dayFraction = 23.15 / 24;
    setQuest(state, 5, 0);
    state.inventory = { sunpetal: 5, pearl: 3, starshard: 5, apple: 2, coin: 12 };
    state.discovered = new Set(['village', 'stable', 'windmill', 'tower', 'elderpine', 'bridge', 'lake', 'ruins', 'dunes', 'shrine']);
    state.spritesBurst = 5;
    placeOnFoot(state, 2438, 548, 1);
    state.player.walkPhase = 1.4;
    state.horse.x = 2336;
    state.horse.y = 596;
    state.horse.facing = 1;
    state.horse.heading = 0;
    state.toast = null;
    state.camera.x = 2480;
    state.camera.y = 545;
    state.camera.zoom = 1.12;
  }
  state.routeDirty = true;
}
