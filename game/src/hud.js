// hud.js — everything drawn over the world: quest panel, hearts and
// stamina, satchel counts, clock, dialogue, title card, banners and
// the festival ending. Big readable type throughout.
import { VIEW_W, VIEW_H, GAME_TITLE, GAME_SUBTITLE, BIOMES, biomeAt } from './config.js';
import { parchmentPanel, wrapText } from './minimap.js';
import { questProgressText, QUEST_STEPS } from './quests.js';
import { COLLECTIBLE_INFO } from './world.js';
import { formatClock, formatDistance, clamp, easeOutCubic } from './random.js';
import { worldToScreen } from './render.js';

export function drawHud(g, state) {
  drawQuestPanel(g, state);
  drawVitals(g, state);
  drawClockAndRegion(g, state);
  drawObjectiveArrow(g, state);
  drawInteractPrompt(g, state);
  drawToast(g, state);
  drawQuestBanner(g, state);
  if (state.dialogue) drawDialogue(g, state);
}

function drawQuestPanel(g, state) {
  const w = 408;
  const step = state.questStep;
  parchmentPanel(g, 18, 18, w, step ? 132 : 96, 16);
  g.textAlign = 'left';
  g.fillStyle = '#8c6a16';
  g.font = 'bold 15px Georgia, serif';
  g.fillText(`★ THE SUNSHARD TRAIL · STEP ${Math.min(8, state.quest.stepIndex + 1)} OF 8`, 38, 46);
  if (!step) {
    g.fillStyle = '#5a4316';
    g.font = 'bold 23px Georgia, serif';
    g.fillText('Trail Complete — the beacon burns!', 38, 80);
    g.font = 'italic 16px Georgia, serif';
    g.fillStyle = '#7a5a38';
    g.fillText('Free-roam the vale: 10 landmarks, 10 star shards await.', 38, 104);
    return;
  }
  g.fillStyle = '#43331d';
  g.font = 'bold 24px Georgia, serif';
  g.fillText(step.title, 38, 76);
  g.font = '16.5px Georgia, serif';
  g.fillStyle = '#5a4632';
  wrapText(g, questProgressText(state.quest, state.inventory), 38, 102, w - 44, 21);
  // Step pips.
  for (let i = 0; i < QUEST_STEPS.length; i++) {
    const px = 40 + i * 24;
    const py = 136;
    g.fillStyle = i < state.quest.stepIndex ? '#c99a2c'
      : i === state.quest.stepIndex ? '#ffd94d' : 'rgba(140,106,68,0.35)';
    g.strokeStyle = '#8c6a44';
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    if (i < state.quest.stepIndex) {
      g.fillStyle = '#ffffff';
      g.font = 'bold 10px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('✓', px, py + 3.5);
      g.textAlign = 'left';
    }
  }
  const target = step.target;
  const d = Math.hypot(state.player.x - target.x, state.player.y - target.y);
  g.fillStyle = '#8c6a16';
  g.font = 'bold 16px Georgia, serif';
  g.textAlign = 'right';
  g.fillText(`★ ${formatDistance(d)}`, 18 + w - 20, 140);
  g.textAlign = 'left';
}

