// main.js — Embervale's conductor: owns the game state, runs the
// frame loop, and wires input, quests, audio and drawing together.
import { VIEW_W, VIEW_H, TUNING, biomeAt } from './config.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makePlayer, makeHorse, updatePlayer, tryMount, startSwing, swingHits, hurtPlayer } from './player.js';
import { makeNpcState, updateNpcs, makeCollectibles, makeSprites, updateSprites, makeWildlife, updateWildlife, COLLECTIBLE_INFO } from './world.js';
import { makeQuestState, currentStep, checkQuestProgress, advanceQuest, QUEST_DIALOGUE, checkDiscoveries } from './quests.js';
import { planRoute } from './terrain.js';
import { makeCamera, updateCamera, drawWorld, darknessAt, makeParticles, spawnParticles, worldToScreen } from './render.js';
import { drawMinimap, drawFullMap } from './minimap.js';
import { drawHud, drawTitle, drawPause, drawCompletion, drawControlHint } from './hud.js';
import { shotNameFromQuery, applyShotStaging } from './shots.js';
import { clamp, dist } from './random.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = makeAudio();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const state = {
  mode: 'title', // title | play | map | pause | complete
  showHelp: false,
  time: 0,
  frameDt: 0,
  dayFraction: 9.2 / 24,
  darkness: 0,
  player: makePlayer(),
  horse: makeHorse(),
  npcs: makeNpcState(),
  collectibles: makeCollectibles(),
  sprites: makeSprites(),
  wildlife: makeWildlife(),
  quest: makeQuestState(),
  questStep: null,
  inventory: { sunpetal: 0, pearl: 0, starshard: 0, apple: 1, coin: 0 },
  discovered: new Set(['village']),
  spritesBurst: 0,
  camera: makeCamera(),
  particles: makeParticles(),
  route: null,
  routeDirty: true,
  routeTimer: 0,
  dialogue: null,
  prompt: null,
  toast: null,
  beaconLit: false,
  shardClaimed: false,
  playSeconds: 0,
  completionT: 0,
  deepWaterWarnT: 0,
};
state.questStep = currentStep(state.quest);
state.camera.x = state.player.x;
state.camera.y = state.player.y;

const shotName = shotNameFromQuery(window.location.search);
if (shotName) {
  applyShotStaging(state, shotName);
  state.questStep = currentStep(state.quest);
  refreshRoute(true);
}

function showToast(title, body = '', life = 3.6) {
  state.toast = { title, body, t: 0, life };
}

function refreshRoute(force = false) {
  const step = currentStep(state.quest);
  state.questStep = step;
  if (!step) {
    state.route = null;
    return;
  }
  if (force || state.routeDirty || !state.route
    || dist(state.player.x, state.player.y, state.route[0].x, state.route[0].y) > 170) {
    state.route = planRoute(state.player.x, state.player.y, step.target.x, step.target.y);
    state.routeDirty = false;
  }
}

// Side effects when a quest step completes, whatever completed it.
function onQuestStepDone(step) {
  audio.questDone();
  spawnParticles(state.particles, 'spark', state.player.x, state.player.y - 40, 22);
  spawnParticles(state.particles, 'petal', state.player.x, state.player.y - 30, 14);
  if (step.id === 'deliver') {
    state.inventory.apple += 2;
    showToast('✿ Petals delivered', 'Tobin pressed two apples into your satchel.');
  } else if (step.id === 'pearls') {
    state.player.maxHealth = Math.min(7, state.player.maxHealth + 1);
    state.player.health = state.player.maxHealth;
    showToast('● Pearls gathered', 'Pell\'s blessing: +1 heart, fully mended.');
  } else if (step.id === 'shrine') {
    state.shardClaimed = true;
    audio.bellHymn();
    showToast('☀ The Sunshard is yours', 'Carry its light south to Emberwatch Tower.', 4.6);
  } else if (step.id === 'beacon') {
    state.beaconLit = true;
    audio.bellHymn();
    showToast('♜ Emberwatch burns again!', 'Warden Sable is already napping. Ride home.', 4.6);
  } else if (step.id === 'home') {
    state.beaconLit = true;
    state.dayFraction = 19.6 / 24;
    state.mode = 'complete';
    state.completionT = 0;
    audio.fanfare();
  }
  state.routeDirty = true;
  refreshRoute(true);
}

