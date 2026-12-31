# How we change PLOP

This is the playbook for turning an idea into a working change, quickly and without breaking what already works. It applies to everything: new features, tweaks, removals, look and feel, and bug fixes.

## The big idea

1. **The spec leads.** `docs/PRODUCT_SPEC.md` says what PLOP does. Every change starts by changing the spec.
2. **Small steps.** Many small changes are faster and safer than one big one.
3. **Tests are the safety net.** Every promise in the spec has a test. Before anything is merged, all the tests run on Windows and Mac. If something old breaks, we find out before you do.
4. **You always see it first.** Nothing lands in PLOP until you've seen what it will do.

## Step 1. You ask (three ways, pick whichever is easiest)

- **Just say it.** Tell Claude in the project chat, in any words: "the sofa should snap to the window too", "make the buttons rounder", "remove the walk mode". This is the fastest way.
- **Edit the spec yourself.** Open `docs/PRODUCT_SPEC.md` on GitHub, press the pencil icon, change the words, and save it to a new branch. Mark your edits with `CHANGE:` so Claude spots them.
- **Drop it in the inbox.** Add a line to `docs/REQUESTS.md`. Good for ideas you want to park and come back to.

You don't need to know which feature ID it is, or how it would be built. That's Claude's job.

## Step 2. Claude writes it into the spec

Claude turns the request into spec changes:

- updates or adds the feature with status `Proposed`,
- writes the acceptance checks in plain words ("When I type 3.2m, the wall is exactly 3200 mm"),
- notes anything the change affects elsewhere ("this also changes the cost sheet"),
- and asks you only the questions that genuinely need you.

For small, clear requests Claude goes straight on to Step 3 and you review both together. For bigger ones, Claude shows you the spec change first and waits for your OK.

## Claude's own suggestions

Claude often spots useful extras (a shortcut, a safety check, a better default). These are never slipped in quietly. Claude adds them to the spec as `Proposed` and **lists them in chat** in a sentence each, so you can say yes, no or "change it", without opening any document. Only a yes makes them `Planned`.

## No surprise changes (agreed 11 December 2026)

Every difference you can notice between one test version and the next must be something we agreed, and must be listed. If something looks or behaves differently and it isn't on the list, that is a bug, even if it seems small.

- **Before each test version**, Claude checks the new version against the last one you approved: it walks the agreed screens (the opening, Welcome, Home, Settings, project, add a room, room screen) and compares them. Any difference that isn't in the agreed list is either fixed or raised with you before the build is shared.
- **Every change is listed** in the changelog and summarised in chat with the build. Fixes to things you didn't ask about are listed too.
- **Agreed details have tests.** Things you've approved, such as the opening animation with its striped splash, have a test that fails if they go missing, so they can't quietly disappear.
- **If you spot a difference**, Claude finds out exactly why (which change, which version) and tells you plainly, before doing anything else.
- **What you see can depend on your computer.** If Windows has "Animation effects" switched off, plop. keeps its other animations still, such as the reveal curtain. The opening always bounces (APP-08.3, 31 December 2026). Claude says so whenever a difference could come from a setting rather than from the app.

## Wrap up (end of the day)

When you say **wrap up** (or "EOD"), Claude does all of this without you typing more:

1. Writes any ways of working or principles agreed today into `CLAUDE.md`, this document or the spec.
2. Makes sure the spec, changelog and decisions match what was built, and Proposed ideas are listed.
   Brings `docs/STATUS.md` up to date: every open problem (failing checks, bugs you reported, questions waiting for you) with where it stands today.
3. Commits and pushes all of today's work, and puts the latest build's pull request in front of you to merge into main (checks must pass on Windows; the Mac machine is optional, as agreed).
   Brings `README.md` ("Where it is now") and `docs/HOW_PLOP_IS_BUILT.md` up to date with the app, including their version and date. These two were missed from 10 to 29 December 2026.
4. Updates the readable copies in the project files, all of them: the spec, this document, How PLOP is built, CLAUDE.md, the changelog, decisions, status and vision notes, and checks each copy is identical.
5. Sends one short summary: what's done, what's waiting on you (yes/no questions, builds to try), and what comes next.

