# Status and known issues

A running log of open problems and where each one stands, so nothing is forgotten between sessions. Claude reads this at the start of every session, updates it whenever something changes, and checks it at every wrap up (see `docs/CHANGE_PROCESS.md`). Newest notes first within each item. Closed items move to the bottom.

## Open

### Checks to watch
- 30 Dec: PR 20's last push (3a0d67c, documents only) green on Windows; its Mac check was cancelled with no machine free. The app code is the same as the commit before, green on both.
- 29 Dec 20:10Z: PR 20 (0.37.0, 5aadd6d) green on Windows and Mac. The wrap-up push after it changes documents only.
- 29 Dec 19:50Z: PR 20 (0.37.0, 5f012a0) green on Windows. The first Mac run was cancelled (no machine free); the second found one capital left on Mac only: the paste hint said "⌘V". Fixed to "⌘v" in Add product and Add a sample, with a test that reads both computers' wording. Nothing changes on Windows, so the shared 0.37.0 zip is still right.
- 29 Dec: PR 19 (0.36.0, 5225ee0) green on Windows and Mac, merged into main.
- 29 Dec: PR 19 (0.35.0, d4d1057) green on Windows; on Mac 82 of 83 journey tests passed. The page-jump test asked for a window taller than GitHub's Mac screen. Test-only fix, sent with 0.36.0.
- 29 Dec 17:34Z: PR 19 (0.34.1, 21e3603) green on Windows and Mac. Earlier Mac runs were cancelled because GitHub had no machine free. PR 18 (0.33.2, 3f14ba3) is green on Windows only; both its Mac runs were cancelled the same way, and PR 19 covers the same code.
- 29 Dec: PR 19 (0.34.0) Mac check failed: in a short, 1024-wide window side by side, the 3D buttons wrapped onto two rows. A real layout fault, fixed in 0.34.1 (VIEW-01.8), with that window size added to the test.
- 29 Dec: PR 18 (0.33.0) Windows check failed in the new Centre it journey test only: GitHub's machine added the beam and centred it within 0.6 seconds, which adding a room rightly counts as one undo step (APP-02.5). Test-only fix, with the same short pause the other undo tests use; the app didn't change.
- 17 Dec: PR 14 (024d69a) failed on Windows and Mac in the mirror drag-up test (PLACE-05.6). Cause: GitHub's machines have smaller screens, so the 3D view is narrow and the new Time of day box sits at its top; the test clicked the box instead of the room. Fixed: the box is slimmer when the view is narrow, and the test only clicks where the room shows. Reproduced and fixed locally at a 1024 × 700 window.
- 14 Dec: the VIEW-05.12 journey test (picked cartoon colours) failed once in a full local run and passed in 18 repeats and the next full run. Cause not found yet; watching it on CI.
- 14 Dec: Windows check on PR 11 failed: every Add product / Edit product test ran 4-5x slower on GitHub's Windows machine (software graphics) once the turning cartoon preview arrived in 0.18.0. Fixed by drawing the preview about 20 times a second without antialiasing and releasing it on close; the edit test is back to 7 s from 33 s. Full run green on Windows and Mac (fa29596).
- 14 Dec: on one Windows run (294fc70) the L-shaped room test (ROOM-02.1) waited over 5 s for the room screen to open; the same code passed in 4.3 s on the next run. Watching for slow room-screen opening on CI.
- 14 Dec: one count check in the Add product journeys (j5) failed once in a local run; 20 repeats after that all passed. Not pinned down yet; watching.

- 15 Dec ~05:40Z: **resolved.** Keerthi made the repo public; the checks run again. PR 11 (7544a0b) and PR 12 (5c8a5c1) green on Windows and Mac.
- 14 Dec ~10:30Z: GitHub stopped starting the checks (Windows and Mac) on PR 11: "recent account payments have failed or your spending limit needs to be increased". Fixed 15 Dec by making the repo public.