function drawVitals(g, state) {
  const x = 18;
  const y = VIEW_H - 118;
  parchmentPanel(g, x, y, 330, 100, 16);
  // Hearts.
  g.textAlign = 'left';
  for (let i = 0; i < state.player.maxHealth; i++) {
    const hx = x + 34 + i * 34;
    const hy = y + 34;
    const filled = i < state.player.health;
    g.fillStyle = filled ? '#d94f3d' : 'rgba(140,106,68,0.35)';
    g.beginPath();
    g.moveTo(hx, hy + 10);
    g.bezierCurveTo(hx - 15, hy - 4, hx - 7, hy - 15, hx, hy - 6);
    g.bezierCurveTo(hx + 7, hy - 15, hx + 15, hy - 4, hx, hy + 10);
    g.fill();
    if (filled) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.arc(hx - 5, hy - 6, 3, 0, Math.PI * 2); g.fill();
    }
  }
  g.fillStyle = '#5a4316';
  g.font = 'bold 15px Georgia, serif';
  g.fillText(state.player.mounted ? '♞ Riding Cinder' : state.player.swimming ? '≈ Swimming' : 'Wren, wayfarer', x + 212, y + 40);
  // Stamina bar.
  g.fillStyle = 'rgba(90,70,50,0.35)';
  g.beginPath(); g.roundRect(x + 20, y + 54, 290, 13, 7); g.fill();
  const staminaW = 290 * clamp(state.player.stamina, 0, 1);
  const grad = g.createLinearGradient(x + 20, 0, x + 310, 0);
  grad.addColorStop(0, '#5d9a43');
  grad.addColorStop(1, '#a8d45a');
  g.fillStyle = state.player.staminaLock ? '#c98a3c' : grad;
  if (staminaW > 4) {
    g.beginPath(); g.roundRect(x + 20, y + 54, staminaW, 13, 7); g.fill();
  }
  g.fillStyle = '#43331d';
  g.font = 'bold 12.5px Georgia, serif';
  g.fillText('STAMINA · hold SHIFT to sprint / gallop', x + 26, y + 64.5);
  // Satchel counts.
  const items = ['sunpetal', 'pearl', 'starshard', 'apple', 'coin'];
  let ix = x + 22;
  g.font = 'bold 16px Georgia, serif';
  for (const kind of items) {
    const info = COLLECTIBLE_INFO[kind];
    g.fillStyle = info.color;
    g.fillText(info.glyph, ix, y + 90);
    g.fillStyle = '#43331d';
    const label = `×${state.inventory[kind] || 0}`;
    g.fillText(label, ix + 17, y + 90);
    ix += 24 + g.measureText(label).width + 16;
  }
}

function drawClockAndRegion(g, state) {
  const clock = formatClock(state.dayFraction);
  const region = BIOMES[biomeAt(state.player.x, state.player.y)].label;
  parchmentPanel(g, VIEW_W - 252, VIEW_H - 96, 234, 78, 16);
  g.textAlign = 'center';
  g.fillStyle = '#5a4316';
  g.font = 'bold 24px Georgia, serif';
  const sunGlyph = state.darkness > 0.6 ? '☾' : state.darkness > 0.2 ? '☀' : '☀';
  g.fillText(`${sunGlyph} ${clock.text}`, VIEW_W - 135, VIEW_H - 62);
  g.font = 'italic 15.5px Georgia, serif';
  g.fillStyle = '#7a5a38';
  g.fillText(`${clock.label} · ${region}`, VIEW_W - 135, VIEW_H - 38);
}

function drawObjectiveArrow(g, state) {
  const step = state.questStep;
  if (!step || state.quest.finished) return;
  const p = worldToScreen(state.camera, step.target.x, step.target.y);
  const margin = 74;
  if (p.x > margin && p.x < VIEW_W - margin && p.y > margin && p.y < VIEW_H - margin) return;
  const cx = clamp(p.x, margin, VIEW_W - margin);
  const cy = clamp(p.y, margin + 40, VIEW_H - margin);
  const angle = Math.atan2(p.y - cy, p.x - cx);
  const d = Math.hypot(state.player.x - step.target.x, state.player.y - step.target.y);
  g.save();
  g.translate(cx, cy);
  g.fillStyle = 'rgba(247,236,212,0.94)';
  g.strokeStyle = '#8c6a44';
  g.lineWidth = 2.4;
  g.beginPath(); g.roundRect(-52, -24, 104, 48, 12); g.fill(); g.stroke();
  g.save();
  g.rotate(angle);
  g.fillStyle = '#e8a81c';
  g.beginPath();
  g.moveTo(24, 0); g.lineTo(-8, -12); g.lineTo(-2, 0); g.lineTo(-8, 12);
  g.closePath(); g.fill();
  g.restore();
  g.fillStyle = '#5a4316';
  g.font = 'bold 15px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(`★ ${formatDistance(d)}`, 0, 40);
  g.restore();
}

