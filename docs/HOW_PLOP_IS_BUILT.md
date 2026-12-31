# How PLOP is built (a plain-language guide)

This guide explains, without jargon, how PLOP is put together, why that makes it easy to change, and how we make sure a change never breaks what already works. It goes with the product spec. The spec says *what* PLOP does. This guide says *how* it is built.

*Up to date with version 0.45.0 (31 December 2026). Claude checks it at every wrap up.*

---

## 1. The ingredients (and why each one)

| What | What it does in PLOP | Why this one |
|---|---|---|
| **Electron** | Turns PLOP into a normal desktop app with its own window and icon, able to read and save files on your computer. | Free. The same app runs on Windows and Mac, so moving to a MacBook later is a re-package, not a rewrite. VS Code, Slack and Figma's desktop app use it. |
| **React** | Builds the screens: buttons, panels, lists, forms. | Free. It's the most widely used way to build screens, so it's well tested and there's lots of help available. |
| **TypeScript** | The programming language. | It catches many mistakes before the app even runs, which matters a lot for accurate geometry. |
| **Three.js** | Draws the 3D room you can spin around, with your products as cartoons, the lights and the time of day. The realistic pictures (reveal!) start from the same 3D room, and plop.'s own picture maker then works out the light, in the background. For your room photos it also works out where you stood, from the corners you click, and fills in the wall or floor behind things you clear away. | Free. Mature, and runs well on your Surface's built-in graphics. |
| **SVG** | Draws the 2D floor plan. | Lines stay crisp at any zoom and the measurements are exact. |
| **ExcelJS** | Writes the cost sheet as a real Excel file, with pictures, links and sums that follow when you change a price. | Free, works offline. |
| **PptxGenJS** (with JSZip) | Writes the deck of how a room came together as a real PowerPoint file, with words you can change. | Free, works offline. |
| **zod** | Checks every file plop. opens, so a damaged file can't upset the app. | Free, small, works offline. |
| **Vitest and Playwright** | Automatic testers. Vitest checks the maths. Playwright clicks through the app like a person would. | Free. They run on every change. |

Everything is free and open-source, with licences that allow any use. No internet, accounts, AI or paid services. Fonts (Shrikhand, Fraunces, Space Grotesk, JetBrains Mono) are free and bundled inside the app.

## 2. The one big idea: one source of truth

At the heart of PLOP is one **room model**: a plain list of facts in millimetres. For example: "wall 1 is 4200 mm long", "the sofa is 2100 × 950 × 800 mm, 300 mm from wall 2, turned 90°", "wall 3 is painted Sage Green".

Everything you see is **drawn from** that list:

```
                ┌──────────────┐
   you type ──► │  ROOM MODEL  │ ──► 2D floor plan
   you drag ──► │ (the facts,  │ ──► 3D view
   you pick ──► │  in mm)      │ ──► realistic renders
                └──────────────┘ ──► paint/wallpaper/floor quantities
                                 ──► cost sheet and Excel file, and the PowerPoint deck
```

Why this matters:
- The 2D plan and 3D view can never disagree, because neither holds its own copy.
- Accuracy lives in one place. If the maths is right there, it's right everywhere.
- Adding a new way to see the room (say, a printable plan) means adding one more arrow. Nothing else changes.

## 3. How the code is divided (the "rooms of the house")

The code is split into separate areas, each with one job:

| Area | Its job | Analogy |
|---|---|---|
| **core** | The room model, measurements and unit conversion, geometry maths, undo/redo, the file formats and upgrading old files, money. Also the rules for each part of a room: walls, doors and windows, products, stacking, fit checks, paint, tiles, curtains, lights, flowers, and turning a product photo into a cartoon. | The foundations and structure of a house. |
| **features** | Extras that switch on and off by themselves: today, the opening animation and the sounds. | Plug-in appliances. |
| **journeys** | The screens you go through: Welcome, Home, project, library, settings and the room. The room has one folder per part: its tools, doors and sockets, paint, finishes and curtains, lights, products, flowers, photos. | The rooms and hallways. |
| **ui** | The look: colours, fonts, spacing, button styles, all in one "design tokens" file. | The paint and furnishings. |
| **plan2d / view3d** | Draw the floor plan and 3D view from the room model. | Windows you look through. |
| **platform** | The only part that touches your computer: files, folders, Windows/Mac differences. | The plumbing and wiring. |

