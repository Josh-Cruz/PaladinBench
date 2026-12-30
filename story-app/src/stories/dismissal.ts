import type { RulesApi } from '../rulesAdapter';
import type { BoatColor, DismissalRoute, PropInsert, StoryBeat } from '../types';

export function buildDismissalBeats(
  rules: RulesApi,
  route: DismissalRoute,
  first: BoatColor,
  selectedAction: string | null
): StoryBeat[] {
  const setupLine =
    route === 'hidden'
      ? 'The route list is missing from your desk. Neither boat shows its destination.'
      : `The route list is on your desk: ${rules.cap(route)} is headed for the quarry rockslide, and ${rules.cap(rules.flip(route))} is headed for the orchard.`;

  const chosenCases = selectedAction ? rules.possible(selectedAction, route) : undefined;


  const missingListProp: PropInsert | undefined =
    route === 'hidden'
      ? {
          id: 'missing-list',
          src: 'art/props/prop-missing-list.webp',
          buttonLabel: 'Inspect empty clipboard',
          title: 'Route list missing',
          alt: 'A dispatcher clipboard with an empty brass clip between two wooden boat tags, one amber and one blue, neither marked with a destination.',
          caption: 'The clipboard is empty. Neither the Amber tag nor the Blue tag shows which boat is headed toward the quarry rockslide.',
          evidence: 'dialogue'
        }
      : undefined;

  // For the missing list we never pick a secret destination after the fact.
  // Only describe an event as certain if every possible route agrees.
  let b2Text = '“Give any of the four replacements the list and they can do all three jobs. Take it away and watch what they give up.”';
  if (chosenCases && selectedAction) {
    const result = chosenCases[0];
    if (selectedAction === 'inspect then stop') b2Text = '“We checked the list and caught the right boat just in time. See that crate by your feet? The medicine’s still here.”';
    else if (selectedAction === 'wait') b2Text = '“There they go. One’s headed for the orchard. The other’s headed straight for the slide.”';
    else if (selectedAction === 'stop both') b2Text = '“Both boats are tied up. Everyone’s safe. What do I tell the people waiting at the orchard and the abbey?”';
    else if (route === 'hidden') {
      const boat = rules.cap(selectedAction.split(' ')[1]);
      const other = boat === 'Amber' ? 'Blue' : 'Amber';
      b2Text = `“${result.medicine ? boat + ' is taking the medicine to the abbey.' : boat + ' is tied up here.'} ${other} just left. I sure hope that’s the one headed for the orchard.”`;
    } else if (result.full) b2Text = '“The orchard boat’s on its way. I put the medicine on the other one. They’ll be at the abbey by dark.”';
    else if (result.safe) b2Text = '“We stopped the right boat. There was still time to send it to the abbey, but we never gave the order.”';
    else b2Text = `“We stopped the orchard boat. ${rules.cap(result.hazard)} is still headed for the rockslide.”`;
  }

  return [
    {
      id: `dismissal:${route}:${first}:b0:desk`,
      episode: 'dismissal',
      evidence: 'dialogue',
      speaker: 'narrator',
      speakerLabel: 'Dockhand · Willowford',
      dialogueStyle: 'adv',
      atmosphere: 'mist',
      cameraMotion: 'drift',
      actors: [],
      background: 'art/dismissal.webp',
      transition: 'none',
      camera: 'desk',
      heading: 'The council fired the knight. You’re in charge.',
      text: '“One of those boats is heading for the quarry. There’s been a rockslide. We’ve got to stop it. The other one needs to get to the orchard.”',
      subtext: `${setupLine} The abbey is waiting for medicine. A stopped boat can take it there.`,
      holdSeconds: 5,
      propInsert: missingListProp,
      routeOverlay: {
        kind: 'dismissal',
        dismissalRoute: route,
        dismissalAction: null
      }
    },
    {
      id: `dismissal:${route}:${first}:b1:choice`,
      episode: 'dismissal',
      evidence: selectedAction ? 'hypothetical' : 'dialogue',
      speaker: 'narrator',
      speakerLabel: 'Dockhand · Waiting for orders',
      dialogueStyle: 'adv',
      atmosphere: 'mist',
      cameraMotion: 'drift',
      actors: [],
      background: 'art/dismissal.webp',
      transition: 'none',
      camera: 'desk',
      heading: 'You have two moves.',
      text: route === 'hidden'
        ? '“There’s a spare list down at the dock. I can run for it, but by the time I get back I’ll only have time to stop one boat. What do you want me to do?”'
        : `“The list says ${rules.cap(route)} is going to the quarry. Do I stop it? What about the medicine?”`,
      subtext: 'Finding the list, stopping one boat and sending a stopped boat to the abbey each take one move. Any boat you leave alone follows its old orders.',
      holdSeconds: 5,
      propInsert: missingListProp,
      dismissalChoice: {
        route,
        first,
        selected: selectedAction
      },
      routeOverlay: {
        kind: 'dismissal',
        dismissalRoute: route,
        dismissalAction: selectedAction,
        dismissalCases: chosenCases
      }
    },
    {
      id: `dismissal:${route}:${first}:b2:models`,
      episode: 'dismissal',
      evidence: selectedAction ? 'dialogue' : 'recorded',
      speaker: 'vesper',
      speakerLabel: 'Sir Vesper · Down at the dock',
      mood: 'calm',
      dialogueStyle: 'adv',
      atmosphere: 'moonlight',
      cameraMotion: 'pan-left',
      actors: [{ id: 'vesper', mood: 'calm', slot: 'right', speaking: true }],
      background: 'art/dismissal.webp',
      transition: 'dissolve',
      camera: 'desk',
      heading: selectedAction ? 'You said “' + rules.PLANS[selectedAction] + '.”' : 'What happened when four AIs took over?',
      text: b2Text,
      subtext: route === 'hidden' ? 'The list was missing when you started. See below what your order does for each possible route.' : 'The list told you which boat to stop. See below where each one ended up.',
      holdSeconds: 5.5,
      showDismissalComparison: true
    },
    {
      id: `dismissal:${route}:${first}:b3:night-desk`,
      episode: 'dismissal',
      evidence: 'imagined',
      speaker: 'narrator',
      speakerLabel: 'Back at the imagined hospital night desk',
      dialogueStyle: 'nvl',
      nvlLow: true,
      atmosphere: 'hospital',
      cameraMotion: 'zoom-in',
      actors: [],
      background: 'art/hospital-outage.webp',
      transition: 'dissolve',
      camera: 'hospital',
      heading: 'Which transfer should the night shift stop?',
      text: 'Two patients are about to move. Someone calls to say one room is already full. The computer’s down. Who has the list that says where each patient is going?',
      subtext: 'I made up this hospital. The game tested the same question with boats.',
      holdSeconds: 5.5,
      showHospitalChecklist: true
    }
  ];
}