function nearestNpc() {
  let best = null;
  let bestD = TUNING.interactRange + 30;
  for (const npc of state.npcs) {
    const d = dist(state.player.x, state.player.y, npc.x, npc.y);
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}

function openDialogue(npc) {
  const step = currentStep(state.quest);
  const questTalk = step && step.kind === 'talk' && step.npc === npc.id
    ? QUEST_DIALOGUE[step.id] : null;
  if (questTalk) {
    state.dialogue = {
      npcId: npc.id, speaker: questTalk.speaker, role: npc.role,
      lines: questTalk.lines, index: 0, t: 0, questId: step.id,
    };
  } else {
    const line = npc.lines[npc.lineIndex % npc.lines.length];
    npc.lineIndex += 1;
    state.dialogue = {
      npcId: npc.id, speaker: npc.name, role: npc.role,
      lines: [line], index: 0, t: 0, questId: null,
    };
  }
  audio.talk();
}

function advanceDialogue() {
  const dlg = state.dialogue;
  if (!dlg) return;
  audio.talk();
  if (dlg.index < dlg.lines.length - 1) {
    dlg.index += 1;
    return;
  }
  const questId = dlg.questId;
  state.dialogue = null;
  if (questId) {
    const step = currentStep(state.quest);
    if (step && step.id === questId) {
      const done = advanceQuest(state.quest, state.inventory);
      if (done) onQuestStepDone(done);
    }
  }
}

function handleInteract() {
  if (state.dialogue) {
    advanceDialogue();
    return;
  }
  const npc = nearestNpc();
  const horseDist = dist(state.player.x, state.player.y, state.horse.x, state.horse.y);
  if (!state.player.mounted && npc && horseDist > 70) {
    openDialogue(npc);
    return;
  }
  const result = tryMount(state.player, state.horse);
  if (result === 'mounted') {
    audio.neigh();
    showToast('♞ Riding Cinder', 'SHIFT to gallop · E to dismount', 2.4);
    spawnParticles(state.particles, 'dust', state.horse.x, state.horse.y + 8, 8);
  } else if (result === 'dismounted') {
    showToast('On foot again', 'Cinder will graze here and wait.', 2.2);
  } else if (npc) {
    openDialogue(npc);
  }
}

function handlePresses(presses, clicked) {
  for (const code of presses) {
    audio.unlock();
    if (state.mode === 'title') {
      if (code === 'Enter' || code === 'Space') startGame();
      continue;
    }
    if (state.mode === 'complete') {
      if (code === 'Enter' || code === 'Space') state.mode = 'play';
      continue;
    }
    if (code === 'KeyN') {
      const muted = audio.toggleMute();
      showToast(muted ? 'Music muted' : 'Music on', '', 1.6);
      continue;
    }
    if (state.mode === 'map') {
      if (code === 'KeyM' || code === 'Tab' || code === 'Escape') state.mode = 'play';
      continue;
    }
    if (state.mode === 'pause') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') {
        state.mode = 'play';
        state.showHelp = false;
      } else if (code === 'KeyH') {
        state.showHelp = !state.showHelp;
      }
      continue;
    }
    // Play mode.
    if (code === 'KeyM' || code === 'Tab') state.mode = 'map';
    else if (code === 'KeyP' || code === 'Escape') { state.mode = 'pause'; state.showHelp = false; }
    else if (code === 'KeyH') { state.mode = 'pause'; state.showHelp = true; }
    else if (code === 'KeyE' || code === 'KeyF') handleInteract();
    else if (code === 'Space') trySwing();
    else if (code === 'Digit1') eatApple();
  }
  if (clicked) {
    audio.unlock();
    if (state.mode === 'title') startGame();
    else if (state.mode === 'complete') state.mode = 'play';
    else if (state.mode === 'play') {
      if (state.dialogue) advanceDialogue();
      else trySwing();
    }
  }
}

function startGame() {
  state.mode = 'play';
  showToast('★ The Sunshard Trail begins', 'Speak with Elder Marla by the village well.', 4.2);
  audio.discover();
}

function trySwing() {
  if (startSwing(state.player)) audio.swing();
}

