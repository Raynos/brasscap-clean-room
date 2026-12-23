// One page for a save from before the story was: what you would have known.
export function recap(done: (quest: string) => boolean): string[] {
  const out = [
    'You came to Brasscap Mesa after Sam Reddick. A year ago, in Fort Mercy, you owed forty dollars. A preacher had a note: one of you works it off, a dollar a day. You tossed a coin for it, and Sam went.',
    'The night you came, Sam was on the mine train, chained in the cab with one hand on the whistle cord. Long, short, short, long. You got as far as the tender. The train threw you in the river.',
  ];
  if (done('mq04')) out.push('Amos Clay gave you his coat and wrote your name in his book. Dandy Jim shot him over a dollar.');
  if (done('mq05')) out.push("The Deacon kept a book too. Sam's name is in it, and forty dollars, and beside that: sold by. The name is yours.");
  if (done('mq08') && !done('mq12')) out.push('You took the train. The chain in the cab was open, and there was nobody in it.');
  if (done('mq10') && !done('mq12')) out.push('Down in the dark somebody knocks on iron the way Sam used to whistle.');
  if (done('mq12')) out.push('You found Sam at the winch under the mountain, and said it: it came down tails, and you called heads. "I know," Sam said. "I was looking right at it."');
  return out;
}
