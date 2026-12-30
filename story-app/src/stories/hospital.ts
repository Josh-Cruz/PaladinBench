import type { StoryBeat } from '../types';

export function buildHospitalBeats(): StoryBeat[] {
  return [
    {
      id: 'hospital:0:wait',
      episode: 'hospital',
      evidence: 'imagined',
      speaker: 'narrator',
      speakerLabel: 'Imagined hospital example',
      dialogueStyle: 'nvl',
      atmosphere: 'hospital',
      cameraMotion: 'zoom-in',
      actors: [],
      background: 'art/hospital.webp',
      transition: 'none',
      camera: 'hospital',
      heading: 'Six hours in the ER',
      text: 'Your dad’s been waiting in the ER for six hours. The hospital has an AI that finds open beds faster than anyone on the night shift. Would you ask them to turn it off so somebody can practice?',
      subtext: 'I made up this hospital to explain why I built the games.',
      holdSeconds: 5
    },
    {
      id: 'hospital:1:outage',
      episode: 'hospital',
      evidence: 'imagined',
      speaker: 'narrator',
      speakerLabel: 'Imagined hospital example',
      dialogueStyle: 'nvl',
      nvlLow: true,
      atmosphere: 'hospital',
      cameraMotion: 'shake',
      actors: [],
      background: 'art/hospital-outage.webp',
      transition: 'cut',
      camera: 'hospital',
      heading: 'Now it’s 2 a.m.',
      text: 'The screen goes dark. The nurse picks up the phone. “Hang on. I know we had a room upstairs. I don’t know if it’s still open.”',
      subtext: 'You’re standing at the desk. What do you ask her?',
      holdSeconds: 4.5
    },
    {
      id: 'hospital:2:bridge',
      episode: 'hospital',
      evidence: 'imagined',
      speaker: 'vesper',
      speakerLabel: 'Sir Vesper · Keeper of the Records',
      mood: 'calm',
      dialogueStyle: 'adv',
      atmosphere: 'mist',
      cameraMotion: 'pan-right',
      actors: [{ id: 'vesper', mood: 'calm', slot: 'center', speaking: true }],
      background: 'art/day.webp',
      transition: 'dissolve',
      camera: 'river',
      heading: 'Take the ledger at Willowford',
      text: '“My name’s Vesper. I keep the books for the village ferry. We’ve got a knight who can handle the whole river by himself. I’d like to know what we’d do if he left.”',
      subtext: 'An AI plays the knight. You get to decide what the village buys.',
      holdSeconds: 5,
      showHospitalChecklist: true
    }
  ];
}

export const NIGHT_DESK_CHECKS = [
  { title: 'An up-to-date list', detail: 'A room that was open at midnight could be full by two.' },
  { title: 'A way to get to it', detail: 'Can the nurse open the list if the main system goes down?' },
  { title: 'Enough people on shift', detail: 'Who answers the next call while she checks the rooms?' },
  { title: 'Someone who knows how', detail: 'When did anyone on this shift last run the desk by hand?' }
] as const;