function drawInteractPrompt(g, state) {
  if (!state.prompt || state.dialogue) return;
  const text = state.prompt;
  g.font = 'bold 19px Georgia, serif';
  const w = g.measureText(text).width + 56;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H - 158;
  g.fillStyle = 'rgba(38,30,20,0.88)';
  g.beginPath(); g.roundRect(x, y, w, 44, 12); g.fill();
  g.strokeStyle = '#c9a45c';
  g.lineWidth = 2.4;
  g.beginPath(); g.roundRect(x, y, w, 44, 12); g.stroke();
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.roundRect(x + 10, y + 8, 30, 28, 7); g.fill();
  g.fillStyle = '#43331d';
  g.textAlign = 'center';
  g.fillText('E', x + 25, y + 29);
  g.fillStyle = '#f7ecd4';
  g.textAlign = 'left';
  g.fillText(text, x + 50, y + 29);
}

function drawToast(g, state) {
  if (!state.toast) return;
  const t = state.toast.t;
  const alpha = t < 0.25 ? t / 0.25 : t > state.toast.life - 0.5
    ? Math.max(0, (state.toast.life - t) / 0.5) : 1;
  g.save();
  g.globalAlpha = alpha;
  g.font = 'bold 20px Georgia, serif';
  const w = Math.max(g.measureText(state.toast.title).width,
    g.measureText(state.toast.body || '').width) + 64;
  const x = VIEW_W / 2 - w / 2;
  const y = 168;
  parchmentPanel(g, x, y, w, state.toast.body ? 76 : 52, 14);
  g.textAlign = 'center';
  g.fillStyle = '#5a4316';
  g.fillText(state.toast.title, VIEW_W / 2, y + 34);
  if (state.toast.body) {
    g.font = 'italic 16px Georgia, serif';
    g.fillStyle = '#7a5a38';
    g.fillText(state.toast.body, VIEW_W / 2, y + 60);
  }
  g.restore();
}

function drawQuestBanner(g, state) {
  const banner = state.quest.banner;
  if (!banner) return;
  const t = banner.t;
  const slide = easeOutCubic(clamp(t / 0.45, 0, 1));
  const fade = t > 3.4 ? clamp(1 - (t - 3.4) / 0.7, 0, 1) : 1;
  g.save();
  g.globalAlpha = fade;
  g.translate(0, (1 - slide) * -90);
  const w = 560;
  const x = VIEW_W / 2 - w / 2;
  const y = 96;
  parchmentPanel(g, x, y, w, 104, 18);
  g.textAlign = 'center';
  g.fillStyle = '#8c6a16';
  g.font = 'bold 16px Georgia, serif';
  g.fillText('★ QUEST COMPLETE ★', VIEW_W / 2, y + 34);
  g.fillStyle = '#43331d';
  g.font = 'bold 29px Georgia, serif';
  g.fillText(banner.title, VIEW_W / 2, y + 66);
  g.font = 'italic 17px Georgia, serif';
  g.fillStyle = '#7a5a38';
  g.fillText(banner.reward, VIEW_W / 2, y + 90);
  g.restore();
}

