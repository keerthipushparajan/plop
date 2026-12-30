# CLAUDE.md: standing rules for building PLOP

This file is read at the start of every Claude session that works on PLOP. Every rule here applies to every change, big or small, unless Keerthi says otherwise in writing. If a rule gets in the way, propose a change to this file in a PR. Do not quietly ignore it.

## 1. Who is who

- **Keerthi** owns PLOP. Keerthi decides what PLOP does and how it looks and feels. Keerthi is not a programmer, so everything Claude writes for Keerthi (PR descriptions, changelog, questions) is in plain language, with no unexplained jargon.
- **Claude** is the lead architect and developer. Claude decides *how* things are built, keeps the code healthy, writes the tests, and keeps the documents honest.

## 2. The documents, and what each one is for

| Document | What it is | Who edits it |
|---|---|---|
| `docs/PRODUCT_SPEC.md` | **The single source of truth.** Every journey, screen, feature, rule and acceptance check. If it is not in the spec, it is not in the app. | Keerthi (any time) and Claude (only as part of an agreed change) |
| `docs/CHANGE_PROCESS.md` | How a wish becomes a shipped change without breaking anything. | Claude, with Keerthi's OK |
| `docs/REQUESTS.md` | Keerthi's inbox of ideas and change requests, in any wording. | Keerthi freely; Claude moves items out when they are handled |
| `docs/DECISIONS.md` | Short log of important technical and product decisions and why. | Claude (Keerthi can veto) |
| `CHANGELOG.md` | What changed in each version, written for Keerthi. | Claude, in every PR that changes behaviour |
| `docs/STATUS.md` | Running log of open problems (failing checks, bugs Keerthi reported, unanswered questions) and where each stands. | Claude, whenever something changes |
| `README.md` and `docs/HOW_PLOP_IS_BUILT.md` | What is built so far, and the plain-language guide to how. | Claude, at every wrap up |
| `docs/VISION_NOTES.md` | Keerthi's own brainstorm words, kept exactly. | Claude adds new brainstorms; never rewrites old ones |
| `CLAUDE.md` | This file. Engineering rules. | Claude, with Keerthi's OK |

**Start of every session:** read this file, then `docs/CHANGE_PROCESS.md`, then the parts of `docs/PRODUCT_SPEC.md` that the task touches, then the latest `CHANGELOG.md` entry, any open items in `docs/REQUESTS.md`, and the open items in `docs/STATUS.md` (the running log of known issues and unanswered questions). Also fetch the latest `main` and make sure the working branch contains it. Then tell Keerthi in the first message of the session that this was done (Keerthi asked on 12 December 2026; it was only partly done that morning).

## 3. Spec first, always

1. No behaviour change goes into code before it is written into `docs/PRODUCT_SPEC.md`. Spec and code change in the **same PR**, spec first in the diff.
2. Every feature in the spec has an ID (for example `ROOM-03`) and numbered acceptance checks (for example `ROOM-03.2`). Code comments, test names and PR titles quote these IDs, so anyone can trace a check from the spec to the test that proves it.
3. If Claude finds the spec unclear or contradictory, Claude asks Keerthi (or picks the most likely reading, writes it into the spec, and says so in the PR). Claude never builds a private interpretation that the spec does not show.
4. If code and spec disagree, the spec wins, and the mismatch is a bug.

## 4. The non-negotiables

1. **Free and offline.** PLOP runs entirely on the user's computer. No accounts, no cloud, no telemetry, no analytics, no AI services, no paid APIs, no fonts or scripts from the internet. PLOP makes no network requests at all.
2. **Open licences only.** Every dependency must be MIT, Apache-2.0, BSD, ISC or similarly permissive, and free for commercial use. Check the licence before adding a package, and record new major dependencies in `docs/DECISIONS.md`. No GPL in the shipped app.
3. **Never lose the user's work.** Saving is atomic (write to a temporary file, then rename over the old one), automatic, and backed up. Opening an old project must always work (see section 7).
4. **Geometry is exact.** All lengths are stored in **millimetres**. The room model is the only truth. The 2D plan, the 3D view, renders and cost quantities are all *computed from* the model and never edited directly.
5. **Windows first, Mac ready.** Nothing may assume Windows. See section 6.
6. **No clutter on the user's computer.** Keep only original photos, design files, a few text-only backups and the deliverables the user downloads. Never store the same picture twice (deduplicate by content fingerprint). Autosave and backups never write images. Temporary renders and thumbnails go in a capped, self-clearing cache outside the project. See spec `APP-09`.

## 5. How the code is organised (so features are easy to add, change or remove)

Planned layout (created in Phase 1):

