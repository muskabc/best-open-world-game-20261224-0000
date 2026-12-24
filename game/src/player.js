// player.js — Wren and Cinder: movement with weight, sprint stamina,
// swimming, sword swings, and mounting the horse to cross the vale.
import { TUNING, biomeAt, isWater, isDeepWater, onBridge } from './config.js';
import { resolveCollisions } from './terrain.js';
import { clamp, dist, turnToward } from './random.js';

export function makePlayer() {
  return {
    x: 880, y: 2700,
    vx: 0, vy: 0,
    facing: 1, heading: -Math.PI / 2,
    walkPhase: 0, moving: false, speedNow: 0,
    health: 5, maxHealth: 5,
    stamina: 1, staminaLock: false,
    mounted: false, swimming: false,
    swingT: 0, swingCooldown: 0, hurtCooldown: 0, hurtFlash: 0,
    stepAcc: 0, hoofAcc: 0,
    aimAngle: 0,
  };
}

export function makeHorse() {
  return {
    x: 1205, y: 2590,
    heading: Math.PI * 0.85, facing: -1,
    gallopPhase: 0, moving: false, speedNow: 0,
    grazeT: 0, tailPhase: 0,
  };
}

// Advance Wren (and Cinder, when ridden) by one frame. `events` collects
// footsteps and splashes so main.js can voice them without coupling.
export function updatePlayer(player, horse, input, dt, events) {
  const move = input.moveVector();
  const wantSprint = input.sprinting();
  const inWater = isWater(player.x, player.y) && !onBridge(player.x, player.y);
  player.swimming = inWater && !player.mounted;
  player.hurtCooldown = Math.max(0, player.hurtCooldown - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  player.swingT = Math.max(0, player.swingT - dt);
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);

  // Stamina gates sprinting and galloping; it refills while ambling.
  const exerting = wantSprint && (move.x !== 0 || move.y !== 0) && !player.staminaLock;
  if (exerting) {
    player.stamina = clamp(player.stamina - dt * (player.mounted ? 0.16 : 0.3), 0, 1);
    if (player.stamina <= 0) player.staminaLock = true;
  } else {
    player.stamina = clamp(player.stamina + dt * 0.22, 0, 1);
    if (player.stamina > 0.35) player.staminaLock = false;
  }
  const sprinting = exerting && player.stamina > 0;

  let topSpeed;
  if (player.mounted) topSpeed = sprinting ? TUNING.horseGallop : TUNING.horseWalk;
  else if (player.swimming) topSpeed = TUNING.swimSpeed;
  else topSpeed = sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
  // Snow and sand drag at boots; Cinder's hooves mind them less.
  const biome = biomeAt(player.x, player.y);
  if (!player.mounted && (biome === 'snow' || biome === 'dunes')) topSpeed *= 0.82;

  const accel = player.mounted ? 2.6 : 9;
  const targetVx = move.x * topSpeed;
  const targetVy = move.y * topSpeed;
  const blend = Math.min(1, dt * accel);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;
  if (move.x === 0 && move.y === 0) {
    const friction = Math.pow(player.mounted ? 0.12 : 0.0001, dt);
    player.vx *= friction;
    player.vy *= friction;
  }

  let nextX = player.x + player.vx * dt;
  let nextY = player.y + player.vy * dt;

  // Deep water turns Wren back; Cinder refuses to swim at all.
  if (isDeepWater(nextX, nextY) && !onBridge(nextX, nextY)) {
    events.push({ type: 'deepwater' });
    nextX = player.x;
    nextY = player.y;
    player.vx *= 0.3;
    player.vy *= 0.3;
  } else if (player.mounted && isWater(nextX, nextY) && !onBridge(nextX, nextY)) {
    events.push({ type: 'horsewater' });
    nextX = player.x;
    nextY = player.y;
  }

  const radius = player.mounted ? TUNING.horseRadius : TUNING.playerRadius;
  const solved = resolveCollisions(nextX, nextY, radius);
  player.x = solved.x;
  player.y = solved.y;
  player.speedNow = Math.hypot(player.vx, player.vy);
  player.moving = player.speedNow > 24;

  if (player.moving) {
    const targetHeading = Math.atan2(player.vy, player.vx);
    player.heading = turnToward(player.heading, targetHeading, dt * (player.mounted ? 4.2 : 14));
    if (Math.abs(player.vx) > 18) player.facing = player.vx >= 0 ? 1 : -1;
    player.walkPhase += dt * (player.mounted ? player.speedNow * 0.028 : player.speedNow * 0.045);
  }

  // Footstep / hoofbeat / splash cadence for the audio layer.
  if (player.moving) {
    if (player.mounted) {
      player.hoofAcc += player.speedNow * dt;
      if (player.hoofAcc > 150) {
        player.hoofAcc = 0;
        events.push({ type: 'hoof', gallop: sprinting });
        events.push({ type: 'dust', x: player.x, y: player.y + 18 });
      }
    } else if (player.swimming) {
      player.stepAcc += player.speedNow * dt;
      if (player.stepAcc > 90) {
        player.stepAcc = 0;
        events.push({ type: 'splash' });
        events.push({ type: 'ripple', x: player.x, y: player.y });
      }
    } else {
      player.stepAcc += player.speedNow * dt;
      if (player.stepAcc > 78) {
        player.stepAcc = 0;
        events.push({ type: 'step', surface: biome });
      }
    }
  }

  // Cinder follows the saddle when ridden, grazes when left standing.
  if (player.mounted) {
    horse.x = player.x;
    horse.y = player.y;
    horse.heading = player.heading;
    horse.facing = player.facing;
    horse.moving = player.moving;
    horse.speedNow = player.speedNow;
    horse.gallopPhase = player.walkPhase;
  } else {
    horse.moving = false;
    horse.speedNow = 0;
    horse.grazeT += dt;
    horse.tailPhase += dt * 2.4;
    // Amble back toward Wren if left very far behind.
    const d = dist(horse.x, horse.y, player.x, player.y);
    if (d > 1500) {
      horse.x = player.x + 70;
      horse.y = player.y + 30;
    }
  }
  return { sprinting };
}