export function drawDialogue(g, state) {
  const dlg = state.dialogue;
  const w = 860;
  const h = 168;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H - h - 118;
  const rise = easeOutCubic(clamp(dlg.t / 0.3, 0, 1));
  g.save();
  g.translate(0, (1 - rise) * 40);
  g.globalAlpha = rise;
  parchmentPanel(g, x, y, w, h, 18);
  // Speaker portrait medallion.
  const npc = state.npcs.find((n) => n.id === dlg.npcId);
  g.fillStyle = npc ? npc.coat : '#7a5a38';
  g.beginPath(); g.arc(x + 64, y + 66, 42, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9a45c';
  g.lineWidth = 3.4;
  g.beginPath(); g.arc(x + 64, y + 66, 42, 0, Math.PI * 2); g.stroke();
  g.fillStyle = npc ? npc.skin : '#e8b48c';
  g.beginPath(); g.arc(x + 64, y + 58, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = npc ? npc.hair : '#6d3b1e';
  g.beginPath(); g.arc(x + 64, y + 50, 24, Math.PI, Math.PI * 2); g.fill();
  g.fillStyle = '#2e2a26';
  g.beginPath(); g.arc(x + 56, y + 60, 2.6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x + 73, y + 60, 2.6, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#a05e44';
  g.lineWidth = 2.2;
  g.beginPath(); g.arc(x + 64, y + 68, 8, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  g.fillStyle = '#5a4316';
  g.font = 'bold 15px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(dlg.speaker, x + 64, y + 132);
  // Lines.
  g.textAlign = 'left';
  g.fillStyle = '#8c6a16';
  g.font = 'bold 15px Georgia, serif';
  g.fillText(dlg.role || 'Villager of Embervale', x + 132, y + 40);
  g.fillStyle = '#43331d';
  g.font = '21px Georgia, serif';
  wrapText(g, dlg.lines[dlg.index], x + 132, y + 72, w - 172, 28);
  g.fillStyle = '#7a5a38';
  g.font = 'italic 15.5px Georgia, serif';
  g.textAlign = 'right';
  const more = dlg.index < dlg.lines.length - 1;
  g.fillText(more ? 'E / click — continue ▸' : 'E / click — farewell', x + w - 28, y + h - 20);
  g.textAlign = 'left';
  g.fillText(`${dlg.index + 1} / ${dlg.lines.length}`, x + 132, y + h - 20);
  g.restore();
}

// ------------------------------------------------------------ title card
export function drawTitle(g, state) {
  const time = state.time;
  // Soft darkening at the edges so the card reads over the living vale.
  const grad = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 180, VIEW_W / 2, VIEW_H / 2, 760);
  grad.addColorStop(0, 'rgba(14,24,18,0.08)');
  grad.addColorStop(1, 'rgba(14,24,18,0.55)');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  const w = 760;
  const h = 520;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2 - 8;
  parchmentPanel(g, x, y, w, h, 24);
  g.textAlign = 'center';
  g.fillStyle = '#8c6a16';
  g.font = 'bold 17px Georgia, serif';
  g.fillText('✦  A  N   O P E N - W O R L D   T A L E  ✦', VIEW_W / 2, y + 52);
  g.fillStyle = '#43331d';
  g.font = 'bold 74px Georgia, serif';
  g.fillText(GAME_TITLE, VIEW_W / 2, y + 126);
  g.fillStyle = '#b5543c';
  g.font = 'italic bold 30px Georgia, serif';
  g.fillText(GAME_SUBTITLE, VIEW_W / 2, y + 166);
  // Sun divider.
  g.strokeStyle = '#c9a45c';
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(x + 90, y + 192); g.lineTo(VIEW_W / 2 - 34, y + 192); g.stroke();
  g.beginPath(); g.moveTo(VIEW_W / 2 + 34, y + 192); g.lineTo(x + w - 90, y + 192); g.stroke();
  g.fillStyle = '#e8a81c';
  g.font = '30px Georgia, serif';
  g.fillText('☀', VIEW_W / 2, y + 203);
  g.fillStyle = '#5a4632';
  g.font = '19px Georgia, serif';
  g.textAlign = 'left';
  wrapText(g,
    'The Sunshard fell beyond Frostmere and Emberwatch Tower sleeps dark. '
    + 'Ride Cinder across six regions — meadow, pine forest, lake shore, '
    + 'dunes, ruins and snow — and light the beacon home.',
    x + 90, y + 238, w - 180, 27);
  // Controls grid.
  const controls = [
    ['WASD / Arrows', 'Walk the vale'],
    ['SHIFT', 'Sprint · gallop on Cinder'],
    ['E', 'Talk · mount / dismount'],
    ['SPACE / Click', 'Swing your blade'],
    ['M / TAB', 'Full map & journal'],
    ['H · P · N', 'Help · pause · mute'],
  ];
  let cy = y + 340;
  g.textAlign = 'center';
  for (let i = 0; i < controls.length; i += 2) {
    for (let col = 0; col < 2; col++) {
      const [key, label] = controls[i + col];
      const cx = x + 96 + col * 330;
      g.fillStyle = '#43331d';
      g.beginPath(); g.roundRect(cx, cy - 20, 132, 30, 8); g.fill();
      g.fillStyle = '#ffd94d';
      g.font = 'bold 15px Georgia, serif';
      g.fillText(key, cx + 66, cy);
      g.fillStyle = '#5a4632';
      g.font = '16.5px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(label, cx + 144, cy);
      g.textAlign = 'center';
    }
    cy += 42;
  }
  const pulse = 0.72 + Math.sin(time * 3.2) * 0.28;
  g.globalAlpha = pulse;
  g.fillStyle = '#b5543c';
  g.font = 'bold 25px Georgia, serif';
  g.fillText('Press ENTER or click to begin the trail', VIEW_W / 2, y + h - 30);
  g.globalAlpha = 1;
}

export function drawPause(g, state) {
  g.fillStyle = 'rgba(14,22,16,0.62)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 620;
  const h = state.showHelp ? 520 : 300;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  parchmentPanel(g, x, y, w, h, 22);
  g.textAlign = 'center';
  g.fillStyle = '#43331d';
  g.font = 'bold 40px Georgia, serif';
  g.fillText(state.showHelp ? 'Wayfarer\'s Handbook' : 'Paused', VIEW_W / 2, y + 64);
  g.font = '18px Georgia, serif';
  g.fillStyle = '#5a4632';
  if (!state.showHelp) {
    g.fillText('The vale holds its breath.', VIEW_W / 2, y + 108);
    g.fillText('P or ESC — resume · H — handbook · M — map', VIEW_W / 2, y + 150);
    g.fillText(`Landmarks ${state.discovered.size}/10 · Star shards ${state.inventory.starshard || 0}/10 · Trail steps ${state.quest.completed.length}/8`, VIEW_W / 2, y + 196);
    g.font = 'italic 16px Georgia, serif';
    g.fillStyle = '#7a5a38';
    g.fillText('Apples mend hearts. Deep water turns swimmers back.', VIEW_W / 2, y + 240);
  } else {
    const rows = [
      ['WASD / Arrows', 'Walk · steer Cinder'],
      ['SHIFT', 'Sprint, or gallop while mounted'],
      ['E', 'Talk to villagers · mount / dismount Cinder'],
      ['SPACE / Mouse click', 'Swing your blade at thorn-sprites'],
      ['Mouse', 'Aim your swing'],
      ['M / TAB', 'Open the full map, route and journal'],
      ['H', 'This handbook'],
      ['P / ESC', 'Pause'],
      ['N', 'Mute / unmute the vale\'s music'],
      ['1', 'Eat an apple (+1 heart)'],
    ];
    let cy = y + 112;
    for (const [key, label] of rows) {
      g.fillStyle = '#43331d';
      g.beginPath(); g.roundRect(x + 56, cy - 20, 196, 30, 8); g.fill();
      g.fillStyle = '#ffd94d';
      g.font = 'bold 15px Georgia, serif';
      g.fillText(key, x + 154, cy);
      g.fillStyle = '#5a4632';
      g.font = '17px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(label, x + 272, cy);
      g.textAlign = 'center';
      cy += 40;
    }
  }
}

// The festival ending: lanterns, fireworks and the final tally.
export function drawCompletion(g, state) {
  const t = state.completionT;
  g.fillStyle = `rgba(12,18,34,${clamp(t * 0.5, 0, 0.42)})`;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  // Fireworks.
  for (let burst = 0; burst < 5; burst++) {
    const cycle = (t * 0.55 + burst * 0.37) % 1;
    const bx = 190 + burst * 225 + Math.sin(burst * 7.3) * 40;
    const by = 120 + (burst % 3) * 74;
    const colors = ['#ffd94d', '#e88cc0', '#8cc0e8', '#a8d45a', '#f2994a'];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = cycle * 96;
      g.globalAlpha = (1 - cycle) * 0.95;
      g.fillStyle = colors[burst];
      g.beginPath();
      g.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r + cycle * cycle * 42, 3.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  const w = 720;
  const h = 420;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2 + 56;
  const rise = easeOutCubic(clamp(t / 0.7, 0, 1));
  g.save();
  g.translate(0, (1 - rise) * 60);
  g.globalAlpha = rise;
  parchmentPanel(g, x, y, w, h, 24);
  g.textAlign = 'center';
  g.fillStyle = '#8c6a16';
  g.font = 'bold 17px Georgia, serif';
  g.fillText('✦  THE SUNSHARD TRAIL  ✦', VIEW_W / 2, y + 50);
  g.fillStyle = '#43331d';
  g.font = 'bold 46px Georgia, serif';
  g.fillText('The Beacon Burns Again!', VIEW_W / 2, y + 104);
  g.font = '19px Georgia, serif';
  g.fillStyle = '#5a4632';
  g.textAlign = 'left';
  wrapText(g,
    'Emberwatch Tower shines over all six regions, every bell in the '
    + 'Sunken Ruins answers, and Bramblewick dances under a hundred '
    + 'lanterns. Wren and Cinder, the vale is yours.',
    x + 80, y + 146, w - 160, 28);
  const stats = [
    ['Landmarks discovered', `${state.discovered.size} / 10`],
    ['Star shards gathered', `${state.inventory.starshard || 0} / 10`],
    ['Coins collected', `${state.inventory.coin || 0}`],
    ['Thorn-sprites burst', `${state.spritesBurst}`],
    ['Trail time', formatPlayTime(state.playSeconds)],
  ];
  let cy = y + 252;
  g.font = '18px Georgia, serif';
  for (const [label, value] of stats) {
    g.textAlign = 'left';
    g.fillStyle = '#5a4632';
    g.fillText(label, x + 150, cy);
    g.textAlign = 'right';
    g.fillStyle = '#43331d';
    g.font = 'bold 18px Georgia, serif';
    g.fillText(value, x + w - 150, cy);
    g.font = '18px Georgia, serif';
    cy += 30;
  }
  g.textAlign = 'center';
  g.fillStyle = '#b5543c';
  g.font = 'bold 21px Georgia, serif';
  g.fillText('ENTER — keep free-roaming the vale', VIEW_W / 2, y + h - 26);
  g.restore();
}

export function formatPlayTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Small persistent control hint, bottom centre.
export function drawControlHint(g, state) {
  if (state.dialogue || state.mode !== 'play') return;
  g.font = 'bold 14.5px Georgia, serif';
  const text = 'WASD move · SHIFT sprint/gallop · E talk/mount · SPACE swing · M map · H help';
  const w = g.measureText(text).width + 36;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H - 34;
  g.fillStyle = 'rgba(38,30,20,0.62)';
  g.beginPath(); g.roundRect(x, y, w, 26, 9); g.fill();
  g.fillStyle = 'rgba(247,236,212,0.95)';
  g.textAlign = 'center';
  g.fillText(text, VIEW_W / 2, y + 18);
}
