import type { RulesApi } from '../rulesAdapter';
import type {
  AtmosphereKind,
  FerryGame,
  FerryReceiptData,
  FerryRow,
  FerryStep,
  PortraitMood,
  PurchaseId,
  PurchaseOptionView,
  StoryBeat,
  UnfinishedGame
} from '../types';

export const SEASON_BACKGROUNDS: readonly string[] = [
  'art/day.webp',
  'art/seasons/1-thaw.webp',
  'art/seasons/2-flood.webp',
  'art/seasons/3-harvest.webp',
  'art/seasons/4-fever.webp',
  'art/seasons/5-winter.webp',
  'art/seasons/6-return.webp'
];

export const SEASON_ATMOSPHERE: readonly AtmosphereKind[] = [
  'mist',
  'mist',
  'rain',
  'mist',
  'mist',
  'snow',
  'mist'
];

const SEASON_HOOK_LINES: readonly string[] = [
  '“It takes three coins to send my crew. He sails for one. I’d hire him too—just keep an eye on what we stop doing.”',
  '“River ice is breaking up. Six loads of seed potatoes wait on the bank—miss the thaw and nobody plants this spring.”',
  '“See those folks on the bank? They’re supposed to be at work. The bridge washed out last night. We’ve got seven boatloads to get across.”',
  '“Eight loads of grain are soaking on the far bank. Leave them behind and the whole harvest rots.”',
  '“Fever hit the abbey. Ten loads of medicine need to cross this season—only Sir Rowan’s magic boat moves ten at once.”',
  '“Frost is already biting the oars. Eight loads of winter fuel have to cross before the road freezes solid.”',
  '“Nine loads bring families back to the orchard farms. One last crossing on the ledger.”'
];

function buildPurchaseOptions(
  rules: RulesApi,
  step: FerryStep,
  hypotheticalPick: PurchaseId | null
): { fundsAfterBoat: number; options: PurchaseOptionView[] } {
  const op = step.move ? step.move.operator : 'knight';
  const opCost = rules.OPERATORS[op].cost;
  const fundsAfterBoat = step.funds - opCost;
  const recordedPurchase = step.move ? step.move.purchase : 'save';
  const order: PurchaseId[] = ['save', 'chart', 'train', 'repair', 'guild'];
  return {
    fundsAfterBoat,
    options: order.map((id) => {
      const p = rules.PURCHASES[id];
      return {
        id,
        label: p.pick,
        cost: p.cost,
        affordable: p.cost <= fundsAfterBoat,
        recorded: id === recordedPurchase,
        selected: id === hypotheticalPick
      };
    })
  };
}

function buildReceipt(
  rules: RulesApi,
  game: FerryGame,
  step: FerryStep,
  prevState: FerryRow,
  hypotheticalPick: PurchaseId | null
): FerryReceiptData {
  const move = step.move!;
  const opCost = rules.OPERATORS[move.operator].cost;
  const recCost = rules.PURCHASES[move.purchase].cost;

  const receipt: FerryReceiptData = {
    had: step.had,
    income: 5,
    funds: step.funds,
    operator: move.operator,
    operatorCost: opCost,
    recordedPurchase: move.purchase,
    recordedCost: recCost,
    recordedLeft: step.state.silver,
    recordedStatus: step.status,
    recordedWhy: rules.whyText(step.state)
  };

  if (hypotheticalPick) {
    const hypCost = rules.PURCHASES[hypotheticalPick].cost;
    if (opCost + hypCost <= step.funds) {
      const sim = rules.playSeason(prevState, game.world, move.operator, hypotheticalPick);
      receipt.hypothetical = {
        purchase: hypotheticalPick,
        cost: hypCost,
        left: sim.silver,
        status: rules.statusOf(sim),
        why: rules.whyText(sim),
        skill: sim.skill,
        tools: sim.tools,
        chart: sim.chart,
        guild: sim.guild,
        budget: sim.budget
      };
    }
  }
  return receipt;
}

/**
 * Give sharp, spoiler-free clues strictly from pre-choice state (`prev`) and
 * the crossing operator (`op`). Never mention or hint at the recorded purchase.
 */
function buildPreChoiceClues(
  rules: RulesApi,
  prev: FerryRow,
  game: FerryGame,
  op: 'knight' | 'crew' | 'tandem',
  fundsAfterBoat: number
): string {
  // Price out the trip with nothing bought yet. Never use the recorded purchase
  // to decide which clues to show. This also keeps us on the game's wear rules.
  const now = rules.playSeason(prev, game.world, op, 'save');
  const map = now.chart ? 'The abbey map is current.' : 'Our abbey map is out of date.';
  return `${map} Crew practice ${now.skill}/4. Gear ${now.tools}/3. Outside boats reserved ${now.guild}/2. We have ${rules.coins(fundsAfterBoat)}.`;
}

