# Changelog

What changed in each version of PLOP, in plain words. Newest first.

## Unreleased

### 0.4.0 (Phase 2 step 4: your first room)
- **Add a room** on the Project screen now works. Give the room a name and a type, then its length, width and ceiling height. A live floor plan draws the room as you type, with every wall lettered A, B, C, D and its length shown.
- Type measurements however you like (`4.2 m`, `420 cm`, `4200`). Unusual sizes ask "Are you sure?" but are never blocked.
- Only rectangles for now. L-shaped, wall-by-wall and drawn rooms come in the next build, and doors, windows, fixed features, sockets, lights and photos after that.
- Each room gets its own folder inside the project (`rooms/Living room/`, with a `photos/` folder ready).
- Rooms show as cards on the Project screen, with a small floor plan and the floor area.
- The **room screen**: a calm list of what's in the room, the floor plan, and a details panel. Click a wall (in the plan or the list) to see and change its length and height. Lengths only show for the wall you clicked.
- **Undo and redo** (the arrows at the top, or Ctrl+Z and Ctrl+Y). Up to 200 steps.
- Rooms save themselves a moment after each change, Ctrl+S saves at once, and every change keeps a backup.
- Room file format version 1 (`room.plop.json`).

### 0.3.0 (Phase 1 step 3a: Settings and project details)
- A **Settings** screen (button at the top of Home, or click the units chip): measurement unit, currency for new projects, where new projects are saved, narrowest comfortable walkway, wall thickness for new rooms, Sounds on/off, and picture quality for renders. Everything saves the moment you change it.
- Measurements can be typed however you like: `1.1 m`, `110cm`, `3' 7"`, `43 in`. If plop. can't read it, it says so under the box.
- **Project details** on each project: its own unit and currency.
- Settings file format version 3 (older settings upgrade automatically).
- **Ctrl+S** (Cmd+S on Mac) saves on demand and shows "Saved ✓".
- If plop. crashes or the power goes, it reopens the project you had open.
- A **Storage** section in Settings: how much space your photos, design files, backups and downloads take, and a **Clear cache** button.
- A project made by a newer version of plop. shows "Made with a newer plop." and is left untouched.
- **Backups** on each project: a copy of the design is kept every time it changes (last 10, plus one a day for a week, text only). Restore any of them; what you had is backed up first.

### 0.2.0 (Phase 1 step 2: projects)
- **New project** now makes a real project: type a name, see where it will be saved, and plop. makes the folder in `Documents › PLOP Projects` and opens it.
- Home shows your projects as cards with a little drawn room, the number of rooms and when you last opened it, newest first. Search finds a project by name.
- Each card's ⋯ menu: Open, Rename (renames the folder too), Duplicate (copies everything except backups), Show in folder, Move to Recycle Bin.
- Moving a project to the Recycle Bin asks first, and shows **Undo** for 5 seconds. plop. never deletes anything permanently.
- A project whose folder has gone missing says "Can't find this project", with **Find it…** and **Remove from list** (which deletes nothing and can be undone).
- Two projects can never share a folder: the second "Our flat" becomes "Our flat (2)". Names are cleaned so they work on Windows and Mac.
- The Project screen is a placeholder until the room builder (Phase 2).
- Project file format version 1 (`project.plop.json`).

### 0.1.1 (first test versions, Phase 1 step 1; 0.1.0 was the same without sound)
- plop. opens with its animation: the letters plop in one by one, the blue full stop lands with a striped splash, and the screen slides away. A click or any key skips it. With "reduce motion" switched on in Windows, it simply fades.
- First time only, a Welcome screen asks how you measure and which currency you shop in, already filled in from your computer's region. Press Let's go and plop. remembers your choice.
- Home shows "Your projects" with the New project button. Making projects comes in the next step.
- A soft "plop" sound when the blue full stop lands in the opening. Sounds are very quiet and on by default; a switch to turn them off comes with the Settings screen (APP-10).
- plop. makes no internet connections at all, and the fonts are built in.
- Behind the scenes: the app skeleton, the design tokens (all colours and fonts in one file), settings saved safely, and automatic checks on Windows and Mac for every change.
- App version 0.1.1. Settings file format version 2 (adds the Sounds switch; version 1 settings upgrade automatically).

- Spec 1.9: very subtle sound effects, on by default with an off switch (APP-10).
- Spec 1.8: the Welcome screen fills in your unit and currency from your computer's region (APP-05.4), and removing or deleting a project shows a short Undo (APP-07.3). Agreed with Keerthi after the clickable mockup.
- Agreed the product spec (version 1.7) with Keerthi after three review rounds: customer journey, features, look and feel.
- Added the rulebook (`CLAUDE.md`), change process, plain-language technical guide, vision notes (Keerthi's own words), requests inbox and decision log. No app code yet.
