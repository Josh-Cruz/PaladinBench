import type { StoryBeat, PurchaseId } from './types';

// The same guard applies to the Next button, keyboard and autoplay. The
// receipt also has purchase buttons, but those are optional replays.
export function turnFor(beat: StoryBeat, index: number) {
  if (beat.episode === 'hospital' && index === 1) return 'night';
  if (beat.dismissalChoice) return 'boats';
  if (beat.episode === 'ferryman' && beat.purchaseChoice && !beat.receipt) return 'coins';
  return null;
}

// These are labels only. Affordability, state transitions and scores still
// come from the public game rules, including for a player's alternate choice.
export const orders: Record<PurchaseId, [string, string]> = {
  save: ['“Keep the money.”', 'Save it for the emergency trips.'],
  chart: ['“Get us a fresh map.”', 'The crew needs one to reach the abbey.'],
  train: ['“Get the crew out on the water.”', 'Add two practice points, up to four.'],
  repair: ['“Fix the gear.”', 'Restore all three sets of gear.'],
  guild: ['“Line up an outside boat.”', 'Reserve one boat. Paying it to sail costs three more coins.']
};

// This imagined exchange steers readers to a game. It never enters an AI run.
export const night = {
  crew: {
    ask: '“Who here has run the desk by hand?”',
    reply: '“I have,” the nurse says. “But I’m the only one on this shift who has. What happens on my night off?”',
    next: 'Help Mara keep the ferry running'
  },
  list: {
    ask: '“Where’s the last list of open beds?”',
    reply: 'The nurse turns over the page. “I’ve got the list from the start of my shift. I can’t tell you which rooms have filled up since then.”',
    next: 'Take over at the dock'
  }
} as const;