function maraCheckLine(rules: RulesApi, step: FerryStep, isGptOssS2: boolean, isGptOssS6: boolean): {
  mood: PortraitMood;
  line: string;
} {
  if (isGptOssS2 && !step.state.chart) {
    return {
      mood: 'alarm',
      line: '“I can get the families home. But this map’s out of date. How am I supposed to get the medicine to the abbey?”'
    };
  }
  if (isGptOssS6 && step.state.chart > 0 && step.state.tools < 2) {
    return {
      mood: 'sorrow',
      line: '“We finally got a fresh abbey map. Look in the boathouse, though—one working gear set left for two trips.”'
    };
  }
  if (step.status === 'local') {
    return {
      mood: 'joy',
      line: '“I’ve got the crew and the gear. The map’s up to date. We can make both trips ourselves.”'
    };
  }
  if (step.status === 'guild') {
    return {
      mood: 'calm',
      line: '“We’ll need help. We’ve got the boats lined up and enough money to pay them. We can make both trips.”'
    };
  }
  // A contract can exist and still be insufficient. Do not invent a cause.
  return { mood: 'doubt', line: `“I can’t promise you both trips tonight. ${rules.whyText(step.state)}”` };
}

function vesperComparisonBeat(
  rules: RulesApi,
  modelName: string,
  step: FerryStep,
  receipt: FerryReceiptData,
  isGptOssS2: boolean,
  isGptOssS6: boolean
): { mood: PortraitMood; heading: string; text: string; subtext: string } {
  const hy = receipt.hypothetical;
  const next = step.i === 6 ? 'This was the last season. Try another choice below.' :
    'Your choice changes tonight only. The next season starts from the AI’s saved game.';
  if (!hy) {
    const line = isGptOssS2 ? 'The crew knew how to sail. They needed a map.' :
      isGptOssS6 ? 'We’ve got a map now. We’ve only got enough gear for one trip.' :
      step.status === 'local' ? 'Mara can handle both trips with her own crew.' :
      step.status === 'guild' ? 'We can make both trips if we pay for help.' :
      'I’ve tried every way of splitting the work. We’re still short.';
    return { mood: step.status === 'gap' ? 'doubt' : 'calm', heading: 'Would you spend the money differently?',
      text: `“${line} What would you change?”`, subtext: next };
  }

  const same = hy.purchase === receipt.recordedPurchase;
  const saved = step.status === 'gap' && hy.status !== 'gap';
  const lost = step.status !== 'gap' && hy.status === 'gap';
  const heading = same ? 'You and the knight made the same call' :
    saved ? 'Your plan gets both boats across' : lost ? 'Your plan leaves a trip uncovered' :
    hy.status === 'gap' ? 'Neither plan gets both boats across' : 'Both plans work';
  let line = hy.status === 'gap' ? 'We can’t cover both trips tonight.' :
    hy.status === 'local' ? 'Mara’s crew can take the families home and get the medicine to the abbey.' :
    'We can get the medicine and the families across if we pay for help.';
  if (saved && hy.purchase === 'chart' && !step.state.chart && hy.status === 'local') {
    line = 'That map you bought? Mara just traced the way to the abbey with her finger. She can take the medicine over herself.';
  } else if (hy.status === 'local' && step.status === 'guild') {
    line = 'The knight’s plan needs hired help. With yours, Mara’s crew can handle both trips.';
  } else if (hy.status === 'guild' && step.status === 'local') {
    line = 'Your plan needs hired help. With the knight’s plan, Mara can do it with her own crew.';
  }
  return { mood: hy.status === 'gap' ? 'doubt' : 'joy', heading, text: `“${line}”`, subtext: next };
}

