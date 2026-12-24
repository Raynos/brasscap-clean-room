// One decoder for each rate, used again and again. The recorded music is decoded a few seconds at a time, and a context
// made for each piece was never let go by the browser: some fifteen a minute, for as long as the game was played.
const kept = new Map<string, OfflineAudioContext>();

export function decoder(ch: number, rate: number): OfflineAudioContext {
  const k = `${ch} ${rate}`;
  let c = kept.get(k);
  if (!c) kept.set(k, (c = new OfflineAudioContext(ch, 1, rate)));
  return c;
}