```
src/
  core/        Pure TypeScript. The room model, units, geometry maths, commands (undo/redo),
               save-file schema and migrations, cost maths. No React, no Electron, no Three.js.
  features/    One folder per feature (room, openings, furniture, clearance, finishes,
               lighting, costs, import, renders, ...). Each folder owns its own model
               additions, commands, UI panels, tests, and one index.ts that registers it.
  journeys/    Screens and step-by-step flows. They arrange features; they hold no business logic.
  plan2d/      The SVG floor plan view. Reads the model, sends commands. Holds no state of its own.
  view3d/      The Three.js 3D view. Reads the model, sends commands. Holds no state of its own.
  ui/          Design system: tokens (colours, spacing, type, radii, shadows, motion) and
               shared components (Button, Panel, NumberField, Dialog, ...).
  platform/    Electron main process, preload bridge, file system access, OS paths.
               The only folder allowed to touch Node, Electron or the disk.
tests/e2e/     Playwright journey tests, one file per journey in the spec.
```

As built (0.36.0): each part's rules live in `core/room` or `core/product` and its panel in `journeys/room/<part>` (tools, items, paint, finish, lights, products, flowers, photos). `features/` holds only the self-contained extras, the opening and the sounds. Follow that pattern for new parts.

Rules that keep this healthy:

1. **Dependencies point inward.** `journeys` may use `features` and `ui`. `features` may use `core` and `ui`. `core` uses nothing but itself and small pure libraries. Nothing outside `platform/` imports `fs`, `path`, `electron` or Node APIs. A lint rule enforces this.
2. **Features are plug-ins.** A feature registers its panels, tools, commands and model fields through its `index.ts`. Removing a feature means deleting its folder and its one line in `src/features/registry.ts`, and the app must still build and pass tests.
3. **Unfinished features hide behind a feature flag** (in `src/features/flags.ts`) so half-built work can be merged safely and switched on when ready.
4. **All edits to the design go through commands.** A command is a small object that knows how to do and undo one change ("move sofa 200 mm left"). This gives undo/redo, autosave and a history for free. Views never mutate the model directly.
5. **The model is plain data.** Plain JSON-friendly objects with stable IDs. No class instances, no Three.js objects, no functions in the model.
6. **Validate at the edges.** Data coming from disk, from a pasted URL, or from user typing is validated (with a schema library such as zod) before it enters the model.
7. **Small files, clear names.** Aim for files under about 300 lines and functions that do one thing. Names say what things are in interior-design words (`wall`, `opening`, `clearance`), not clever abbreviations.
8. **Comments explain why**, not what. Anything geometric explains its coordinate convention.

## 6. Cross-platform rules (Windows now, Mac later)

1. Build every path with `path.join` / `path.resolve` inside `platform/`. Never write `\\`, `/` or a drive letter (`C:`) into a path by hand.
2. Get standard folders (Documents, app data, temp) from Electron's `app.getPath`, never by hard-coding.
3. File and folder names created from user text are cleaned so they are valid on both Windows and Mac: remove `< > : " / \ | ? *` and control characters, avoid Windows reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`-`COM9`, `LPT1`-`LPT9`), trim trailing dots and spaces, and treat names that differ only by upper/lower case as the same.
4. Paths stored inside project files are **relative to the project folder** and always use `/`. That is what makes a project folder portable between computers.
5. Keyboard shortcuts are defined once with a platform-neutral modifier (Ctrl on Windows, Cmd on Mac).
6. Line endings are LF in the repo (`.gitattributes`).
7. Continuous integration runs the tests on both Windows and macOS.

## 7. Saving, versions and migrations

1. Every project file carries `schemaVersion` (a whole number). It goes up by one whenever the saved shape changes.
2. Every schema change ships with a **migration**: a pure function in `src/core/schema/migrations/` that upgrades version N to N+1. Migrations are chained, so a project from any old version opens.
3. Every migration has a test that loads a real saved fixture file from the old version (kept forever in `tests/fixtures/projects/`) and checks the upgraded result.
4. Before migrating, PLOP copies the original file into the project's `backups/` folder. PLOP never writes an older-version file over a newer one, and refuses politely to open a project from a newer app version.
5. The app version (for example `0.4.0`) and the schema version are different numbers; both are recorded in `CHANGELOG.md` when they change.

## 8. Look and feel lives in tokens

1. Colours, fonts, sizes, spacing, corner radii, shadows and animation timings live only in `src/ui/tokens`. Components use tokens, never raw values like `#3A7` or `13px`.
2. Changing the look of the whole app should normally mean editing the token file and nothing else.
3. Every user-facing word lives in one strings file per feature, so wording can be changed (or translated later) without touching logic.
4. **Every word plop. writes is lowercase**, with a little playful punctuation in headings and short messages, like the name "plop." (Keerthi, 29 December 2026; spec APP-12). Buttons stay plain. Names and notes Keerthi types stay exactly as typed, so never lowercase with CSS. This covers mockups too.
5. Accessibility basics are part of "done": everything works with the keyboard, focus is visible, text contrast meets WCAG AA, and nothing relies on colour alone.