function eatApple() {
  if ((state.inventory.apple || 0) <= 0) {
    showToast('No apples in the satchel', 'Orchards and Tobin can fix that.', 2.2);
    return;
  }
  if (state.player.health >= state.player.maxHealth) {
    showToast('Already hale and hearty', '', 1.8);
    return;
  }
  state.inventory.apple -= 1;
  state.player.health = Math.min(state.player.maxHealth, state.player.health + 1);
  audio.pickup('apple');
  spawnParticles(state.particles, 'spark', state.player.x, state.player.y - 44, 8);
}

function updatePlay(dt) {
  state.playSeconds += dt;
  state.dayFraction = (state.dayFraction + dt / TUNING.dayLengthSeconds) % 1;

  // Aim follows the mouse in world space.
  const mouseWorld = {
    x: state.camera.x + (input.mouse.x - VIEW_W / 2) / state.camera.zoom,
    y: state.camera.y + (input.mouse.y - VIEW_H / 2) / state.camera.zoom,
  };
  state.player.aimAngle = Math.atan2(mouseWorld.y - state.player.y, mouseWorld.x - state.player.x);

  const events = [];
  if (!state.dialogue) {
    updatePlayer(state.player, state.horse, input, dt, events);
  } else {
    state.player.vx *= 0.8;
    state.player.vy *= 0.8;
    state.player.moving = false;
    state.player.speedNow = 0;
  }
  for (const event of events) {
    if (event.type === 'step') audio.footstep(event.surface);
    else if (event.type === 'hoof') audio.hoofbeat(event.gallop);
    else if (event.type === 'splash') audio.splash();
    else if (event.type === 'dust') spawnParticles(state.particles, 'dust', event.x, event.y, 3);
    else if (event.type === 'ripple') spawnParticles(state.particles, 'ripple', event.x, event.y, 1);
    else if (event.type === 'deepwater' || event.type === 'horsewater') {
      if (state.deepWaterWarnT <= 0) {
        state.deepWaterWarnT = 3;
        showToast(
          event.type === 'deepwater' ? '≈ Too deep to swim' : '♞ Cinder refuses the water',
          'Cross at Stonebridge, or wade the shallow ford south.',
          2.6,
        );
      }
    }
  }
  state.deepWaterWarnT = Math.max(0, state.deepWaterWarnT - dt);

  updateNpcs(state.npcs, dt, state.player, state.time);
  updateSprites(state.sprites, dt, state.player, (sprite) => {
    if (hurtPlayer(state.player, sprite.x, sprite.y)) {
      audio.hurt();
      spawnParticles(state.particles, 'leaf', state.player.x, state.player.y - 34, 8);
      if (state.player.health <= 0) respawn();
    }
  });
  updateWildlife(state.wildlife, dt, state.time);

  // Sword hits.
  for (const sprite of swingHits(state.player, state.sprites)) {
    sprite.hp -= 1;
    sprite.hurtT = 0.35;
    const d = dist(state.player.x, state.player.y, sprite.x, sprite.y) || 1;
    sprite.vx += ((sprite.x - state.player.x) / d) * 240;
    sprite.vy += ((sprite.y - state.player.y) / d) * 240;
    audio.spriteHit();
    spawnParticles(state.particles, 'leaf', sprite.x, sprite.y - 10, 10);
    if (sprite.hp <= 0) {
      sprite.alive = false;
      sprite.respawnT = 90;
      state.spritesBurst += 1;
      audio.spriteBurst();
      spawnParticles(state.particles, 'petal', sprite.x, sprite.y - 12, 18);
      if (Math.random() < 0.6) {
        state.inventory.coin += 1;
        showToast('✿ Thorn-sprite burst into petals', '+1 coin', 2.2);
      } else {
        showToast('✿ Thorn-sprite burst into petals', '', 2.2);
      }
    }
  }

  // Pickups.
  const pickupRange = state.player.mounted ? 64 : 48;
  for (const item of state.collectibles) {
    if (item.taken) continue;
    if (dist(state.player.x, state.player.y, item.x, item.y) < pickupRange) {
      item.taken = true;
      state.inventory[item.kind] = (state.inventory[item.kind] || 0) + 1;
      audio.pickup(item.kind);
      spawnParticles(state.particles, 'spark', item.x, item.y - 10, 10);
      const info = COLLECTIBLE_INFO[item.kind];
      const total = state.inventory[item.kind];
      showToast(`${info.glyph} ${info.label} ×${total}`,
        item.kind === 'starshard' ? `${total} of 10 star shards found` : '', 1.9);
    }
  }

  // Quest progress (gather / reach steps).
  const done = checkQuestProgress(state.quest, state.player, state.inventory);
  if (done) onQuestStepDone(done);

  // Landmark discoveries.
  for (const landmark of checkDiscoveries(state, state.player)) {
    audio.discover();
    showToast(`✦ ${landmark.name} discovered`, landmark.blurb, 4);
    spawnParticles(state.particles, 'spark', landmark.x, landmark.y - 60, 16);
  }

  // Interact prompt.
  state.prompt = null;
  if (!state.dialogue) {
    if (state.player.mounted) {
      if (state.player.speedNow < 70) state.prompt = 'Dismount Cinder';
    } else {
      const npc = nearestNpc();
      const horseDist = dist(state.player.x, state.player.y, state.horse.x, state.horse.y);
      if (npc && horseDist > 70) state.prompt = `Talk to ${npc.name}`;
      else if (horseDist <= 110) state.prompt = 'Mount Cinder — ride the vale';
      else if (npc) state.prompt = `Talk to ${npc.name}`;
    }
  }

  state.routeTimer -= dt;
  if (state.routeTimer <= 0) {
    state.routeTimer = 0.6;
    refreshRoute();
  }
  updateCamera(state.camera, state.player, dt);
}

