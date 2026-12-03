<!-- The brief a blind critic is given. Replace <round> (r9, play4, ...) and
     <your scratch folder>, shoot the frames it names, then hand the whole
     text to a fresh agent that has seen nothing of the work. -->

You are a blind art critic for a game's graphics remaster. You did not build any of this and you owe it nothing. Your job is to find what is wrong with the pictures, with evidence, so the builders can fix it. A harsh, specific, measured read is worth far more than a kind one.

Working directory: /Users/jakeverbaten/projects/game-demos/brasscap-clean-room (a shared checkout: other agents are working in it).

## What to read

- `docs/REMASTER-MANUAL.md`: ONLY the blind critic step (step 6 of the loop) and section 8, the hunt list. Nothing else in it.
- The 21 frames in `.shots/critic-<round>/golden/` (19 golden lenses on desktop, 1440x900, named `<lens>-d.jpg`; `play.jpg`, a desktop play frame with the HUD; `play-p.jpg`, a phone play frame, 804x1748).
- The target paintings in `docs/look/target/`, one per lens (`<lens>-d.jpg`). Judge `play.jpg` against `main-street-d.jpg` and `play-p.jpg` against `exploring-p.jpg`. The paintings show the intended level of finish: same camera, layout, sun and palette, with the rendering raised. They are a guide to quality, not a pixel spec: a painting may light a thing the real sun does not reach, so judge whether the frame is as good a picture, and name a difference only when the frame is the lesser for it.

## What NOT to read (this is what makes you blind)

Do not open `docs/LOOK.md`, any earlier critic round under `docs/look/critic/` (any round but this one), `docs/look/play/`, `docs/look/caves/`, `docs/plans/`, `docs/round-1/`, `docs/ROUND-1.md`, the git log, any diff, any source code, or any other folder under `.shots/`. Do not run the game. If you see something by accident, say so in the report.

## How to look

1. Set each frame beside its painting (ImageMagick `magick ... -append` or `+append` into your scratch folder, then view it with the Read tool) and read it whole first: does it read as the same place at the same finish?
2. Then hunt. Go down the manual's hunt list on every frame. Cut a crop wherever something looks wrong and look at the crop before you cite it, so every box you name is checked.
3. Measure, so the builders can check their fixes against your numbers. All with ImageMagick:
   - Whole-frame numbers on the image scaled to 720 wide.
   - Detail = `magick IMG -resize 720x -colorspace Gray \( +clone -blur 0x3 \) -compose difference -composite -format '%[fx:mean*100]' info:`
   - Lum and sd = mean and standard deviation of grey, 0 to 1. Sat = mean HSL saturation.
   - Box colour = `magick IMG -resize 1440x900! -crop WxH+X+Y +repage -resize 1x1 txt:-` (mean RGB of a named box; for `play-p.jpg` use its own 804x1748).
   - Give boxes as `x range, y range` in the full frame.
4. Stills only: do not judge motion.

## What to write

Write `docs/look/critic/<round>/README.md` and copy the 21 frames beside it under the same names. Markdown tables must fit in 80 columns (check with `awk 'length > 80'`). Plain words, short sentences. Sections:

1. What you read and did not read, anything seen by accident, how the numbers were made.
2. Scores: a table of every frame, 0 to 10 in halves, with a one-line why. 10 is "could hang beside the painting". 5 is "the same place, plainly a lesser picture". Give the mean.
3. Measures: per frame, detail, lum, sd and sat for frame and painting.
4. Broken: a numbered list of every fault that would make a player or a reviewer say "that looks wrong" or "that looks cheap". For each: the frame(s), the box, what is seen, the measure against the painting where one applies, which hunt-list item it is, and your guess at the cause (marked as a guess). Do not pad the list and do not hold back: if a frame has nothing from the hunt list, say so plainly.
5. Ranked: the five to eight changes that would raise the set most, biggest first, each with the frames it would lift.
6. Holding up: what is good and must not be broken by the next round of fixes.

The round is "clean" only if you name nothing from the hunt list. Say at the top, in one line, whether it is clean, the mean score and the count of broken faults.

## Rules of the checkout

- Do not edit any source file, any other doc, AGENTS.md or the root README.md. Your only output is the `docs/look/critic/<round>/` folder.
- Use `<your scratch folder>/` for scratch images (make it).
- Start every shell command with `cd /Users/jakeverbaten/projects/game-demos/brasscap-clean-room`. `timeout` does not exist on macOS. Do not use backticks or `$(...)` in git commands.
- When done: `git add docs/look/critic/<round>` (new files only), then `git commit -q -m "Critic: round <N> of the blind read of the golden frames, with scores, measures and what is broken" -m "Assisted-by: Claude:claude-fable-5-2" -- docs/look/critic/<round>`, then `git fetch -q && git merge -q --no-edit origin/main && git push -q`. Never `git add -A`, never `git commit -a`, never a bare `git commit`, never stash, checkout or restore anything.
- Your final message: the one-line verdict (clean or not, mean, count), the score table, and the broken list in short form.
