const SETS = {
  /**
   * Both, in one folder: each person speaks through one of them (`fish` in tools/voice/cast.json). Fish Audio's licence
   * asks for its three words where the credits are; VoxCPM2's asks that machine speech be called that.
   */
  both: { dir: 'voice', credit: 'Voices are machine-made, from written descriptions. Built with Fish Audio. Some with VoxCPM2 by OpenBMB.' },
  /** Apache 2.0: free for any use. */
  voxcpm2: { dir: 'voice', credit: 'Voices are machine-made, from written descriptions, with VoxCPM2 by OpenBMB.' },
  none: { dir: '', credit: '' },
} as const;

/** THE SWITCH: whose voices the game has. */
const SET: keyof typeof SETS = 'both';

export const VOICE_SET = SETS[SET];
