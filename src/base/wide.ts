// @ts-nocheck
import { renderGroup, uniform } from 'three/tsl';

/**
 * A number every shader reads and that is the same for all of them in one drawing pass (the air, the light, the
 * clock). Three keeps a number with the thing drawn unless told otherwise: every wall and barrel had its own copy
 * of the time of day, compared and sent again for each of 500 things a frame. These are sent once a pass.
 */
export const wide: typeof uniform = ((value) => uniform(value).setGroup(renderGroup)) as typeof uniform;
