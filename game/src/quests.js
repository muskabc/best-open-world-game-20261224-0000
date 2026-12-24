// quests.js — the Sunshard Trail: a seven-step quest chain that walks
// (and gallops) Wren across every region of the vale and home again.
import { landmarkById } from './config.js';

// Each step names its objective, where the golden route leads, and how
// it completes: talk to someone, gather a count, reach a place, or
// perform the final lighting.
export const QUEST_STEPS = [
  {
    id: 'elder',
    title: 'The Sleeping Beacon',
    objective: 'Speak with Elder Marla in Bramblewick Village',
    detail: 'She keeps the village lanterns — and the story of the fallen Sunshard.',
    kind: 'talk', npc: 'marla', target: { x: 880, y: 2540 },
    reward: 'Village lantern lit',
  },
  {
    id: 'petals',
    title: 'Petals for the Miller',
    objective: 'Gather 5 Sunpetals in Sunpetal Meadow',
    detail: 'Golden flowers east of the village. Tobin needs them for festival flour.',
    kind: 'gather', item: 'sunpetal', count: 5, target: { x: 1520, y: 2320 },
    reward: '+2 apples from Tobin',
  },
  {
    id: 'deliver',
    title: 'Ride to Windmill Hill',
    objective: 'Saddle Cinder (E at the stable) and deliver the petals to Miller Tobin',
    detail: 'Hold SHIFT to gallop. The road north-east is the fast way.',
    kind: 'talk', npc: 'tobin', target: { x: 1840, y: 2200 },
    reward: 'Windmill sails mended',
  },
  {
    id: 'pearls',
    title: 'Pearls of Mirror Lake',
    objective: 'Cross Stonebridge and gather 3 Lake Pearls on the shore',
    detail: 'Fisher Pell marks the shore spots. Deep water turns swimmers back.',
    kind: 'gather', item: 'pearl', count: 3, target: { x: 3520, y: 1900 },
    reward: 'Pell\'s blessing: +1 heart',
  },
  {
    id: 'ruins',
    title: 'Bells Under the Sand',
    objective: 'Reach the Sunken Bell Ruins and speak with Bell-founder Odo',
    detail: 'Thorn-sprites nest in the ruins. Swing your blade with SPACE or click.',
    kind: 'talk', npc: 'odo', target: { x: 4060, y: 2920 },
    reward: 'The Bell Hymn learned',
  },
  {
    id: 'shrine',
    title: 'The Sunshard',
    objective: 'Ride north to Frostmere Shrine and claim the Sunshard',
    detail: 'Through Pinefall Forest, past the Elder Pine, into the snow.',
    kind: 'reach', target: { x: 2520, y: 470 }, radius: 110,
    reward: 'Sunshard claimed',
  },
  {
    id: 'beacon',
    title: 'Light Emberwatch',
    objective: 'Bring the Sunshard to Emberwatch Tower and light the beacon',
    detail: 'Warden Sable has waited forty years for this evening.',
    kind: 'reach', target: { x: 2430, y: 1540 }, radius: 120,
    reward: 'The beacon burns again',
  },
  {
    id: 'home',
    title: 'Festival of Lanterns',
    objective: 'Return home to Bramblewick Village for the festival',
    detail: 'Every lantern in the vale will answer the beacon tonight.',
    kind: 'reach', target: { x: 880, y: 2620 }, radius: 170,
    reward: 'Trail complete',
  },
];

export function makeQuestState() {
  return {
    stepIndex: 0,
    gatheredAtStepStart: 0,
    completed: [],
    finished: false,
    banner: null, // { title, reward, t }
  };
}

export function currentStep(quest) {
  return quest.finished ? null : QUEST_STEPS[quest.stepIndex];
}

export function questProgressText(quest, inventory) {
  const step = currentStep(quest);
  if (!step) return 'The Sunshard Trail is complete.';
  if (step.kind === 'gather') {
    const have = Math.min(step.count, (inventory[step.item] || 0) - quest.gatheredAtStepStart);
    return `${step.objective}  (${Math.max(0, have)}/${step.count})`;
  }
  return step.objective;
}

// Check completion each frame; returns the finished step or null.
// Talking is handled by dialogue code calling completeStep directly.
export function checkQuestProgress(quest, player, inventory) {
  const step = currentStep(quest);
  if (!step) return null;
  if (step.kind === 'gather') {
    const have = (inventory[step.item] || 0) - quest.gatheredAtStepStart;
    if (have >= step.count) return advanceQuest(quest, inventory);
  }
  if (step.kind === 'reach') {
    const d = Math.hypot(player.x - step.target.x, player.y - step.target.y);
    if (d < step.radius) return advanceQuest(quest, inventory);
  }
  return null;
}

export function advanceQuest(quest, inventory) {
  const step = currentStep(quest);
  if (!step) return null;
  quest.completed.push(step.id);
  quest.banner = { title: step.title, reward: step.reward, t: 0 };
  quest.stepIndex += 1;
  if (quest.stepIndex >= QUEST_STEPS.length) {
    quest.finished = true;
  } else {
    const next = QUEST_STEPS[quest.stepIndex];
    quest.gatheredAtStepStart = next.kind === 'gather' ? (inventory[next.item] || 0) : 0;
  }
  return step;
}

// Dialogue spoken when a quest step sends Wren to a particular person.
export const QUEST_DIALOGUE = {
  elder: {
    npc: 'marla', speaker: 'Elder Marla',
    lines: [
      'Wren! The Sunshard fell beyond Frostmere last winter, and Emberwatch Tower has slept dark ever since.',
      'Gather sunpetals for Tobin first — the festival still needs its flour, beacon or no beacon.',
      'Take Cinder from the stable whenever the road feels long. Follow the golden route on your map.',
    ],
  },
  deliver: {
    npc: 'tobin', speaker: 'Miller Tobin',
    lines: [
      'Sunpetals! And still warm from the meadow. You rode Cinder, I can tell by the grin.',
      'Pell at Mirror Lake keeps three lake pearls for the shrine offering. Cross Stonebridge east.',
      'Take these apples. Ruins, snow and sprites ahead — you will want them.',
    ],
  },
  ruins: {
    npc: 'odo', speaker: 'Bell-founder Odo',
    lines: [
      'You crossed the dunes and the sprites let you pass? Then the bells were right about you.',
      'The Sunshard rests at Frostmere Shrine, far north past the Elder Pine.',
      'Sing the Bell Hymn there, carry the shard to Emberwatch, and light us home.',
    ],
  },
};

// Side discoveries: walking close to a landmark for the first time
// stamps it into the journal with a little fanfare.
export function checkDiscoveries(state, player) {
  const found = [];
  for (const id of ['village', 'windmill', 'tower', 'elderpine', 'shrine', 'lake', 'bridge', 'ruins', 'dunes', 'stable']) {
    if (state.discovered.has(id)) continue;
    const l = landmarkById(id);
    if (Math.hypot(player.x - l.x, player.y - l.y) < 260) {
      state.discovered.add(id);
      found.push(l);
    }
  }
  return found;
}
