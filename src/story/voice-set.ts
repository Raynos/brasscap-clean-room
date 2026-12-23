const SETS = {
  /** Apache 2.0: free for any use. It asks that machine speech be called that. */
  voxcpm2: { dir: 'voice', credit: 'Voices are machine-made, from written descriptions, with VoxCPM2 by OpenBMB.' },
  /** Not in this repo: see docs/v3/build/licences.md first. */
  drama3: { dir: 'voice-drama3', credit: 'Voices are machine-made, from written descriptions. Built with Fish Audio.' },
  none: { dir: '', credit: '' },
} as const;

/** THE SWITCH: whose voices the game has. */
const SET: keyof typeof SETS = 'voxcpm2';

export const VOICE_SET = SETS[SET];
