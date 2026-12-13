# Status and known issues

A running log of open problems and where each one stands, so nothing is forgotten between sessions. Claude reads this at the start of every session, updates it whenever something changes, and checks it at every wrap up (see `docs/CHANGE_PROCESS.md`). Newest notes first within each item. Closed items move to the bottom.

## Open

### Builds waiting for Keerthi to try
- 13 Dec: 0.10.0 (library and Add product) and 0.11.0 (products in the room) were shared on 12 Dec. Both are on PR 9; checks pass on Windows and Mac. The merge card is waiting for Keerthi.

### Proposed ideas waiting for Keerthi's yes or no
- 12 Dec: PROD-01.7 (categories Beds, Decor, Other), PROD-01.6 (photos step can be skipped), PLACE-02.4 (Delete key removes a product), from 0.10.0 and 0.11.0.
- 11 Dec: ROOM-00.5, ROOM-02.2, ROOM-03.5 (from 0.6.0), no answer yet.

### Opening splash reported missing in 0.5.0
- 11 Dec: the code has not changed since 0.1.1, and the splash plays in the built app and in the APP-08.4 test. The likely cause is Windows "Animation effects" being off (plop. then fades only, as agreed) or the splash being brief. Asked Keerthi whether the letters bounced or just faded. Waiting.
- 12 Dec: 0.9.1 slows the whole opening to about 2.5 s and the splash now lasts 0.5 s, so it should be much easier to see. Keerthi can also replay it by clicking the wordmark on Home.

## Closed

### Windows check failed on PR 8 (closed 12 Dec 2026)
- 12 Dec: one test caught a real but tiny timing gap. If plop. was closed at the very moment a room was being moved to the Recycle Bin, it might not wait for the move to finish. Fixed so closing always waits; a new test proves it.

### Rounder boop on main buttons (closed 12 Dec 2026)
- 12 Dec: Keerthi said yes to APP-10.7 ("i like the rounder boop noise for the tomato buttons"). Spec 1.21.

### Proposed ideas from 0.7.0 (closed 12 Dec 2026)
- 12 Dec: Keerthi agreed all three: ceiling cut away from above (VIEW-01.7), stacked preview in Add a room (VIEW-01.8), and Pack project moving into the products phase (PROJ-05.1).

### Mac checks on GitHub (closed 12 Dec 2026)
- 12 Dec: PR 7 is the first time GitHub's Mac machine actually ran our tests. It found three test problems: two tests pressed Ctrl for undo/redo where a Mac uses Cmd, and the 3D tests used a software graphics setting that does not work on a Mac. Fixed in PR 7; the Mac checks now pass, as do the Windows ones. The app itself needed no change.
- 10 Dec to 11 Dec: every Mac check was cancelled by GitHub before it started (no Mac machine free), so nothing was tested on a Mac. PRs 3 to 6 were merged on the Windows result with Keerthi's OK each time (decision 21).