Rules that keep this tidy (written into CLAUDE.md and enforced automatically by a checker):
- Areas only talk to each other in one direction. Screens use features and core. Features use core. Core uses nothing else.
- Only `platform` may touch files on disk, so Windows and Mac differences are handled in exactly one place.
- The first plan put every part of the app in `features`. In practice each part's rules live in `core` and its panel in the room's own folder, which has kept the rules easy to test. The table above shows how it really is.

## 4. Why changes are easy

| You want to... | What actually changes |
|---|---|
| Change colours, fonts, roundness, spacing, the overall feel | Usually only the design tokens file. |
| Change wording on any screen | Only that feature's words file. |
| Change how a part of the room works | Its rules file in `core` and its panel folder (plus its tests and spec section). |
| Add a new part | A rules file, a panel folder, and a place for it on the room screen. |
| Remove an extra (like the sounds) | Delete its folder and its one line. The app still builds and runs. |
| Try a half-finished idea safely | It's built behind an on/off switch (a "feature flag"), hidden until it's ready. |
| Reorder or redesign a journey | Only the journeys area. The features underneath don't change. |
| Move to a MacBook | Package the same code for Mac. Paths, shortcuts and folders already work both ways, and the tests run on a Mac from day one. |

## 5. How a change flows, without breaking anything

```
 Your idea ──► Spec updated ──► You OK it ──► Tests written ──► Code written
                                                                     │
 Shipped ◄── You try it and say "good" ◄── All tests pass on ◄───────┘
                                           Windows AND Mac
```

1. **Your idea, in any words.** Tell me in chat, or note it in the requests inbox.
2. **Spec first.** I write it into the spec in plain words, with "acceptance checks", for example: "When I type 3.2m, the wall is exactly 3200 mm."
3. **You OK it** (for bigger changes. Small tweaks go straight ahead and you review the result).
4. **Tests first.** Each acceptance check becomes an automatic test, with the same ID as in the spec.
5. **Code** until those tests pass.
6. **Everything is re-tested.** Every test PLOP has ever had runs on Windows and Mac. If an old feature broke, we find out here, before you ever see it.
7. **You try it** with a test copy of PLOP for that exact change.
8. **Shipped**, and noted in the changelog in plain words.

Changes are kept small (one idea at a time). That keeps each one quick to check and easy to undo.

## 6. How your work is kept safe

- **Every project is a normal folder** on your computer, with a folder for each room holding its design file, photos and a small text file of the steps you took (for the deck). Your products live in one shared library folder, **PLOP Library**, so each picture is stored once. To move to another computer today, copy both folders; one-click **Pack project** comes later.
- **Automatic saving** a moment after each change. Saving is done in a way that can't leave a half-written file, even if the power cuts out.
- **Undo/redo** for every change.
- **Rolling backups** of the small design files only (never pictures).
- **No clutter:** each picture is stored once, temporary pictures live in a self-clearing cache, and only your original photos and the deliverables you download are kept.
- **Old projects always open.** Each project file records its format version. When a new PLOP changes the format, it upgrades old files automatically and backs up the original first. Sample files from every old version are kept in the tests forever and re-opened on every change.

## 7. Speed on your Surface Pro 9

PLOP is designed for your machine (i7, 16 GB, Iris Xe graphics): it opens in under 5 seconds, the 3D view stays smooth with around 50 objects, the views update within a tenth of a second when you type a measurement, and high-quality pictures, once Reveal is built, will run in the background with a progress bar and a cancel button. These are the targets plop. is built to; speed on your own Surface still needs your eye, especially in rooms with many products and lamps.

## 8. The documents that keep everyone honest

| Document | What it's for |
|---|---|
| Product spec | What PLOP does. The single source of truth. You can change it any time. |
| How we change PLOP | The step-by-step process above, in more detail. |
| Requests inbox | Your ideas, in any wording. |
| Vision notes | Your own brainstorm words, kept exactly. |
| Decision log | Why we chose what we chose. |
| Changelog | What changed in each version. |
| Status | Open problems, builds waiting for you to try, and unanswered questions. |
| CLAUDE.md | The engineering rulebook every build session must follow (everything in this guide). |