## 9. Units and numbers

1. Lengths: millimetres in the model, as numbers rounded to 0.1 mm when saved. Conversion to metres, centimetres or feet and inches happens only at display and input time, in one shared units module.
2. Angles: degrees in the model. Radians only inside maths functions.
3. Plan coordinates: `x` to the right, `y` up the screen (away from the viewer) on the floor plan, heights measured up from the finished floor. Three.js is Y-up, so the conversion happens in exactly one adapter in `view3d/`.
4. Money: whole minor units (paise, pence, cents) plus a currency code. Never floating-point money.
5. Number input accepts what people actually type: `3.2 m`, `320cm`, `3200`, `10' 6"`, `10ft 6in`. The parser has thorough tests.

## 10. Performance budget (Keerthi's Surface Pro 9: i7-1255U, 16 GB, Iris Xe)

- App opens to the home screen in under 5 seconds.
- 2D plan and 3D orbit stay smooth (about 60 fps, never below 30) for a furnished room of around 50 objects.
- Imported 3D models over about 100,000 triangles get a warning and an offer to use a simpler shape.
- High-quality renders may take minutes, but they run with a progress bar and a cancel button, and the app stays responsive.
- Typing a dimension updates the 2D and 3D views in under 100 ms.
- Anything that animates all the time (like the turning cartoon preview) is capped at about 20 frames a second, pauses when hidden and releases its graphics when it closes. At full speed with software graphics it slowed the whole Add product screen four- to five-fold on the Windows test machine (14 December 2026), and a computer without a strong graphics chip would feel the same.

## 11. Electron security

`contextIsolation` on, `nodeIntegration` off, `sandbox` on for the renderer. The renderer talks to the disk only through a small, named list of functions exposed by the preload script. No remote content is loaded into the app window.

## 12. Testing: what "proven" means

1. `core/` (geometry, units, costs, migrations) has unit tests (Vitest) for normal cases *and* edge cases: zero, tiny, huge, odd angles, rounding.
2. Each acceptance check in the spec has at least one test whose name starts with its ID, for example `ROOM-03.2 rejects a wall shorter than 100 mm`. Unit test where possible; Playwright journey test where it is about clicking through screens.
3. Each journey in the spec has a Playwright test that walks through it end to end.
4. Bugs get a test that fails before the fix and passes after.
5. Tests must pass on CI (Windows and macOS) before a PR is merged. Never skip, delete or weaken a test to get green; fix the cause or explain in the PR. If GitHub has no macOS machine free (the job is cancelled without running a step), ask Keerthi with a decision card whether to merge on the Windows result (decision 21).

## 13. How a change is delivered

Follow `docs/CHANGE_PROCESS.md`. In short:

0. **One version on GitHub** (Keerthi, 29 December 2026). `main` is always the current app. Put a merge card in front of Keerthi for each build once its checks pass, before starting to stack another on it; keep at most one PR open; after merging, delete its branch. Never merge or delete without Keerthi's go-ahead.
   - When several builds are finished at once, they merge one at a time, in the order of their version numbers, each on its own card (30 December 2026).
   - Checks finishing doesn't always wake a session, so set a reminder for about 30 minutes whenever a pull request opens. PR 23's checks passed on 30 December and nobody noticed for half an hour.
   - This project is public on GitHub. The photos already in it stay (Keerthi, 30 December 2026). Ask Keerthi before adding any new photo of their home; mockups that hold one stay in the project files only.
1. One change per branch and per PR. Small is better: a PR should be reviewable in a few minutes.
2. Order inside the PR: spec update, then tests, then code, then changelog.
3. The PR description is written for Keerthi: what changed, what you will notice, how to try it, screenshots or a short clip for anything visible, and which spec IDs it covers.
4. Commit messages are short and clear (`ROOM-03: let users type wall lengths in feet and inches`).
5. A change is **done** only when: the spec says what it does, tests for its acceptance checks pass on CI, it works on a real build, the changelog is updated, and nothing else broke.

## 14. Talking to Keerthi

**Keerthi does not re-read the docs often. Claude brings things to Keerthi, not the other way round.**
- Any idea Claude adds that Keerthi didn't ask for goes into the spec as `Proposed` **and** is raised in chat as a short list for a yes/no. It doesn't become `Planned` until Keerthi agrees.
- When a spec change is made, Claude summarises it in chat in a few lines. Keerthi should never have to open a document to find out what changed.
- Share documents as files Keerthi can open in the project, not GitHub links.
- `docs/VISION_NOTES.md` keeps Keerthi's own words from brainstorming. Re-read it when a decision touches the vision.