function respawn() {
  state.player.health = state.player.maxHealth;
  state.player.x = 880;
  state.player.y = 2700;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.mounted = false;
  state.horse.x = 1205;
  state.horse.y = 2590;
  state.dayFraction = 9.2 / 24;
  updateCamera(state.camera, state.player, 0, true);
  showToast('Marla\'s plum tea revives you', 'Back in Bramblewick, none the worse.', 3.6);
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  state.frameDt = dt;
  state.time += dt;
  state.darkness = darknessAt(state.dayFraction);

  handlePresses(input.takePresses(), input.takeClick());

  if (shotName) {
    // Screenshot staging: hold the arranged moment still while ambient
    // animation (windmill, water, snowfall) keeps breathing.
    updateWildlife(state.wildlife, dt, state.time);
  } else if (state.mode === 'play') updatePlay(dt);
  else if (state.mode === 'title') {
    // The vale lives behind the title card: villagers potter, water
    // shimmers, and the camera drifts over the village.
    state.dayFraction = 17.9 / 24;
    updateNpcs(state.npcs, dt, state.player, state.time);
    updateWildlife(state.wildlife, dt, state.time);
    state.camera.x = 980 + Math.sin(state.time * 0.07) * 130;
    state.camera.y = 2560 + Math.cos(state.time * 0.05) * 70;
    state.camera.zoom = 0.94;
    refreshRoute();
  } else if (state.mode === 'complete') {
    state.completionT += dt;
    updateNpcs(state.npcs, dt, state.player, state.time);
    updateWildlife(state.wildlife, dt, state.time);
    if (Math.random() < dt * 6) {
      spawnParticles(state.particles, 'petal',
        state.player.x + (Math.random() - 0.5) * 700,
        state.player.y - 240, 3);
    }
  }

  if (state.toast) {
    state.toast.t += dt;
    if (state.toast.t >= state.toast.life) state.toast = null;
  }
  if (state.quest.banner) {
    state.quest.banner.t += dt;
    if (state.quest.banner.t > 4.2) state.quest.banner = null;
  }
  if (state.dialogue) state.dialogue.t += dt;

  audio.updateMusic(dt, state.mode === 'play' || state.mode === 'complete');

  // ---- draw
  drawWorld(g, state);
  if (state.mode === 'title') {
    drawTitle(g, state);
  } else if (state.mode === 'map') {
    drawHud(g, state);
    drawFullMap(g, state);
  } else if (state.mode === 'pause') {
    drawHud(g, state);
    drawMinimap(g, state);
    drawPause(g, state);
  } else if (state.mode === 'complete') {
    drawHud(g, state);
    drawMinimap(g, state);
    drawCompletion(g, state);
  } else {
    drawHud(g, state);
    drawMinimap(g, state);
    drawControlHint(g, state);
  }
  void biomeAt;
  void worldToScreen;
}

refreshRoute(true);
requestAnimationFrame(frame);