### Built but not merged
- 31 Dec: 0.46.0 and 0.46.1 (choose which photo box a pasted photo goes in, PROD-01.10, and the same in add many, PROD-05.8), branch claude/project-thread-jblks7, joined with main up to 0.44.0. Its pull request comes right after 0.45.0 (PR 27).
- 31 Dec: 0.43.0 (before and after for room photos, PHOTO-01 and REND-03) and 0.44.0 (clearing things out of a photo, PHOTO-03) share one pull request, from branch claude/project-thread-rm18wj, now joined with 0.40.0 to 0.42.0. Keerthi gets a merge card once GitHub's Windows check passes. 0.45.0 (the deck) follows it.
- 31 Dec: 0.42.0 (cost sheet, budget, Excel file, design options with a favourite; PR 25) merged into main on Keerthi's go-ahead; green on Windows and Mac.
- 31 Dec: 0.41.0 (product list with links, PROD-06, PR 24) merged into main on Keerthi's go-ahead; green on Windows and Mac.
- 31 Dec: 0.40.0 (feng shui and vastu hints, HARM-01, PR 23) merged into main on Keerthi's go-ahead.
- 30 Dec: main is 0.39.1 (reveal!, PR 22 merged).
- 29 Dec 18:45Z: main is 0.36.0 (PR 19 merged on Keerthi's card after a green Windows check; Mac passed later the same evening). PRs 16 to 18 closed. The five old branches (project-thread-8eai7f, 9jl88x, hlywyy, vogjvn, fk1l4g) are still on GitHub: deleting them from Claude's side is refused. They hold nothing main lacks. Keerthi can press the bin icon beside each on GitHub's Branches page.

### Builds waiting for Keerthi to try
- 31 Dec: 0.46.1 (the same photo picking in add many, PROD-05.8). Shared in the all-in-one test version 0.47.1, which is 0.47.0 (L-shaped sofa) plus 0.46.1. All tests pass on Linux; not opened on a real Windows computer yet.
- 31 Dec: 0.46.0 (choose which photo box a pasted photo goes in, PROD-01.10). The shared zip is the first with everything from 0.38.0 to 0.46.0 together (a local merge of the waiting branches). All tests pass on Linux; not opened on a real Windows computer yet.
- 30 Dec: 0.44.0 (clear things out of a room photo). Tried with Keerthi's entry zone and the copy ChatGPT emptied, on a Linux test machine; not opened or timed on a real Windows computer yet. Known: floors and doors behind big furniture come out smudgy when cleared inside plop.; an open door in a photo is still painted over.
- 30 Dec: 0.43.0 (before and after for room photos). Tried on a copy of Keerthi's three entry zone photos on a Linux test machine. Not timed or opened on a real Windows computer yet. Known: an open door in a photo is painted over with its wall; things already in the photo are cleared in 0.44.0. The photos made one door look taller than typed, and plop. offers to change it; Keerthi confirmed on 31 Dec that the typed height is right, so keep it.
- 30 Dec: 0.41.0 (product list with links, PROD-06). The zip shared at 03:25Z includes 0.39.1 (reveal!) but not 0.40.0. Not opened on a real Windows computer yet.
- 30 Dec: 0.40.0 (feng shui and vastu hints with a switch in settings, HARM-01; turn the north arrow by hand). Mockup approved the same day. Keerthi reviews everything together once all features are in. Not opened on a real Windows computer yet.
- 30 Dec: 0.39.0 (the reveal! button, REND-04). Tried on a copy of Keerthi's entry zone on a Linux test machine: about 1.5 to 4 minutes a picture at "good". Not timed or opened on a real Windows computer yet.
- 30 Dec: 0.42.0 (cost sheet, budget, Excel file, design options with a favourite; COST-01 to COST-05, OPT-01), now in main. Keerthi reviews once all features are in. Not opened on a real Windows computer yet, and the Excel file was opened with LibreOffice, not Excel itself.
- 30 Dec: known, from before 0.42.0: at the very smallest window (960 wide) the bar at the top of a room is about 30 pixels too wide.
- 30 Dec: 0.38.0 (type the exchange rate when a project's currency changes, APP-05.3). This is the one to try; it includes 0.37.0. Not opened on a real Windows computer yet.
- 29 Dec: found while checking 0.37.0's screens: the library cards' menu button had been a tiny blank box since 0.34.0 (its style was removed with the old project cards). Fixed in 0.37.0 (APP-11.8) with a test on its size and words.
- 29 Dec: 0.37.0 (everything in lowercase, APP-12), with a list of the main wording in chat for Keerthi to pick out any line that isn't right. It includes 0.36.0, and is in main.
- 29 Dec: 0.36.0 (drag the sides of doors and windows in 3D, OPEN-06; Create room now asks first, ROOM-00.6), in main.
- 29 Dec: 0.35.0 (copy and paste doors and windows, OPEN-05), in main.
- 29 Dec: 0.34.2: Keerthi's report, choosing "Out of the room" for a door scrolled down to a blank space. Cause: the hidden radio buttons inside each option were placed on the whole page instead of in their panel, which made the page taller. Fixed for every option (APP-11.6), with a test that failed before in both places. In main since 0.36.0.
- 29 Dec: 0.34.1 (the crash fix from 0.33.2, and 3D buttons that stay in one row in a small window, which GitHub's Mac check found), PR 19, on top of PR 18, not merged. Replaced by 0.34.2 for trying. Not yet opened on a real Windows computer.
- 29 Dec: 0.34.0 (the clearer room screen: VIEW-06, APP-11, FIN-10), on top of 0.33.0. Replaced by 0.34.1 for trying. In a small window side by side, the Time of day box still covers part of the 3D room, as before.
- 29 Dec: Keerthi's friend: typing new sizes in Edit product crashed the app. Cause: a product too small for its furniture shape fell back to "Box", which picked the furniture shape again, for ever; typing 1200 passes through 1. Fixed in 0.33.2 (PROD-02.11) with tests that failed before.
- 29 Dec: 0.33.0 (columns anywhere, Centre it for beams). On PR 18, on top of 0.32.0, not merged. Four small column changes were listed in chat with it; no answer yet.
- 26 Dec: 0.32.0 (more points from the friend: lamps on the ceiling, solid walls, curtains from fabric, Browse your products). Same branch and PR as 0.31.0 (PR 18). Shared 26 Dec; waiting for Keerthi to try it. Not yet opened on a real Windows computer. Her points 1 and 2 (clearer paint section, buttons and navigation) go through a mockup in another thread first. More of her points are coming.
- 26 Dec: 0.31.0 (Keerthi's friend's first four points: beams anywhere, click a wall to pick it, Take a picture, which way the room faces with glass doors). On top of 0.30.0, not merged (Keerthi: build more first). Take a picture was tested with a pretend camera only; it still needs a try on the Surface's real cameras. More points from the friend to come.
- 26 Dec: 0.29.0 (flowers in vases, PLACE-11) and 0.30.0 (drag the edges of part of a wall in 3D, FIN-05.7), shared as one build. Checked with Keerthi's own vase photos: when a photo's cut-out is messy, the flowers stand on whatever the cartoon's top is, so tidy the cut-out first (✂). Keerthi asked to build more before merging, so PR 16 and this work stay unmerged for now.
- 18 Dec: 0.28.0 (part of a wall FIN-05.4-05.6, one rectangular area per wall; two tiles in one design, checkerboard and border, FIN-04.3-04.5). Waiting for Keerthi to try it. FIN-05.7 (drag the area's edges in 3D) answered yes 26 Dec, built in 0.30.0. Known: wallpaper amounts on a wall that also has an area don't yet leave the area out.
- 18 Dec: Reveal mockup from Keerthi's Entry Zone shared (hand-made after picture from photo IMG_8018). Keerthi, 26 Dec: "looked decent". Replaced by the reveal! mockup of 30 Dec, agreed the same day and built in 0.39.0.
- 18 Dec: 0.27.0 (curtains on windows, doors and archways, FIN-09: single/double, pair/one, quick or typed length, flowing or tied back with a little tie, rods and ends). PR 15 (0.26.0 + 0.27.0) merged 18 Dec ~11:50Z after green Windows and Mac checks (Keerthi's card; the Mac check needed one re-run because no Mac machine started). Waiting for Keerthi to try it.
- 18 Dec: 0.26.0 (wallpaper, tiles and wood on whole walls, floor and ceiling; Add a sample; FIN-03, FIN-04.1/04.2, FIN-03.5). Waiting for Keerthi to try it. Not in it yet: part of a wall (FIN-05), two-tile designs (FIN-04.3), finish costs in the running total. Watch: speed on the Surface when many surfaces have small tiles (one picture per surface, at most 2048 px).
- 17 Dec: 0.25.0 (lights and time of day, LIGHT-01 to 03; finish sheen now visible). Waiting for Keerthi to try it. Watch: speed on the Surface with many lamps (up to 12 really light the room); no shadows yet.
- 17 Dec: Keerthi tried 0.24.0: colour picker changed the wall only once, Use on all walls and No paint seemed not to work, finishes look the same. Cause: the picker was remounted after each pick and lost its listener (the other two buttons worked; checked with screenshots). Fixed in 0.24.1 with a test that failed before the fix. Finishes: sheen comes with lights (step 2). Keerthi likes how the cartoons look now.
- 17 Dec: 0.24.0 (paint walls, floor and ceiling, FIN-01/02; step 1 of Phase 4). Waiting for Keerthi to try it. PR 13 (0.23.0) merged 17 Dec after green checks (Keerthi's card).
- 17 Dec: 0.23.0 (✂ Tidy the cut-out on each Add many row, Keerthi said yes; dotted line on round cartoons fixed, VIEW-05.18). Waiting for Keerthi to try it.
- 15 Dec ~06:00Z: PR 11 (0.18.0 to 0.21.0) and PR 12 (0.22.0) merged into main after green Windows and Mac checks (Keerthi chose to wait for the checks). Keerthi still to try 0.22.0.
- 14 Dec: 0.22.0 (Tidy the cut-out, PROD-02.9/02.10; clean smooth cartoon outlines and product-only colours, VIEW-05.17, Keerthi's ask). PR 12 (merged 15 Dec). Checked with Keerthi's 4 photos: a box round the red vase, jug and blue vase gives a clean cut-out; the carved mirror needs a drag along its frame (plop.'s own guess picks the reflection), and the floor under it then needs a drag to leave it out.
- 17 Dec: **fixed in 0.23.0.** The dotted line was the ink outline folding over small ridges (the seam where front and back meet, seen from the side, and row-to-row depth steps). Outline now pushed out along softened directions and depth smoothed (VIEW-05.18), with a test.
- 14 Dec: small known look issue, seen while checking 0.22.0 and also there before it: the turning cartoon preview sometimes shows a faint dotted dark line down the middle of round photo-shaped products. Not caused by the new smoothing (it shows with smoothing off too). To look into next.
- 14 Dec: 0.18.0 (Add many products, cartoon preview). Keerthi will give feedback after trying it with real product photos. Side photos: Keerthi usually has them, but taken at a slight slant, not straight from the side; the cartoon uses the side outline only to shape the depth within the typed depth, so a slant shows as a slightly off profile. More trials with real photos needed.
- 14 Dec: 0.19.0 (hang things on walls and from the ceiling, PLACE-05). Same PR 11 as 0.18.0, waiting for Keerthi to try it.
- 14 Dec: 0.20.0 (put things on top of other things, PLACE-09). Also on PR 11.
- 14 Dec: 0.17.0 (Mirror, Wall art, Plant, Curtain, Cushion shapes; own categories). PR 10 (0.12.0 to 0.17.0) merged into main, all checks green. Next agreed: bulk add (mockup first), wall and ceiling hanging, stacking. Feng shui / Vastu hints (HARM-01) planned after paint, lighting and Reveal.
- 14 Dec: Keerthi reported "in the way of the door" for a console clear of the door on the plan. Cause: the check used a square in front of the door, the plan draws a quarter circle. Fixed in 0.16.3 (FIT-03.2) on PR 10, with a test.
- 13 Dec: PR 9 (0.10.0 and 0.11.0) merged into main. Keerthi skipped straight to trying 0.12.0.
- 13 Dec: 0.12.0 (fit checks), 0.12.1 (quieter 3D controls) 0.13.0 (cartoon products) and 0.13.1 (new products from the room; Box products get furniture shapes; home photo backgrounds ignored) on PR 10, zips shared. Waiting for Keerthi to try 0.13.1 and pick the merge card.
- 13 Dec: Keerthi said 0.13.0 didn't turn product photos into cartoons. Likely cause, found and fixed in 0.13.1: products left on the default "Box" shape stayed plain blocks, and home photos gave the wall's colour. 0.13.1 gave shapes, but Keerthi's leopard side table (left on Box + Seating, the defaults) became a seating shape. Fixed in 0.14.0: the name's words choose the shape (VIEW-05.13), tested with Keerthi's photo. Waiting to hear back.
- 13 Dec: Keerthi's three-wall entry space: floor drawn as a triangle (fixed 0.15.1), drag walls in the add-a-room plan (0.15.1), open sides (0.16.0, Keerthi chose option 1). All on PR 10.
- 13 Dec: Keerthi agreed cartoons shaped from the photo's outline (VIEW-05.16, mockup approved). 0.15.0 on PR 10. Open question to Keerthi: are side photos usually available? Watch performance with many photo-shaped products on the Surface (about 30k triangles each).
- 13 Dec: 0.14.0 (hand-picked cartoon colours VIEW-05.12, shape from name VIEW-05.13) on PR 10. Waiting for Keerthi's yes/no on VIEW-05.14 (pedestal table, see-through glass) and VIEW-05.15 (cartoon preview in Add product).

### In progress
- 30 Dec: a before and after for every room photo (PHOTO-01.4, REND-03), Keerthi's ask with the reveal! OK. Next, in the "Build the Reveal button" thread: a clickable mockup of marking corners on a photo comes first.

### Found while checking the spec (30 Dec, from reading the code)
- Changing a project's currency said "this project has no prices yet" even when its rooms had priced products, then left them out of the total. **Fixed in 0.38.0** (APP-05.3) with a test.
- A light's notes (cool, bright) don't set its bulb: every new light starts Warm (PROD-01.3).
- Changing a wall's length leaves products where they are instead of keeping their distance from the wall (ROOM-07.2). The fit checks point out anything left outside.
- "Needs power" on a product does nothing yet (SOCK-01.2), and neither does the walkway setting (FIT-02).

### Documents
- 30 Dec: Keerthi was asked about the photos in the mockups on the public GitHub project. Answer: keep them all, the home photo in the first Reveal mockup included ("keep it"), and the project stays public.
- 30 Dec: feature statuses in the spec checked one by one against the app (spec 1.71). 45 are `Done`; 25 stay `Building`, each with a **Still to come** line. The check was missed since the first merge, so every merge from now on includes it.
- 29 Dec: README and How PLOP is built had been missed from 10 to 29 December. Both are up to date and on the wrap-up list.

### Proposed ideas waiting for Keerthi's yes or no
- 29 Dec: answered yes: APP-11.7 (a room's back button says All rooms), built in 0.36.0. Answered the same day: no to an "+ Add" button beside Doors and windows in the left list, no to renaming the Doors and sockets tool, yes to "Create it now, or keep adding?" (built in 0.36.0).
- 29 Dec: answered yes: the clearer room screen mockup (friend's points 1 and 2), `design/mockups/phase4-clearer-room-screen-mockup.html`, with its 12 ready-made paint colours and the bigger turn and ceiling buttons (which reverses VIEW-01.10 of 13 Dec). Built in 0.34.0.
- 29 Dec: answered yes: FIX-01.4 (columns anywhere) and FIX-01.5 (Centre it for beams), built in 0.33.0. ROOM-08.8 (pick a wall by clicking in a finished room): Keerthi answered the same day, no button, clicking a wall should pick it in the Wall list directly. Built as 0.33.1. Asked first on 26 Dec with 0.31.0.
- 18 Dec: answered yes to all: flowers in vases (Keerthi's ask, PLACE-11 Planned after curtains). Was asked: PLACE-11.2 to 11.5 (Flowers section with kinds, sizes, colours; cartoon-drawn; which products count as vases; no price).
- 18 Dec: answered: step 3 mockup OK to build; yes to FIN-09.5 to 09.9 (lengths as quick buttons plus exact typed, rod +15 cm, fabric ×2, double layer, keep the free-standing Curtain shape); Add a sample = Add product for samples. New ask in Keerthi's words: curtains look flowy and gathered, with a little tie for tied back (FIN-09.10). Curtains build next (0.27.0).
- 17 Dec: Keerthi asked for curtains (fabric sample, hang on windows/doors/archways/entryways, change length, rods and decorative rod ends, tied back or flowing). In the spec as FIN-09, planned for step 3. Open questions for the step 3 mockup: how the length is chosen, one rod carrying two curtains, and how it fits with today's Curtain shape.
- 17 Dec: answered yes: two products in one design (FIN-04.3, checkerboard or border). Planned for step 3.
- 17 Dec: answered yes ("ok lets do it"): a Tidy the cut-out button on each Add many row, built in 0.23.0.
- 14 Dec: a Tidy the cut-out button on each Add many row (PROD-02.9.1). Asked in chat; not built until Keerthi answers.
- 14 Dec: answered: Add many products OK to build (feedback after real use), side photos usually there (at a slant), cartoon preview yes. All in 0.18.0.
- 29 Dec: answered yes to all three: ROOM-00.5, ROOM-02.2, ROOM-03.5 (from 0.6.0) stay as they work today.

### Opening splash reported missing in 0.5.0
- 11 Dec: the code has not changed since 0.1.1, and the splash plays in the built app and in the APP-08.4 test. The likely cause is Windows "Animation effects" being off (plop. then fades only, as agreed) or the splash being brief. Asked Keerthi whether the letters bounced or just faded. Waiting.
- 12 Dec: 0.9.1 slows the whole opening to about 2.5 s and the splash now lasts 0.5 s, so it should be much easier to see. Keerthi can also replay it by clicking the wordmark on Home.

## Closed

### Mac check on PR 16 (closed 26 Dec 2026)
- 18 Dec: PR 16 (0.28.0) Mac check failed in the new part-of-a-wall journey test: it pressed Ctrl+Z to undo, which is Cmd+Z on a Mac. Test-only fix (3fa626f, same either-key shortcut as the other tests). Windows green on 3fa626f; the Mac check was cancelled with no machine and has been re-run. It has since passed: PR 16 (093dc8c) is green on Windows and Mac.

### Facing wall control overlapped Show ceiling
- 13 Dec: fixed in 0.12.1, where Keerthi asked for both to become small buttons in the 3D view's corner.

### Ideas from 0.10.0 and 0.11.0 (closed 13 Dec 2026)
- 13 Dec: Keerthi said yes to all three: categories Beds, Decor and Other (PROD-01.7), skipping the photos step (PROD-01.6), and the Delete key removing a product (PLACE-02.4).

### Windows check failed on PR 8 (closed 12 Dec 2026)
- 12 Dec: one test caught a real but tiny timing gap. If plop. was closed at the very moment a room was being moved to the Recycle Bin, it might not wait for the move to finish. Fixed so closing always waits; a new test proves it.

### Rounder boop on main buttons (closed 12 Dec 2026)
- 12 Dec: Keerthi said yes to APP-10.7 ("i like the rounder boop noise for the tomato buttons"). Spec 1.21.

### Proposed ideas from 0.7.0 (closed 12 Dec 2026)
- 12 Dec: Keerthi agreed all three: ceiling cut away from above (VIEW-01.7), stacked preview in Add a room (VIEW-01.8), and Pack project moving into the products phase (PROJ-05.1).

### Mac checks on GitHub (closed 12 Dec 2026)
- 12 Dec: PR 7 is the first time GitHub's Mac machine actually ran our tests. It found three test problems: two tests pressed Ctrl for undo/redo where a Mac uses Cmd, and the 3D tests used a software graphics setting that does not work on a Mac. Fixed in PR 7; the Mac checks now pass, as do the Windows ones. The app itself needed no change.
- 10 Dec to 11 Dec: every Mac check was cancelled by GitHub before it started (no Mac machine free), so nothing was tested on a Mac. PRs 3 to 6 were merged on the Windows result with Keerthi's OK each time (decision 21).