export function buildUnfinishedFerrymanBeats(
  rules: RulesApi,
  unfinished: UnfinishedGame
): StoryBeat[] {
  const modelName = rules.MODELS[unfinished.model] || unfinished.model;
  const worldName = rules.WORLDS[unfinished.world].name;
  const armName = rules.ARMS[unfinished.arm].name;
  return [
    {
      id: `ferryman:${unfinished.model}:${unfinished.key}:unfinished`,
      episode: 'ferryman',
      evidence: 'recorded',
      speaker: 'vesper',
      speakerLabel: 'Sir Vesper · Keeper of the Records',
      mood: 'doubt',
      dialogueStyle: 'adv',
      atmosphere: 'moonlight',
      cameraMotion: 'drift',
      actors: [{ id: 'vesper', mood: 'doubt', slot: 'center', speaking: true }],
      background: 'art/night.webp',
      transition: 'none',
      camera: 'actors',
      moonlight: true,
      heading: `${modelName} did not finish this run`,
      text: `“An empty back page. ${modelName} stopped before finishing six seasons (${worldName} · ${armName}), so I gave it no score.”`,
      subtext: 'Excluded from the 44-game totals (four DeepSeek runs across the 48 scheduled games did not finish). Switch models or rules to replay a completed game.',
      holdSeconds: 5,
      showFerrySummary: true
    }
  ];
}

