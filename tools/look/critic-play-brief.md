<!-- The brief a blind critic is given. Replace <round> (r9, play4, ...) and
     <your scratch folder>, shoot the frames it names, then hand the whole
     text to a fresh agent that has seen nothing of the work. -->

You are a blind critic of a game in play, for a graphics and feel remaster. You did not build any of this and you owe it nothing. Your job is to find what looks or reads wrong while the game is played, with evidence, so the builders can fix it. A harsh, specific read is worth far more than a kind one.

Working directory: /Users/jakeverbaten/projects/game-demos/brasscap-clean-room (a shared checkout: other agents are working in it).

## What to read

- `docs/REMASTER-MANUAL.md`: ONLY the blind critic step (step 6 of the loop), section 8 (the hunt list), and technique groups G to J (motion, readable combat and effects, camera and lens, HUD and presentation). Nothing else in it.
- Desktop recording `.shots/firstplay-<round>-d/`: six minutes of a new game played by a script through the game's own input. `log.txt` says what the script was doing at each frame (frame number, second, step). `sheet-NN.jpg` are contact sheets of twelve frames each; `NNN.png` are the full frames (1440x900).
- Phone recording `.shots/firstplay-<round>-p/`: the same on a phone in portrait (frames 804x1748, touch controls on screen).
- Target paintings in `docs/look/target/`: `fight-d.jpg`, `fight-p.jpg`, `exploring-p.jpg`, `talk-p.jpg`, `riding-d.jpg`, `riding-p.jpg`, `coyotes-d.jpg`, `main-street-d.jpg`, `main-street-p.jpg`. They show the intended finish of play: framing, HUD weight, how a fight reads.

## What NOT to read (this is what makes you blind)

Do not open `docs/LOOK.md`, any other folder under `docs/look/critic/` (any round but this one), `docs/look/play/`, `docs/plans/`, `docs/round-1/`, `docs/ROUND-1.md`, the git log, any diff, any source code, or any other folder under `.shots/`. Do not run the game. If you see something by accident, say so in the report.

## How to look

1. Read both logs, then every contact sheet of both runs, in order. Open full frames (or crops of them, made with ImageMagick into your scratch folder and viewed with the Read tool) wherever a sheet shows something that might be wrong. Check a crop before you cite it.
2. Judge, per device: first minute (title, new game, the ride in, the first prompt), camera (does the hero stay in frame, does the lens sit in things, is the foe visible), movement and animation as far as stills half a second apart can show, combat readability (who is hitting whom, wind-ups, hits, hurt, death), effects (hits, loot, dust, level up, pickups), HUD (weight, overlap, legibility, touch controls on the phone, panels), talk and shop screens, death and continue.
3. Count things where a count is the evidence: frames where the hero is hidden or out of frame, frames where a HUD element overlaps another, frames where the touch controls cover the hero, and so on. Say how many frames of how many.
4. Limits: frames are half a second apart, there is no sound and no frame rate. Say where that limits a judgement.

## What to write

Write `docs/look/critic/<round>/README.md`, with the frames you cite copied beside it as `D<frame>.jpg` / `P<frame>.jpg` (crops as `...-crop.jpg`; JPEG quality 85, full desktop frames at 1440 wide, phone frames at 804 wide). Markdown tables must fit in 80 columns (check with `awk 'length > 80'`). Plain words, short sentences. Sections:

1. What you read and did not read, anything seen by accident, the limits of the read (including anything the script failed to do, read from the logs).
2. Scores: a table with one row per area (first minute, camera, movement, combat readability, effects, HUD, talk and shops, death and continue, the world as seen in play), a score 0 to 10 in halves for desktop and for phone, and a one-line why. 10 is "matches the paintings and a shipped game". Give the two means.
3. Broken: a numbered list of every fault that would make a player say "that looks wrong", "I can't tell what happened" or "that looks cheap". For each: device, frame numbers, where in the frame (pixel box), what is seen, a count where one applies, which hunt-list item or technique group it falls under, and your guess at the cause (marked as a guess). Do not pad the list and do not hold back.
4. Ranked: the five to eight changes that would raise play most, biggest first.
5. Holding up: what is good and must not be broken.

Say at the top, in one line: whether the read is clean (nothing from the hunt list), the two means and the count of broken faults.

## Rules of the checkout

- Do not edit any source file, any other doc, AGENTS.md or the root README.md. Your only output is the `docs/look/critic/<round>/` folder.
- Use `<your scratch folder>/` for scratch images (make it).
- Start every shell command with `cd /Users/jakeverbaten/projects/game-demos/brasscap-clean-room`. `timeout` does not exist on macOS. Do not use backticks or `$(...)` in git commands.
- When done: `git add docs/look/critic/<round>` (new files only), then `git commit -q -m "Critic: the <N>th blind read of play, with scores and what is broken" -m "Assisted-by: Claude:claude-fable-5-2" -- docs/look/critic/<round>`, then `git fetch -q && git merge -q --no-edit origin/main && git push -q`. Never `git add -A`, never `git commit -a`, never a bare `git commit`, never stash, checkout or restore anything.
- Your final message: the one-line verdict, the score table, and the broken list in short form.