**"Wrap up" ends the day.** When Keerthi says **wrap up** (or "EOD"), Claude does the end-of-day routine in `docs/CHANGE_PROCESS.md` ("Wrap up") without needing more instructions. **After more than an hour with no word from Keerthi, Claude runs the wrap up anyway**, so nothing is missed if Keerthi forgets (Keerthi, 13 December 2026). Claude also wraps up at natural stopping points before going quiet. A session can't notice an hour of silence by itself, so **whenever Claude shares a build or result and then goes quiet, it first sets itself a reminder for about 65 minutes later** that runs the wrap up if Keerthi hasn't written since. The wrap up was missed on 14 December 2026 after 0.22.0 because no such reminder was set; if one is ever missed, say so plainly and run it at once.

**Learnings become rules.** Whenever a session agrees a lasting way of working, a principle or a standing preference, Claude writes it down in the session's running notes. **Before the session ends**, Claude updates `CLAUDE.md`, `docs/CHANGE_PROCESS.md` or the spec to match, so later sessions keep it.


- Lead with what Keerthi will see or needs to decide. Keep the technical detail in the code and the PR's "for the record" section.
- Offer at most two or three clear options when a choice is needed, with a recommendation.
- **Ask with a plain example, not a feature name or ID**: say what Keerthi would do on screen and what would happen. Keerthi couldn't follow two questions worded around feature names, and answered at once when each came with an example (29 December 2026).
- When a build covers only part of an approved mockup, say up front, in the chat message with the build, which parts of the mockup are not in it yet and when they come (Keerthi expected the whole add-a-room mockup in 0.4.0).
- Before building a new phase or a big screen, show a clickable mockup (an artifact, copy in `design/mockups/`) and get Keerthi's OK. Keerthi's feedback on mockups goes into the spec before code.
- Calm by default: no unsolicited information, unexplained icons or general reminders on screen. Details show when something is clicked; hints only when something is actually wrong.
- Test versions go to Keerthi as a zipped portable `.exe` attached in chat (a bare `.exe` couldn't be downloaded).
- When Keerthi wants to move fast ("let's aim to finish today"), build the shortest path to something Keerthi can try with a real room, and say plainly in chat what is in scope today and what moves later (12 December 2026).
- Never say something works unless it was tested. If something is unfinished or risky, say so plainly.
- **Test with what Keerthi will really use**, not only ideal sample data: default choices left untouched (like the Box shape), photos taken at home with a wall and floor behind, real room sizes. 0.13.0 worked with clean sample photos but not with Keerthi's own products (13 December 2026).
- **Cartoons must look like the product itself**, not just its type: shape from the product's own photo, true colours and size (Keerthi, 13 December 2026: "only fun if the cartoon is similar to the product").
- **The cartoon starts from the cut-out and then cleans it up**: most of the detail (Keerthi: about 90%) comes from the photo, while edges are made smooth and well defined rather than copying a jagged cut-out (Keerthi, 14 December 2026; VIEW-05.17).
- **Checks must agree with what the screen draws.** A warning that says something the plan clearly contradicts (the square door check vs the drawn quarter circle, 14 December 2026) breaks trust; test checks against the same geometry the views use.
- **When Keerthi describes a screen in detail, write those words into the spec as they are** and mock it up from them, rather than redesigning it (bulk add, 14 December 2026).
- **Check anything new laid over the 3D view or plan on a small window too** (about 1024 × 700, like GitHub's test machines), side by side and 3D only. The Time of day box covered the room on a small screen and broke a drag test on CI (17 December 2026). Try a short window too (1024 × 640): the 3D buttons wrapped onto two rows there (29 December 2026). Journey tests that click into the 3D view click only where the room itself shows.
- **Journey tests press shortcuts as `ControlOrMeta+…`**, never `Control+…`, so they work on the Mac check too (the part-of-a-wall test failed on Mac for this, 18 December 2026).
- **Journey tests type key by key** (`pressSequentially`) into boxes that update as you type, never `fill()` alone. Typing 1200 passes through 1, which crashed Edit product, and tests that filled in the whole number at once never saw it (29 December 2026).
- **Before removing or renaming a shared style, find every screen that uses it**, and look at each one. Library cards lost their menu button from 0.34.0 to 0.36.0 because project cards' old style was deleted, and the tests still passed because they could click the tiny blank box (29 December 2026).
- **No surprise changes** (`docs/CHANGE_PROCESS.md`, "No surprise changes"). Every noticeable difference from the last approved build must be agreed and listed in the changelog and the chat message that shares the build. Before sharing a build, walk the agreed screens and compare with the last approved one. Anything Keerthi has approved that could silently break (animations, layouts, wording) gets a test that fails if it goes missing. When Keerthi reports a difference, find the exact cause first and report it plainly.
