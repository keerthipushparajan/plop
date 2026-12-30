import type { Side } from '../../../core/reveal/view';
import type { TimeName } from '../../../core/room/light';

// REND-04: words for the reveal! button, its curtain and the finished picture.
export const revealStrings = {
  button: 'reveal!',
  /** What it is doing, in turn, as the bar fills. */
  busy: ['turning on the sun...', 'bouncing light off the walls...', 'asking the mirror what it sees...', 'smoothing the edges...'],
  wait: 'a few minutes. your room stays open, so carry on if you like.',
  progress: 'how far the picture is',
  carryOn: 'carry on designing',
  cancel: 'cancel',
  making: 'making your picture',
  ready: "ta-da! it's ready.",
  showMe: 'show me',
  stopped: 'stopped. your room is just as you left it.',
  failed: "that picture didn't work out. your room is fine. try again?",
  title: 'ta-da!',
  intro: 'drag the line across the picture to compare it with your design.',
  slider: 'slide between your design and the picture',
  before: 'your design',
  after: 'the picture',
  beforeAlt: 'your design as a cartoon',
  afterAlt: 'the same view as a realistic picture',
  play: 'play before to after',
  save: 'save the picture',
  saved: (file: string) => `saved. it's in this project's renders folder, as ${file}`,
  saveFailed: "couldn't save it. is there space left on this computer?",
  lookFrom: 'look from',
  sides: { inside: 'from inside', outside: 'from outside' } satisfies Record<Side, string>,
  again: (time: string) => `do it again at ${time}`,
  back: 'back to the room',
  limits: "things look best from the side you photographed them. seen from other sides they're simpler, and glass and chrome look less real.",
  fileName: (room: string, side: Side, time: TimeName) => `${room} reveal, ${side}, ${time}`,
};
