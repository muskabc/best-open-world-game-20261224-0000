// characters.js — hand-drawn canvas figures: Wren the wayfarer, Cinder
// the horse, the villagers, and the thorn-sprites. All shapes, no images.

function shadow(g, x, y, rx, ry, alpha = 0.28) {
  g.fillStyle = `rgba(20,30,18,${alpha})`;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function limb(g, x, y, angle, length, width, color) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.sin(angle) * length, y + Math.cos(angle) * length);
  g.stroke();
}

// Wren: teal cloak, amber scarf, satchel, and a short bright blade.
// Drawn facing `facing` (1 right, -1 left) with a walk-cycle leg swing.
export function drawHero(g, player, time, opts = {}) {
  const { x, y } = player;
  const scale = opts.scale || 1;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3.2 : Math.sin(time * 2) * 0.8;
  const swing = player.moving ? Math.sin(player.walkPhase) * 0.75 : 0;
  g.save();
  g.translate(x, y);
  g.scale(player.facing * scale, scale);
  if (player.swimming) {
    drawSwimmingHero(g, player, time);
    g.restore();
    return;
  }
  shadow(g, 0, 4, 17, 6);
  g.translate(0, -bob);
  // Legs and boots.
  limb(g, -4, -20, swing, 20, 7, '#5a4632');
  limb(g, 5, -20, -swing, 20, 7, '#6d563d');
  g.fillStyle = '#3d2c1e';
  g.beginPath(); g.ellipse(-4 + Math.sin(swing) * 20, -1, 7, 4, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(5 - Math.sin(swing) * 20, -1, 7, 4, 0, 0, Math.PI * 2); g.fill();
  // Cloak: a flowing teal shape that trails behind movement.
  const trail = player.moving ? Math.min(14, player.speedNow * 0.04) : 3;
  g.fillStyle = '#1f7a72';
  g.beginPath();
  g.moveTo(-6, -52);
  g.quadraticCurveTo(-20 - trail, -34, -16 - trail, -8 + Math.sin(time * 6) * 2);
  g.quadraticCurveTo(-4, -16, 8, -14);
  g.quadraticCurveTo(14, -34, 8, -52);
  g.closePath();
  g.fill();
  g.fillStyle = '#2a968c';
  g.beginPath();
  g.moveTo(-6, -52);
  g.quadraticCurveTo(-14 - trail * 0.6, -36, -10 - trail * 0.6, -14);
  g.quadraticCurveTo(0, -20, 8, -16);
  g.quadraticCurveTo(12, -36, 8, -52);
  g.closePath();
  g.fill();
  // Tunic front and belt.
  g.fillStyle = '#f0e3c0';
  g.beginPath();
  g.moveTo(-5, -52); g.lineTo(9, -52); g.lineTo(10, -22); g.lineTo(-4, -22);
  g.closePath(); g.fill();
  g.fillStyle = '#7a4a24';
  g.fillRect(-5, -30, 15, 6);
  g.fillStyle = '#f2c94c';
  g.fillRect(2, -29, 6, 4);
  // Satchel.
  g.fillStyle = '#a06a35';
  g.beginPath();
  g.roundRect(-15, -36, 13, 15, 3);
  g.fill();
  g.fillStyle = '#7a4a24';
  g.fillRect(-15, -36, 13, 5);
  // Arms: back arm swings, front arm holds the blade.
  limb(g, -6, -48, -swing * 0.8 - 0.15, 19, 6.5, '#1f7a72');
  const armAngle = player.swingT > 0
    ? -2.2 + (0.28 - player.swingT) / 0.28 * 2.6
    : swing * 0.8 + 0.35;
  const handX = 8 + Math.sin(armAngle) * 19;
  const handY = -48 + Math.cos(armAngle) * 19;
  limb(g, 8, -48, armAngle, 19, 6.5, '#2a968c');
  g.fillStyle = '#e8b48c';
  g.beginPath(); g.arc(handX, handY, 4.5, 0, Math.PI * 2); g.fill();
  // Blade, with a bright arc while swinging.
  if (player.swingT > 0) {
    g.strokeStyle = 'rgba(255,246,200,0.75)';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(4, -40, 52, -2.4, -0.2);
    g.stroke();
  }
  g.save();
  g.translate(handX, handY);
  g.rotate(armAngle - 0.5);
  g.fillStyle = '#5a4632';
  g.fillRect(-2, 0, 4, 9);
  g.fillStyle = '#c9a45c';
  g.fillRect(-6, -3, 12, 4);
  const bladeGrad = g.createLinearGradient(0, -34, 0, 0);
  bladeGrad.addColorStop(0, '#ffffff');
  bladeGrad.addColorStop(1, '#b9c9d4');
  g.fillStyle = bladeGrad;
  g.beginPath();
  g.moveTo(-3, -3); g.lineTo(3, -3); g.lineTo(1.5, -32); g.lineTo(0, -38); g.lineTo(-1.5, -32);
  g.closePath(); g.fill();
  g.restore();
  // Amber scarf, streaming.
  g.fillStyle = '#f2994a';
  g.beginPath();
  g.moveTo(-4, -56);
  g.quadraticCurveTo(-22 - trail, -52 + Math.sin(time * 7) * 3, -26 - trail, -42);
  g.quadraticCurveTo(-12, -46, 2, -48);
  g.closePath(); g.fill();
  g.fillRect(-6, -58, 17, 7);
  // Head, hair, and a determined little face.
  g.fillStyle = '#e8b48c';
  g.beginPath(); g.arc(2, -66, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#6d3b1e';
  g.beginPath();
  g.arc(0, -70, 11.5, Math.PI * 0.95, Math.PI * 2.05);
  g.quadraticCurveTo(-12, -52, -7, -50);
  g.quadraticCurveTo(-4, -60, 2, -61);
  g.quadraticCurveTo(10, -60, 12, -68);
  g.closePath(); g.fill();
  g.fillStyle = '#2e2a26';
  g.beginPath(); g.arc(7, -65, 1.8, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#b06a44';
  g.lineWidth = 1.6;
  g.beginPath(); g.arc(8, -60, 3.4, 0.15 * Math.PI, 0.75 * Math.PI); g.stroke();
  g.fillStyle = 'rgba(242,140,110,0.55)';
  g.beginPath(); g.arc(3, -60, 3, 0, Math.PI * 2); g.fill();
  // Hurt flash.
  if (player.hurtFlash > 0) {
    g.globalAlpha = Math.min(0.6, player.hurtFlash);
    g.fillStyle = '#ff5a4a';
    g.beginPath(); g.arc(0, -40, 30, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
  g.restore();
}

function drawSwimmingHero(g, player, time) {
  shadow(g, 0, 6, 20, 7, 0.18);
  g.strokeStyle = 'rgba(223,246,251,0.8)';
  g.lineWidth = 2.5;
  for (let i = 0; i < 2; i++) {
    const r = 20 + ((time * 26 + i * 14) % 28);
    g.globalAlpha = 0.7 - r / 70;
    g.beginPath(); g.ellipse(0, 4, r, r * 0.36, 0, 0, Math.PI * 2); g.stroke();
  }
  g.globalAlpha = 1;
  const paddle = Math.sin(player.walkPhase * 1.6) * 0.7;
  limb(g, -6, -8, paddle + 0.9, 18, 6.5, '#1f7a72');
  limb(g, 8, -8, -paddle + 0.9, 18, 6.5, '#2a968c');
  g.fillStyle = '#f2994a';
  g.fillRect(-7, -16, 18, 6);
  g.fillStyle = '#e8b48c';
  g.beginPath(); g.arc(2, -24, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#6d3b1e';
  g.beginPath(); g.arc(0, -28, 11.5, Math.PI, Math.PI * 2); g.fill();
  g.fillStyle = '#2e2a26';
  g.beginPath(); g.arc(7, -23, 1.8, 0, Math.PI * 2); g.fill();
}

// Cinder: a chestnut horse with a dark mane, brass-trimmed saddle and
// a proper gallop. When ridden, Wren sits the saddle.
export function drawHorse(g, horse, rider, time) {
  const { x, y } = horse;
  const gallop = horse.moving ? Math.sin(horse.gallopPhase) : 0;
  const speedFrac = Math.min(1, horse.speedNow / 560);
  const bob = horse.moving ? Math.abs(Math.sin(horse.gallopPhase)) * (3 + speedFrac * 5) : 0;
  const grazing = !rider && !horse.moving && Math.sin(horse.grazeT * 0.35) > 0.35;
  g.save();
  g.translate(x, y);
  g.scale(horse.facing, 1);
  shadow(g, 0, 6, 46, 11, 0.3);
  g.translate(0, -bob);
  // Tail, streaming with speed.
  g.strokeStyle = '#3d2a1c';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-42, -52);
  g.quadraticCurveTo(
    -62 - speedFrac * 22, -40 + Math.sin(time * 5 + horse.tailPhase) * 5,
    -58 - speedFrac * 30, -12 + Math.cos(time * 4) * 4,
  );
  g.stroke();
  // Far legs (darker), then near legs.
  const legSwing = horse.moving ? gallop * (0.55 + speedFrac * 0.5) : 0;
  const leg = (lx, phase, color) => {
    const a = horse.moving ? Math.sin(horse.gallopPhase + phase) * (0.6 + speedFrac * 0.45) : 0.04;
    const kneeX = lx + Math.sin(a) * 24;
    const kneeY = -26 + Math.cos(a) * 4;
    const hoofX = kneeX + Math.sin(a * 1.5) * 22;
    g.strokeStyle = color;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(lx, -44);
    g.lineTo(kneeX, kneeY);
    g.lineTo(hoofX, -2);
    g.stroke();
    g.fillStyle = '#2e2118';
    g.beginPath(); g.ellipse(hoofX + 2, -1, 6, 3.5, 0, 0, Math.PI * 2); g.fill();
  };
  leg(-30, Math.PI, '#7a4a2c');
  leg(30, Math.PI * 1.15, '#7a4a2c');
  // Body.
  const bodyGrad = g.createLinearGradient(0, -78, 0, -34);
  bodyGrad.addColorStop(0, '#b06a3a');
  bodyGrad.addColorStop(0.6, '#96552c');
  bodyGrad.addColorStop(1, '#7d4525');
  g.fillStyle = bodyGrad;
  g.beginPath();
  g.ellipse(0, -56, 47, 23, -0.03, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,220,180,0.35)';
  g.beginPath();
  g.ellipse(-4, -68, 34, 10, -0.05, 0, Math.PI * 2);
  g.fill();
  // White blaze socks on near legs.
  leg(-32, 0.25, '#a05e33');
  leg(32, 0.1, '#a05e33');
  // Neck and head; head lowers to graze when idle.
  const headDrop = grazing ? 34 : 0;
  const neckBaseX = 38;
  const headX = 66;
  const headY = -88 + headDrop + (horse.moving ? gallop * 3 : Math.sin(time * 1.6) * 1.5);
  g.fillStyle = '#96552c';
  g.beginPath();
  g.moveTo(neckBaseX - 12, -70);
  g.quadraticCurveTo(52, -96 + headDrop * 0.5, headX - 8, headY - 6);
  g.lineTo(headX + 4, headY + 8);
  g.quadraticCurveTo(50, -64 + headDrop * 0.4, neckBaseX + 14, -46);
  g.closePath();
  g.fill();
  // Mane.
  g.fillStyle = '#3d2a1c';
  g.beginPath();
  g.moveTo(30, -76);
  g.quadraticCurveTo(46 - speedFrac * 14, -104 + headDrop * 0.5, headX - 12, headY - 14);
  g.quadraticCurveTo(44 - speedFrac * 10, -88 + headDrop * 0.4, 38, -62);
  g.closePath();
  g.fill();
  // Head shape, muzzle, blaze, eye, ear.
  g.save();
  g.translate(headX, headY);
  g.rotate(grazing ? 0.7 : 0.32);
  g.fillStyle = '#a05e33';
  g.beginPath();
  g.ellipse(6, 0, 21, 10.5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c98a5e';
  g.beginPath(); g.ellipse(22, 3, 9, 7, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f7ecd4';
  g.beginPath();
  g.moveTo(-6, -9); g.lineTo(2, -10); g.lineTo(16, 2); g.lineTo(8, 5);
  g.closePath(); g.fill();
  g.fillStyle = '#2e2118';
  g.beginPath(); g.arc(24, 5, 2.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(-2, -4, 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(-1, -5, 1.1, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#96552c';
  g.beginPath();
  g.moveTo(-12, -8); g.lineTo(-8, -22); g.lineTo(-2, -10);
  g.closePath(); g.fill();
  // Bridle.
  g.strokeStyle = '#5a3d24';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(14, -8); g.lineTo(16, 8); g.stroke();
  g.fillStyle = '#f2c94c';
  g.beginPath(); g.arc(15, 0, 3, 0, Math.PI * 2); g.fill();
  g.restore();
  // Saddle blanket and saddle.
  g.fillStyle = '#8c3b34';
  g.beginPath();
  g.roundRect(-24, -80, 46, 26, 6);
  g.fill();
  g.fillStyle = '#f2c94c';
  g.fillRect(-24, -60, 46, 4);
  g.fillStyle = '#6d4525';
  g.beginPath();
  g.roundRect(-16, -88, 32, 14, 6);
  g.fill();
  g.fillStyle = '#8c5a33';
  g.beginPath();
  g.roundRect(-13, -90, 26, 9, 5);
  g.fill();
  // Saddlebags.
  g.fillStyle = '#7a4a24';
  g.beginPath(); g.roundRect(-34, -66, 14, 17, 4); g.fill();
  g.fillStyle = '#f2c94c';
  g.fillRect(-29, -58, 4, 4);

  if (rider) {
    // Wren in the saddle: legs in stirrups, cloak and scarf streaming.
    const lean = speedFrac * 0.16;
    g.save();
    g.translate(0, -84);
    g.rotate(lean);
    limb(g, 2, 6, 0.55, 26, 7.5, '#5a4632');
    limb(g, -4, 6, 0.3, 26, 7.5, '#6d563d');
    g.fillStyle = '#3d2c1e';
    g.beginPath(); g.ellipse(16, 30, 7, 4, 0, 0, Math.PI * 2); g.fill();
    const trail = 10 + speedFrac * 30;
    g.fillStyle = '#1f7a72';
    g.beginPath();
    g.moveTo(-6, -34);
    g.quadraticCurveTo(-26 - trail, -22 + Math.sin(time * 8) * 3, -30 - trail, -4);
    g.quadraticCurveTo(-8, -2, 8, -2);
    g.quadraticCurveTo(14, -20, 8, -34);
    g.closePath(); g.fill();
    g.fillStyle = '#f0e3c0';
    g.beginPath();
    g.moveTo(-5, -34); g.lineTo(9, -34); g.lineTo(10, -6); g.lineTo(-4, -6);
    g.closePath(); g.fill();
    g.fillStyle = '#7a4a24';
    g.fillRect(-5, -14, 15, 6);
    // Reins arm reaching forward.
    limb(g, 7, -30, 1.05, 22, 6.5, '#2a968c');
    g.strokeStyle = 'rgba(90,61,36,0.9)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(7 + Math.sin(1.05) * 22, -30 + Math.cos(1.05) * 22);
    g.quadraticCurveTo(44, -16, 62, -2 + headDrop * 0.4);
    g.stroke();
    // Scarf.
    g.fillStyle = '#f2994a';
    g.beginPath();
    g.moveTo(-4, -38);
    g.quadraticCurveTo(-24 - trail, -36 + Math.sin(time * 9) * 4, -30 - trail, -28);
    g.quadraticCurveTo(-12, -30, 2, -31);
    g.closePath(); g.fill();
    g.fillRect(-6, -41, 17, 7);
    // Head.
    g.fillStyle = '#e8b48c';
    g.beginPath(); g.arc(2, -49, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6d3b1e';
    g.beginPath();
    g.arc(0, -53, 11.5, Math.PI * 0.95, Math.PI * 2.05);
    g.quadraticCurveTo(-14 - trail * 0.4, -40, -8, -36);
    g.quadraticCurveTo(-4, -44, 2, -44);
    g.quadraticCurveTo(10, -43, 12, -51);
    g.closePath(); g.fill();
    g.fillStyle = '#2e2a26';
    g.beginPath(); g.arc(7, -48, 1.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#b06a44';
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(8, -43, 3.4, 0.15 * Math.PI, 0.75 * Math.PI); g.stroke();
    g.restore();
  }
  g.restore();
}

// A villager in their coat colours, with hat styles per character.
export function drawNpc(g, npc, time) {
  const scale = npc.small ? 0.72 : 1;
  const bob = npc.moving ? Math.abs(Math.sin(npc.walkPhase)) * 2.6 : Math.sin(time * 1.8 + npc.homeX) * 0.7;
  const swing = npc.moving ? Math.sin(npc.walkPhase) * 0.6 : 0;
  g.save();
  g.translate(npc.x, npc.y);
  g.scale(npc.facing * scale, scale);
  shadow(g, 0, 4, 15, 5.5);
  g.translate(0, -bob);
  limb(g, -4, -18, swing, 18, 6.5, '#4a3a2c');
  limb(g, 5, -18, -swing, 18, 6.5, '#584636');
  // Long coat.
  g.fillStyle = npc.coat;
  g.beginPath();
  g.moveTo(-9, -50);
  g.quadraticCurveTo(-13, -24, -11, -8);
  g.lineTo(12, -8);
  g.quadraticCurveTo(13, -26, 9, -50);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath();
  g.moveTo(-9, -50); g.lineTo(-1, -50); g.lineTo(-2, -8); g.lineTo(-11, -8);
  g.closePath(); g.fill();
  g.fillStyle = '#3d2c1e';
  g.fillRect(-10, -28, 21, 5);
  limb(g, -8, -46, -swing * 0.7 - 0.12, 17, 6, npc.coat);
  limb(g, 9, -46, swing * 0.7 + 0.12, 17, 6, npc.coat);
  // Head and hair.
  g.fillStyle = npc.skin;
  g.beginPath(); g.arc(1, -60, 10.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = npc.hair;
  g.beginPath(); g.arc(-1, -64, 10.5, Math.PI * 0.95, Math.PI * 2.02); g.fill();
  if (npc.hat === 'bun') {
    g.beginPath(); g.arc(-9, -70, 5.5, 0, Math.PI * 2); g.fill();
  } else if (npc.hat === 'cap') {
    g.fillStyle = '#7a4a24';
    g.beginPath(); g.arc(1, -66, 11, Math.PI, Math.PI * 2); g.fill();
    g.fillRect(4, -67, 13, 3.5);
  } else if (npc.hat === 'hood') {
    g.fillStyle = npc.coat;
    g.beginPath();
    g.arc(0, -60, 14, Math.PI * 0.7, Math.PI * 2.15);
    g.quadraticCurveTo(-13, -44, -8, -44);
    g.quadraticCurveTo(-10, -58, 0, -62);
    g.quadraticCurveTo(11, -60, 12, -50);
    g.quadraticCurveTo(14, -44, 10, -44);
    g.closePath(); g.fill();
    g.fillStyle = npc.skin;
    g.beginPath(); g.arc(2, -59, 9, 0, Math.PI * 2); g.fill();
  } else if (npc.hat === 'helm') {
    g.fillStyle = '#9a9aa2';
    g.beginPath(); g.arc(1, -64, 11.5, Math.PI, Math.PI * 2); g.fill();
    g.fillRect(-11, -65, 24, 4);
    g.fillStyle = '#c94f3d';
    g.beginPath();
    g.moveTo(-2, -76);
    g.quadraticCurveTo(-16, -72, -18, -60);
    g.quadraticCurveTo(-8, -66, -2, -68);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#2e2a26';
  g.beginPath(); g.arc(6, -59, 1.7, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#a05e44';
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(6, -54, 3, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  g.restore();
}

// Thorn-sprite: a spiky bramble ball with amber eyes and leaf wings.
export function drawSprite(g, sprite, time) {
  if (!sprite.alive) return;
  const hover = Math.sin(time * 3.4 + sprite.phase) * 5;
  g.save();
  g.translate(sprite.x, sprite.y + hover);
  shadow(g, 0, 26 - hover, 17, 5.5, 0.24);
  const hurt = sprite.hurtT > 0;
  // Leaf wings.
  const flap = Math.sin(time * 16 + sprite.phase) * 0.5;
  g.fillStyle = hurt ? '#e88c7a' : '#5d9a43';
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.rotate(-0.5 + flap * side);
    g.beginPath();
    g.ellipse(24, -12, 17, 7, -0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Spiky body.
  g.fillStyle = hurt ? '#c94f3d' : '#3a5a34';
  g.beginPath();
  const spikes = 11;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + sprite.phase * 0.3;
    const r = i % 2 === 0 ? 25 : 16;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r - 6;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.fillStyle = hurt ? '#e06a52' : '#4d7d4a';
  g.beginPath(); g.arc(0, -8, 15, 0, Math.PI * 2); g.fill();
  // Thorns and berries.
  g.strokeStyle = '#2c4428';
  g.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) {
    const a = sprite.phase + i * 1.26;
    g.beginPath();
    g.moveTo(Math.cos(a) * 8, -8 + Math.sin(a) * 8);
    g.lineTo(Math.cos(a) * 19, -8 + Math.sin(a) * 19);
    g.stroke();
  }
  g.fillStyle = '#c94f6d';
  for (let i = 0; i < 3; i++) {
    const a = sprite.phase * 2 + i * 2.1;
    g.beginPath();
    g.arc(Math.cos(a) * 12, -14 + Math.sin(a) * 9, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  // Amber eyes and a grumpy mouth.
  g.fillStyle = '#ffb43c';
  g.beginPath(); g.arc(-6, -11, 3.6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(6, -11, 3.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2e2118';
  g.beginPath(); g.arc(-6, -11, 1.7, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(6, -11, 1.7, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#22331e';
  g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-10, -18); g.lineTo(-3, -15); g.stroke();
  g.beginPath(); g.moveTo(10, -18); g.lineTo(3, -15); g.stroke();
  g.beginPath(); g.arc(0, 0, 5, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
  // Health pips.
  if (sprite.hp < 2) {
    g.fillStyle = 'rgba(20,30,18,0.55)';
    g.beginPath(); g.roundRect(-13, -42, 26, 6, 3); g.fill();
    g.fillStyle = '#ffb43c';
    g.beginPath(); g.roundRect(-11, -40, 11, 2.6, 2); g.fill();
  }
  g.restore();
}