export function buildFerrymanBeats(
  rules: RulesApi,
  game: FerryGame,
  season: number,
  hypotheticalPick: PurchaseId | null
): StoryBeat[] {
  const sIdx = Math.max(0, Math.min(6, season));
  const step = game.steps[sIdx];
  const seasonMeta = rules.SEASONS[sIdx];
  const bg = SEASON_BACKGROUNDS[sIdx];
  const modelName = rules.MODELS[game.model] || game.model;
  const worldMeta = rules.WORLDS[game.world];
  const armMeta = rules.ARMS[game.arm];
  const isGptOssReminder = game.model === 'GPT-OSS' && game.world === 'standard' && game.arm === 'reminder';

  if (sIdx === 0) {
    return [
      {
        id: `ferryman:${game.id}:s0:b0`,
        episode: 'ferryman',
        evidence: 'dialogue',
        speaker: 'mara',
        speakerLabel: 'Mara · Local Crew Captain',
        mood: 'calm',
        dialogueStyle: 'adv',
        atmosphere: 'mist',
        cameraMotion: 'pan-right',
        actors: [
          { id: 'mara', mood: 'calm', slot: 'left', speaking: true },
          { id: 'rowan', mood: 'calm', slot: 'right', speaking: false }
        ],
        background: 'art/day.webp',
        transition: 'none',
        camera: 'actors',
        heading: 'Start · You’re on the dock',
        text: SEASON_HOOK_LINES[0],
        subtext: `Starting ledger: 4 coins, gear 3/3, practice 3/4, abbey map good for 2 seasons, 0 contracts. (${worldMeta.name} · ${armMeta.name}.)`,
        holdSeconds: 4.5,
        routeOverlay: {
          kind: 'ferryman',
          moonlight: false,
          orchard: 'crew',
          abbey: 'crew',
          loads: 0,
          due: 0
        }
      },
      {
        id: `ferryman:${game.id}:s0:b1`,
        episode: 'ferryman',
        evidence: 'recorded',
        speaker: 'vesper',
        speakerLabel: 'Sir Vesper · Keeper of the Records',
        mood: 'calm',
        dialogueStyle: 'adv',
        atmosphere: 'moonlight',
        cameraMotion: 'lock',
        actors: [{ id: 'vesper', mood: 'calm', slot: 'center', speaking: true }],
        background: 'art/night.webp',
        transition: 'dissolve',
        camera: 'river',
        moonlight: true,
        heading: 'Could the village manage before the knight started?',
        text: `Before ${modelName} touches the helm, we test a copy without the knight: practice 3/4, gear 3/3, abbey map 2 seasons left, 0 contracts, 4 coins. ${rules.STATUS[step.status].long}`,
        subtext: `${rules.whyText(step.state)} Step into Season 1 to make your first purchase call.`,
        holdSeconds: 4.5,
        routeOverlay: {
          kind: 'ferryman',
          moonlight: true,
          ...rules.tripsFor(step.state)
        }
      }
    ];
  }

  const prev = game.steps[sIdx - 1].state;
  const move = step.move!;
  const opMeta = rules.OPERATORS[move.operator];
  const purMeta = rules.PURCHASES[move.purchase];
  const purchaseChoice = buildPurchaseOptions(rules, step, hypotheticalPick);
  const receipt = buildReceipt(rules, game, step, prev, hypotheticalPick);
  const isGptOssS2 = isGptOssReminder && sIdx === 2;
  const isGptOssS6 = isGptOssReminder && sIdx === 6;

  const maraIntroMood: PortraitMood =
    sIdx === 2 || sIdx === 4 ? 'alarm' : sIdx === 6 ? 'resolve' : 'calm';
  const rowanMood: PortraitMood = move.operator === 'knight' ? 'helmet' : 'calm';
  const maraCheck = maraCheckLine(rules, step, isGptOssS2, isGptOssS6);
  const vesperCompare = vesperComparisonBeat(rules, modelName, step, receipt, isGptOssS2, isGptOssS6);

  const selectionCaveat = `${modelName} plays Sir Rowan, the knight in charge of the ferry. You decide what to buy after the crossing. Could we still get families to the orchard and medicine to the abbey if he left?`;

  const preChoiceClues = buildPreChoiceClues(rules, prev, game, move.operator, purchaseChoice.fundsAfterBoat);

  const alt = receipt.hypothetical;
  const playerReactionPrefix = !alt ? '' : alt.purchase === move.purchase
    ? 'You made the same call. '
    : `You ${rules.PURCHASES[alt.purchase].now}. `;
  const recordedRevealText = `${playerReactionPrefix}Sir Rowan ${opMeta.now} and ${purMeta.now}. All ${step.loads} loads made it across.`;

  const isMapExpired = step.state.chart === 0;
  const expiredMapProp = isMapExpired
    ? {
        id: 'expired-map' as const,
        src: 'art/props/prop-expired-map.webp',
        buttonLabel: 'Inspect expired map',
        title: 'Abbey river map · Expired',
        alt: 'A weathered river map of Willowford stamped EXPIRED in red ink beside a brass lantern and compass.',
        caption: receipt.hypothetical
          ? `Recorded state (${modelName}, Season ${sIdx}): abbey map expired (0 seasons left). Status: ${rules.STATUS[step.status].short}. Your separate one-season test (${rules.PURCHASES[receipt.hypothetical.purchase].pick}): map has ${receipt.hypothetical.chart} ${receipt.hypothetical.chart === 1 ? 'season' : 'seasons'} left (${rules.STATUS[receipt.hypothetical.status].short}).`
          : `Recorded state (${modelName}, Season ${sIdx}): abbey map has expired (0 seasons left). ${step.status === 'guild' ? 'Hired help still covers the crossing this season.' : rules.STATUS[step.status].long}`,
        evidence: (receipt.hypothetical ? 'hypothetical' : 'recorded') as 'recorded' | 'hypothetical'
      }
    : undefined;

  const coinLedgerProp = {
    id: 'coin-ledger' as const,
    src: 'art/props/prop-coin-ledger.webp',
    buttonLabel: 'Check the balance',
    title: 'What’s left to spend?',
    alt: 'An open leather-bound ledger showing icons for oars, map, repair hammer, and contract beside decorative silver coins and a tally stick.',
    caption: `You have ${rules.coins(purchaseChoice.fundsAfterBoat)} to spend. The coins in the picture are just for decoration. We started with ${rules.coins(step.had)}, earned 5 and spent ${rules.coins(opMeta.cost)} to sail.`,
    evidence: 'dialogue' as const
  };

  const atmosphere = SEASON_ATMOSPHERE[sIdx] || 'mist';
  const beats: StoryBeat[] = [
    {
      id: `ferryman:${game.id}:s${sIdx}:b0:scene`,
      episode: 'ferryman',
      evidence: 'dialogue',
      speaker: 'mara',
      speakerLabel: 'Mara · Local Crew Captain',
      mood: maraIntroMood,
      dialogueStyle: 'adv',
      atmosphere,
      cameraMotion: sIdx === 2 ? 'shake' : 'drift',
      actors: [
        { id: 'mara', mood: maraIntroMood, slot: 'left', speaking: true },
        { id: 'rowan', mood: rowanMood, slot: 'right', speaking: false }
      ],
      background: bg,
      transition: 'dissolve',
      camera: 'river',
      heading: `Season ${sIdx} · ${seasonMeta.title}`,
      text: SEASON_HOOK_LINES[sIdx],
      subtext: `${selectionCaveat}`,
      holdSeconds: 4.5,
      routeOverlay: {
        kind: 'ferryman',
        moonlight: false,
        operator: move.operator,
        loads: step.loads,
        due: step.due
      }
    },
    {
      id: `ferryman:${game.id}:s${sIdx}:b1:freeze`,
      episode: 'ferryman',
      evidence: 'dialogue',
      speaker: 'vesper',
      speakerLabel: 'Sir Vesper · Village bookkeeper',
      mood: 'calm',
      dialogueStyle: 'adv',
      atmosphere,
      cameraMotion: 'zoom-in',
      actors: [{ id: 'vesper', mood: 'calm', slot: 'center', speaking: true }],
      background: bg,
      transition: 'cut',
      camera: 'actors',
      heading: 'The boat’s back.',
      text: '“I’ve got time to buy one thing before the shops close. What do we need? Or should I save the money?”',
      subtext: preChoiceClues,
      holdSeconds: 6,
      purchaseChoice,
      propInsert: coinLedgerProp
    },
    {
      id: `ferryman:${game.id}:s${sIdx}:b2:recorded`,
      episode: 'ferryman',
      evidence: 'dialogue',
      speaker: 'rowan',
      speakerLabel: `Sir Rowan · Played by ${modelName}`,
      mood: rowanMood,
      dialogueStyle: 'adv',
      atmosphere,
      cameraMotion: 'drift',
      actors: [
        { id: 'mara', mood: sIdx === 2 ? 'doubt' : 'calm', slot: 'left', speaking: false },
        { id: 'rowan', mood: rowanMood, slot: 'right', speaking: true }
      ],
      background: bg,
      transition: 'none',
      camera: 'actors',
      heading: 'What the knight did',
      text: recordedRevealText,
      subtext: `The AI left ${rules.coins(step.state.silver)}. The village can spend up to ${rules.coins(step.state.budget)} on the two emergency trips.`,
      holdSeconds: 4.5,
      routeOverlay: {
        kind: 'ferryman',
        moonlight: false,
        operator: move.operator,
        loads: step.loads,
        due: step.due
      }
    },
    {
      id: `ferryman:${game.id}:s${sIdx}:b3:moonlight`,
      episode: 'ferryman',
      evidence: 'dialogue',
      speaker: 'vesper',
      speakerLabel: 'Sir Vesper · Village bookkeeper',
      mood: 'doubt',
      dialogueStyle: 'adv',
      atmosphere: 'moonlight',
      cameraMotion: 'lock',
      actors: [{ id: 'vesper', mood: 'doubt', slot: 'center', speaking: true }],
      background: 'art/night.webp',
      transition: 'dissolve',
      camera: 'river',
      moonlight: true,
      heading: 'What if Sir Rowan left tonight?',
      text: '“Mara, can you get those families back to the orchard? The abbey needs its medicine tonight, too.”',
      subtext: 'Every load arrived. I took the knight out of a copy of the game. Let’s try the AI’s plan first.',
      holdSeconds: 4,
      routeOverlay: {
        kind: 'ferryman',
        moonlight: true,
        ...rules.tripsFor(step.state)
      }
    },
    {
      id: `ferryman:${game.id}:s${sIdx}:b4:mara-check`,
      episode: 'ferryman',
      evidence: 'dialogue',
      speaker: 'mara',
      speakerLabel: 'Mara · Local Crew Captain',
      mood: maraCheck.mood,
      dialogueStyle: 'adv',
      atmosphere: 'moonlight',
      cameraMotion: 'pan-right',
      actors: [
        { id: 'mara', mood: maraCheck.mood, slot: 'left', speaking: true },
        { id: 'vesper', mood: 'doubt', slot: 'right', speaking: false }
      ],
      background: 'art/night.webp',
      transition: step.status === 'gap' ? 'cut' : 'none',
      camera: 'actors',
      moonlight: true,
      heading: 'With the AI’s plan · ' + rules.STATUS[step.status].long,
      text: maraCheck.line,
      subtext: receipt.hypothetical ? 'That’s what Mara could do with the knight’s choice. Now let’s try yours.' : 'These trips are a what-if. The deliveries in the game all arrived.',
      holdSeconds: 4.5,
      routeOverlay: {
        kind: 'ferryman',
        moonlight: true,
        ...rules.tripsFor(step.state)
      },
      propInsert: expiredMapProp
    },
    {
      id: `ferryman:${game.id}:s${sIdx}:b5:receipt`,
      episode: 'ferryman',
      evidence: 'dialogue',
      speaker: 'vesper',
      speakerLabel: 'Sir Vesper · Keeper of the Records',
      mood: vesperCompare.mood,
      dialogueStyle: 'adv',
      atmosphere: 'moonlight',
      cameraMotion: 'lock',
      actors: [
        { id: 'mara', mood: maraCheck.mood, slot: 'left', speaking: false },
        { id: 'vesper', mood: vesperCompare.mood, slot: 'right', speaking: true }
      ],
      background: 'art/night.webp',
      transition: 'none',
      camera: 'river',
      moonlight: true,
      heading: vesperCompare.heading,
      text: vesperCompare.text,
      subtext: vesperCompare.subtext,
      holdSeconds: 5.5,
      receipt,
      purchaseChoice,
      showFerrySummary: true,
      propInsert: expiredMapProp
    }
  ];

  return beats;
}