export function tryMount(player, horse) {
  if (player.mounted) {
    player.mounted = false;
    player.x = horse.x + 44 * horse.facing;
    player.y = horse.y + 16;
    player.vx = 0;
    player.vy = 0;
    return 'dismounted';
  }
  if (dist(player.x, player.y, horse.x, horse.y) < 110) {
    player.mounted = true;
    player.x = horse.x;
    player.y = horse.y;
    return 'mounted';
  }
  return null;
}

export function startSwing(player) {
  if (player.mounted || player.swimming || player.swingCooldown > 0) return false;
  player.swingT = 0.28;
  player.swingCooldown = 0.42;
  return true;
}

// Which sprites the current swing arc catches.
export function swingHits(player, sprites) {
  if (player.swingT <= 0) return [];
  return sprites.filter((s) => {
    if (!s.alive || s.hurtT > 0.15) return false;
    const d = dist(player.x, player.y, s.x, s.y);
    if (d > 104) return false;
    const ang = Math.atan2(s.y - player.y, s.x - player.x);
    let delta = Math.abs(ang - player.aimAngle) % (Math.PI * 2);
    if (delta > Math.PI) delta = Math.PI * 2 - delta;
    return delta < 1.25;
  });
}

export function hurtPlayer(player, fromX, fromY) {
  if (player.hurtCooldown > 0) return false;
  player.health = Math.max(0, player.health - 1);
  player.hurtCooldown = 1.1;
  player.hurtFlash = 0.45;
  const d = dist(player.x, player.y, fromX, fromY) || 1;
  player.vx += ((player.x - fromX) / d) * 260;
  player.vy += ((player.y - fromY) / d) * 260;
  return true;
}
