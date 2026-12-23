// The spoken script as JSON on stdout, for the voice maker and the clock:
//   npx tsx tools/story/lines.ts [who]
import { lineSecs, SCRIPT } from '../../src/story/script';

const who = process.argv[2];
console.log(JSON.stringify(SCRIPT.filter((l) => !who || l.who === who).map((l) => ({ ...l, secs: lineSecs(l.id) })), null, 1));