If a day ends without "wrap up", Claude runs it for that day as soon as you mention it, before starting anything new (13 December 2026). You don't have to remember it at all: after more than an hour with no word from you, Claude runs the wrap up by itself, and it wraps up at natural stopping points before going quiet (13 December 2026). Because Claude can't notice silence on its own, it sets itself a reminder about an hour ahead whenever it shares a build and goes quiet, and that reminder runs the wrap up if you haven't written (added 15 December 2026, after the 14 December wrap up was missed).

## Learnings become rules

When we agree a new way of working during a session ("always show me X", "never do Y"), Claude notes it and, **before the session ends**, writes it into `CLAUDE.md`, this document or the spec. That way the next session starts with everything we've learned.

## Step 3. Claude builds it, in this order

1. **Spec** change (status becomes `Building`).
2. **Tests** for each new acceptance check, written to fail first.
3. **Code**, until the tests pass.
4. **Changelog** entry in plain words.
5. **All tests** run automatically on Windows and Mac.

If a change is bigger than a day or so of work, it's split into several small pull requests, with unfinished parts hidden behind a switch so the app keeps working in between.

## Step 4. You review

Each change arrives as a pull request (PR) on GitHub. Its description always has:

- **What changed**, in one or two sentences.
- **What you'll notice** when you use PLOP, with screenshots or a short clip.
- **How to try it:** a test copy of PLOP for Windows made from exactly this change. Claude attaches it in the project chat as a single file (`plop-<version>-test-windows.exe`): download it and double-click. No installing, and nothing is left behind. Until releases are signed, Windows may say it "protected your PC": choose **More info**, then **Run anyway**.
- **Spec IDs** covered, for the record.

You try it, then either say "looks good" (Claude merges, or you press Merge) or say what to adjust (Claude updates the same PR).

**GitHub shows one version.** `main` is always the current app. There is at most one pull request open at a time, each build is offered for merging as soon as its checks pass, and its branch is deleted once merged (Keerthi, 29 December 2026).

## Step 5. It ships

When merged, the feature's status in the spec becomes `Done`, the changelog entry is final, and the next release of PLOP includes it.

## Change sizes (and how fast each goes)

| Size | Examples | What happens |
|---|---|---|
| **Tweak** | Wording, colours, spacing, default values, a snapping distance | Spec line + one small PR, usually same day. Look and feel changes usually only touch the design tokens file. |
| **Feature change** | Make rotation snap to 5° instead of 15°, add a field to products | Spec update + tests + code in one PR. |
| **New feature** | Add stair builder, add a mood board | Spec section first (you approve it), then a few small PRs, hidden behind a switch until ready. |
| **Removal** | Remove walk mode | Spec marks it removed, feature folder deleted, tests updated. Saved projects that used it still open (see below). |
| **Bug fix** | Door shows on wrong side | A test that shows the bug, then the fix. If the spec was unclear, the spec is clarified too. |

## How we avoid breaking things

- **Tests on every change.** Every acceptance check has a test; every journey has an end-to-end test; they run on Windows and Mac for every PR.
- **Features are separate modules.** Changing lighting can't break the cost sheet, because they only share the room model and the rules around it.
- **Switches for unfinished work.** Half-built features are hidden until they're ready.
- **Saved projects always open.** Every project file records which version of the file format it uses. When the format changes, PLOP includes an automatic upgrade step, and backs up the original first. Example project files from every old version are kept in the tests and opened on every change, forever.
- **Versions you can roll back to.** Each release is tagged. If a release has a problem, the previous version can be reinstalled and your projects will still be backed up.

## Version numbers, in plain words

PLOP's version looks like `0.4.2`:

- the last number goes up for fixes,
- the middle number goes up for new features,
- the first number goes to `1` when PLOP is ready for everyday use (after Phase 5 or so).

Separately, project files have a **file format version** (1, 2, 3...). You never need to think about it; it's how PLOP knows how to upgrade old projects.

## Keeping it fun

- Ideas are cheap: drop anything into `docs/REQUESTS.md`, however rough.
- Each PR shows you something you can see and try.
- After each phase we look back at the spec together, celebrate what's done, and reshuffle what's next.
