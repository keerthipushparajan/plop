# PLOP product spec

**Spec version:** 1.1 (review round 1, customer journey: in progress)
**Status:** Nothing is built yet. Every item below is `Planned`.

This document is the single source of truth for what PLOP does. If it is not written here, PLOP does not do it. If PLOP does something different from what is written here, that is a bug.

---

## How to read and edit this document

- **Journeys** (section 6) describe what a person does, step by step, in everyday words.
- **Features** (section 7) describe how each piece works: what you see, the rules, and the **acceptance checks** that prove it works.
- Every feature has an ID such as `ROOM-03`. Every check has an ID such as `ROOM-03.2`. Tests in the code carry the same IDs, so you can always trace a promise in this document to the test that proves it.
- Each feature has a **status**: `Planned` (agreed, not started), `Building` (in progress), `Done` (built, tested, in the app), `Proposed` (suggested, not yet agreed by Keerthi), `Later` (parked).
- **To change anything**, follow `docs/CHANGE_PROCESS.md`: tell Claude in words, edit this file, or drop a note in `docs/REQUESTS.md`. Claude updates this spec first and shows you before touching code.

---

## 1. What PLOP is

**In Keerthi's words:** PLOP lets people recreate their actual spaces and then see how the products they have been eyeing for months look in their rooms and houses. It helps them experiment with lighting, colours and different products. The experience should feel **intuitive, visual, playful and precise**. Nobody needs any interior design software knowledge to use it.

In practice: you describe your home room by room with real measurements, PLOP builds an exact 2D floor plan and 3D model of each room, and then you step into the **design phase**, the heart of PLOP, where using the app feels like being inside the real room. You bring in the products you love, place them precisely (even on top of each other), play with paint, materials and light, and at the end you download two things: **before-and-after pictures** taken from exactly the same angle as your own room photos, and an **Excel cost sheet** listing every product and the total.

PLOP is a free desktop app for Windows (Mac later). It works fully offline. No account, no subscription, no AI.

### What PLOP is not

- Not an AI image generator. Every picture comes from an accurate, measured 3D model.
- Not a cloud service. No account, no internet needed (except when you ask PLOP to read a shop link).
- Not a professional CAD tool. No technical drawing knowledge needed.

### Product principles (used to settle any design argument)

1. **Feels like the real room.** You look around, touch surfaces, move things, as if you were standing there.
2. **Precise without effort.** A sofa that fits in PLOP fits in the room, and getting it exactly right takes seconds, not fiddling.
3. **Playful and visual.** Trying an idea is quick and fun; undoing it is one click.
4. **Obvious over clever.** If a first-time user needs a tutorial, the design is wrong.
5. **Your files, your computer.** Every house and room lives in normal folders you can see, copy and back up.
6. **Nothing is ever lost.** Autosave, undo, backups.

## 2. Who uses it

- **Primary:** someone redesigning their own home: a tape measure, a phone camera, a list of products they've been saving for months, and no design software experience.
- **Secondary:** someone helping friends or family with their homes, who keeps several projects.

## 3. Words we use (glossary)

| Word | Meaning in PLOP |
|---|---|
| Project | One home or space, for example "Our flat in Chennai". Holds all its rooms. Has its own folder on disk. |
| Room | One space inside a project (Kitchen, Bathroom, Bedroom 1...) built from real measurements. Has its own folder inside the project folder. |
| Room type | Kitchen, bathroom, bedroom, living room, dining room, study, kids' room, balcony, hallway, other. Helps PLOP suggest sensible defaults (for example, typical fixtures to ask about). |
| Wall | One straight wall section between two corners. |
| Opening | A door, window or open archway in a wall. |
| Fixed feature | Something in the room you can't move: built-in cupboard, beam, column, radiator, AC unit, fireplace, sockets, switches. |
| Socket / outlet | A power, TV, network or other wall point. Recorded with its position so products needing power can be placed realistically. |
| Item | A product placed in a room. |
| Product | The shop record behind an item: name, size, price, link, pictures, 3D model. One product can be placed many times. |
| Finish | What covers a surface: paint, wallpaper, tiles, wood floor, carpet. |
| Design phase | The main workspace where you design a room once it has been created. |
| Photo match | Lining up PLOP's 3D camera with one of your room photos, so the "after" picture is taken from exactly the same angle as the "before". |
| Design option | A saved variation of a room ("Option A: green sofa", "Option B: grey sofa"). |
| Render | A high-quality picture of a 3D view, saved as an image. |
| Clearance | Free space needed around or in front of something (walkways, door swings, drawer pull-out). |

## 4. Rules that apply everywhere

### 4.1 Measurements
- You choose **metric** (mm, cm, m) or **imperial** (feet and inches) when you first open PLOP. You can change it any time in Settings and nothing is lost.
- Any measurement box accepts what people naturally type: `3.2m`, `320 cm`, `3200` (uses your default unit), `10' 6"`, `10ft 6in`.
- PLOP shows measurements to the nearest millimetre (metric) or nearest 1/8 inch (imperial). Behind the scenes everything is stored in millimetres, so switching units never causes rounding drift.
- **Every measurement can be edited at any point in the project**, including after the room is furnished. Items stay where they are relative to the nearest walls.

### 4.2 Saving and safety
- PLOP saves automatically a moment after every change. There is no "Save" button to forget.
- Undo and redo (Ctrl+Z / Ctrl+Y; Cmd on Mac) for every change, at least 200 steps.
- Rolling backups in each project's `backups` folder.
- After a crash, PLOP reopens where you left off.

### 4.3 Money
- You choose your currency when you first open PLOP. Each project can use a different one if needed.
- Prices are stored exactly, so totals never show rounding errors.

### 4.4 Look and feel
- Intuitive, visual, playful and precise. The room is the hero; controls stay quiet around it.
- To be shaped in review round 3 (look and feel). All of it lives in one "design tokens" file, so the whole look can change in one place.
- Works with mouse, touch and pen (Surface Pro 9).

### 4.5 Works offline, free
- PLOP never needs the internet, except to read a shop link you paste, and only when you press "Read link". No account, no sign-in, no tracking.

## 5. The app at a glance (screens)

| Screen | What it is for |
|---|---|
| **Welcome** (first launch only) | Choose measurement unit and currency. |
| **Home** | A big "New project" button and your existing projects as visual cards (picture of a room, name, number of rooms, last opened). Rename, duplicate, delete, edit from each card. |
| **Project** | One home: its rooms as visual cards, plus "Add a room". Rename, duplicate, delete, edit each room. The project's deliverables (before/after pictures, cost sheet) are collected here too. |
| **Add a room** (step-by-step) | Collects everything needed to build the room: name and type, shape and dimensions, doors, windows, fixed features, sockets and outlets, and photos. |
| **Design phase** | The heart of PLOP. The room in 3D (or 2D plan, one click to toggle), with products, materials, lighting and view controls. |
| **Product library** | Products for this project: add from link, photo or by hand; see where each is used. |
| **Deliverables** | Before-and-after pictures and the Excel cost sheet, ready to download. |
| **Settings** | Units, currency, where projects are stored, default clearances, performance options. |

## 5a. What a project looks like on disk

A project is a folder, and **each room is a folder inside it**. By default projects live in `Documents/PLOP Projects/` (changeable in Settings).

```
PLOP Projects/
  Our Flat/
    project.plop.json          Project details: name, currency, list of rooms, shared products
    products/                  Product pictures and 3D models shared by all rooms
    deliverables/              Final before/after pictures and the Excel cost sheet
    backups/                   Automatic backups
    rooms/
      Kitchen/
        room.plop.json         The room's shape, openings, fixtures, items, finishes, lights
        photos/                Your photos of the real room (the "before" pictures)
        renders/               Pictures PLOP has rendered (the "after" pictures)
        textures/              Wallpaper, floor and material images used here
      Bedroom 1/
        ...
```

- Renaming, duplicating or deleting a project or a room renames, copies or deletes its folder (deleting goes to the Recycle Bin / Trash, never permanently).
- You can copy a whole project folder to another computer, including a Mac, and it opens exactly the same.

---

## 6. User journeys

Each journey lists the steps, the features it uses, and what "it works" means from the user's point of view. Each journey has an end-to-end test.

### J1. First launch
1. Open PLOP. A welcome screen asks for your **measurement unit** and **currency**.
2. You land on Home: a big **New project** button and (for now) no project cards.

Uses: `APP-01`, `APP-05`.
**Done when:** a new user reaches Home in under a minute without reading any help.

### J2. Start a project
1. Press **New project** and type a name ("Our flat"). PLOP creates the project folder and opens the Project screen.
2. The Project screen shows **Add a room** and, later, every room as a visual card.
3. From Home, every project card has rename, duplicate, delete and edit. From the Project screen, every room card has the same.

Uses: `PROJ-01` to `PROJ-06`.
**Done when:** a project with three rooms shows as one card on Home and three room cards inside, with matching folders on disk.

### J3. Add a room
A friendly, step-by-step form. Each step shows a live 2D and 3D preview of the room building up, and every step can be revisited later.
1. **Name and type:** "Kitchen", type Kitchen.
2. **Shape and size:** pick Rectangle, L-shape or Custom, then type the wall lengths and ceiling height.
3. **Doors and windows:** for each one, which wall, distance from the corner, width, height, and (for windows) height from the floor. Doors also have the hinge side and swing direction.
4. **Fixed features:** built-in cupboards, beams, columns, AC units, radiators, fireplaces, niches, with sizes and positions.
5. **Sockets and outlets:** how many, what kind (power, TV, network, switch), and where (wall, distance from corner, height). They appear in the room so you can place lamps, TVs and appliances realistically.
6. **Photos:** add photos of the real room. These become the "before" pictures. PLOP shows tips for taking good ones (stand in a corner, phone at chest height, landscape, normal 1x lens, all lights on).
7. **Done:** PLOP builds the 2D floor plan and 3D model and opens the design phase.

Uses: `ROOM-00` to `ROOM-07`, `OPEN-01` to `OPEN-04`, `FIX-01`, `SOCK-01`.
**Done when:** a typical rectangular room with a door, two windows and four sockets can be entered in under 5 minutes, and every dimension shown equals what was typed.

### J4. Design phase: look around the room
The design phase should feel like interacting with the actual room.
1. Spin the room around, zoom in and out, and pan.
2. Jump to ready-made views: **3D**, **from above** (floor plan), **looking at one wall** (pick a wall to face it straight on), **ceiling** (looking up), and **your photo angles**.
3. Toggle between the **2D floor plan** and the **3D model** with one click. The 2D plan shows room boundaries, doors and door swings, windows, clearances and measurements.
4. Click any surface (wall, floor, ceiling) or object to select it.
5. Go back and change any room measurement at any time.

Uses: `VIEW-01` to `VIEW-03`, `ROOM-05`.
**Done when:** a first-time user can find each view and select a wall within a minute, and the 3D view stays smooth on the Surface Pro 9.

### J5. Bring in products
1. Add the products you've been eyeing: paste a shop link, drop in a photo, or type the details (name, size, price).
2. PLOP fills in what it can, and you check and complete the rest (very often the dimensions).

Uses: `PROD-01` to `PROD-03`, `IMPORT-01` to `IMPORT-03`.
**Done when:** a product can be added from a link or a photo and placed in the room within a minute.

### J6. Place products precisely
1. Drag a product from the library into the room. It lands on the floor, or on a wall for wall items like paintings and mirrors.
2. As you drag, PLOP **snaps** to walls, corners and other items, and shows **live measurements** to the nearest walls. Click any of those measurements to type an exact number.
3. Turn on an optional **floor grid** (for example 10 cm squares) to place things by eye on a grid.
4. **Rotate** each object independently: spin it around, or tilt it for things like a leaning mirror. Rotation snaps to tidy angles, or type the angle.
5. **Stack** products: put a lamp on a table, books on a shelf, a vase on a sideboard. The top item sits on the surface below and moves with it.
6. **Layer** decor: a vase in front of a painting, partly covering it, just as it would in real life.
7. Duplicate, lock, hide, or delete items.

Uses: `PLACE-01` to `PLACE-09`.
**Done when:** an item can be placed to the exact millimetre in a few seconds, a lamp placed on a table moves with the table, and a vase can sit in front of a painting.

### J7. Check that everything fits
1. Items that overlap walls, fixed features or other furniture are marked (decor that is meant to stack or overlap, like a lamp on a table or a vase in front of a painting, is not).
2. Walkways narrower than the minimum (900 mm by default) and blocked door swings or drawer fronts are shaded.
3. A tape measure tool measures anything.

Uses: `FIT-01` to `FIT-04`.

### J8. Experiment with colour, materials and lighting
1. Click a wall, floor or ceiling and try a paint colour, wallpaper, tiles, wood or carpet. Apply to one wall or all of them.
2. Add lights and change brightness and warmth. Change the time of day to see daylight through the windows.
3. PLOP works out paint litres, wallpaper rolls and flooring area.

Uses: `FIN-01` to `FIN-05`, `LIGHT-01` to `LIGHT-03`.

### J9. Before and after pictures (deliverable)
1. Open one of your room photos and **match** it: PLOP lines up its 3D camera to the photo's exact angle (see `PHOTO-01`).
2. Press **Render** to make a realistic "after" picture from that same angle.
3. Compare with a slider, and download the before-and-after picture (side by side and as separate images).

Uses: `PHOTO-01`, `REND-01` to `REND-03`.
**Done when:** the room's corners, doors and windows in the "after" render line up with the "before" photo to within a few pixels.

### J10. Cost sheet (deliverable)
1. Every product placed in every room is listed one by one with its price and quantity, then added up, room by room and for the whole project.
2. Download it as an Excel file.

Uses: `COST-01` to `COST-04`.
**Done when:** the Excel totals exactly equal PLOP's totals, and the file opens in Excel.

### J11. Manage projects and rooms
1. Rename, duplicate, delete (to the Recycle Bin / Trash), and edit any project or room.
2. Restore from a backup.
3. Copy a project folder to another computer, including a Mac, and open it there.

Uses: `PROJ-01` to `PROJ-06`, `APP-04`.

---

## 7. Features

Grouped by build phase. Phase 1 lays the foundation, every later phase adds to it.

### Phase 1: Foundation

#### APP-01 App shell and Home screen. `Planned`
What you see: the PLOP window with the Home screen listing projects as cards (name, last opened, a thumbnail of the room).
- APP-01.1 The app opens to Home in under 5 seconds on the Surface Pro 9.
- APP-01.2 Projects are listed newest-opened first; a search box filters by name.
- APP-01.3 A project folder that has gone missing shows as "Can't find this project" with options to locate it or remove it from the list.

#### APP-02 Undo and redo. `Planned`
- APP-02.1 Every change to a design can be undone and redone, at least 200 steps back.
- APP-02.2 Undo history survives switching between 2D and 3D views.

#### APP-03 Autosave and crash recovery. `Planned`
- APP-03.1 Changes are saved within 2 seconds after you stop editing.
- APP-03.2 Saving never leaves a half-written file, even if the power is cut mid-save.
- APP-03.3 After a crash, reopening PLOP restores the last autosaved state.

#### APP-04 Backups. `Planned`
- APP-04.1 The last 20 saves and one save per day for the last 30 days are kept in `backups/`.
- APP-04.2 Project overview lists backups by date and can restore one (the current version is backed up first, so restoring is itself undoable).

#### APP-05 Settings. `Planned`
Units (metric/imperial), default currency, projects folder location, default walkway width, default wall thickness, render quality.
- APP-05.1 Changing units updates every displayed measurement immediately and changes no stored value.
- APP-05.2 Settings persist across restarts.

#### APP-06 Design system. `Planned`
- APP-06.1 All colours, type, spacing and motion come from one tokens file; changing the accent colour there changes it everywhere.
- APP-06.2 All controls are usable by keyboard, with visible focus and AA contrast.

#### PROJ-01 Create a project. `Planned`
- PROJ-01.1 Creating "Our flat" creates a folder with a safe name (valid on Windows and Mac) and the standard subfolders.
- PROJ-01.2 Two projects can't end up with the same folder; PLOP adds " (2)" and so on.

#### PROJ-02 Open, rename, duplicate, edit. `Planned`
- PROJ-02.1 Renaming updates the project's name and folder name together.
- PROJ-02.2 Duplicating copies everything except backups.
- PROJ-02.3 Home shows projects as visual cards with a picture of one of its rooms, the name, the number of rooms and when it was last opened.

#### PROJ-03 Delete. `Planned`
- PROJ-03.1 Delete asks for confirmation and moves the folder to the Recycle Bin / Trash; it is never permanently deleted by PLOP.

#### PROJ-06 Rooms inside a project. `Planned`
- PROJ-06.1 A project holds any number of rooms; each room is its own folder inside the project's `rooms/` folder.
- PROJ-06.2 Rooms can be renamed, duplicated (with or without their furniture), deleted (to the Recycle Bin / Trash) and edited, from their card on the Project screen.
- PROJ-06.3 Products added in one room are available to every room in the same project.

#### PROJ-04 Show in folder. `Planned`
- PROJ-04.1 Opens the project folder in Explorer (Windows) or Finder (Mac).

#### PROJ-05 Portable projects and versions. `Planned`
- PROJ-05.1 A project folder moved to another computer or drive opens with all pictures and models intact.
- PROJ-05.2 A project saved by an older PLOP opens in a newer PLOP, upgraded automatically, with the original backed up first.
- PROJ-05.3 A project saved by a newer PLOP than the one installed shows a clear message asking to update PLOP, and is not changed.

### Phase 2: Room builder

#### ROOM-00 Add-a-room steps. `Planned`
Steps: name and type, shape and size, doors and windows, fixed features, sockets and outlets, photos. Live 2D and 3D preview throughout.
- ROOM-00.1 Only the name, shape and size are required; every other step can be skipped and filled in later.
- ROOM-00.2 Back and Next never lose what was typed.
- ROOM-00.3 Room type suggests what to ask about (for example, a kitchen suggests counter-height sockets; a bathroom suggests no carpet), but never forces anything.

#### ROOM-01 Rectangle room. `Planned`
Type length, width, ceiling height. Measurements are the **inside** face of the walls (what you measure with a tape).
- ROOM-01.1 A 4200 × 3600 mm room with 2400 mm ceiling shows exactly those dimensions on the plan and in 3D.
- ROOM-01.2 Values under 500 mm or over 50 m for a wall, or a ceiling under 1800 mm or over 10 m, ask "Are you sure?" (not blocked, as rooms can be unusual).

#### ROOM-02 L-shaped room. `Planned`
- ROOM-02.1 The six lengths are entered against a labelled diagram; PLOP checks the opposite sides add up and highlights any that don't.

#### ROOM-03 Custom room by walls and angles. `Planned`
Walk round the room clockwise: wall length, then the corner angle (90° default).
- ROOM-03.1 Any number of walls from 3 to 40.
- ROOM-03.2 A wall shorter than 100 mm is rejected with an explanation.
- ROOM-03.3 If the shape doesn't close by 20 mm or less, PLOP offers to stretch the last wall to close it and shows the change. Bigger gaps are shown on the plan and must be fixed by the user.
- ROOM-03.4 Walls cannot cross each other.

#### ROOM-04 Draw a room on the grid. `Planned`
- ROOM-04.1 Clicking corners on the grid draws walls; corners snap to the grid (100 mm by default) and to 90° / 45° angles. Holding Alt turns snapping off.
- ROOM-04.2 After drawing, every wall length can be typed exactly, and the shape updates.

#### ROOM-05 Edit a room. `Planned`
- ROOM-05.1 Clicking a wall shows its length, height and thickness; typing a new length moves the corner and keeps the other walls' angles.
- ROOM-05.2 Sloped ceilings: a wall can have a different height at each end (`Later` for complex roofs).
- ROOM-05.3 Wall thickness (default 100 mm) affects only the outside view; inside dimensions never change.

#### ROOM-06 Room photos. `Planned`
- ROOM-06.1 Photos added to a room are copied into the room's `photos/` folder and shown in a strip; the originals are untouched.
- ROOM-06.2 While adding photos, PLOP shows short tips for photos that work well for before-and-after (corner position, chest height, landscape, 1x lens).

#### ROOM-07 Edit measurements any time. `Planned`
- ROOM-07.1 Any wall, opening, fixed feature or socket measurement can be changed at any point, including after furnishing.
- ROOM-07.2 After a change, items keep their distance from their nearest wall; anything that now clashes or ends up outside the room is highlighted, never silently moved or deleted.

#### SOCK-01 Sockets and outlets. `Planned`
Kind (power, TV, network, phone, switch, other), how many points, which wall, distance from corner, height from floor.
- SOCK-01.1 Sockets show on the walls in 3D and as symbols on the 2D plan.
- SOCK-01.2 Products can be marked "needs power"; when such an item is more than a set distance (1.5 m default) from any power socket, PLOP shows a gentle hint.

#### OPEN-01 Doors. `Planned`
Width, height, hinge side, swing direction (in/out), distance from a corner.
- OPEN-01.1 A door placed 300 mm from a corner sits exactly 300 mm from that corner's inside face.
- OPEN-01.2 The swing arc shows on the plan.

#### OPEN-02 Windows. `Planned`
Width, height, height of the sill from the floor, distance from a corner.
- OPEN-02.1 Window sits at the typed sill height in 3D.

#### OPEN-03 Archways and openings. `Planned`
- OPEN-03.1 An opening has no door leaf and shows as a gap in the wall.

#### OPEN-04 Opening rules. `Planned`
- OPEN-04.1 Openings can't overlap each other or extend past the wall's ends or above the ceiling; PLOP shows why when you try.
- OPEN-04.2 Changing a wall's length keeps each opening at its distance from the chosen corner.

#### FIX-01 Fixed features. `Planned`
Radiators, columns, beams (drop from ceiling), chimney breasts, built-in cupboards, sockets and switches.
- FIX-01.1 Each has a size and position typed like an item; they count for clash checks but can't be dragged by accident (they're locked by default).

#### VIEW-01 2D plan and 3D view. `Planned`
- VIEW-01.1 One click toggles between the 2D plan and the 3D model (side by side also available). Selecting something in one selects it in the other.
- VIEW-01.2 2D shows room boundaries, doors and door swings, windows, sockets, clearances, wall lengths and item dimensions; labels never overlap unreadably.
- VIEW-01.3 3D: orbit, pan, zoom with mouse, touch or pen; a "walk" mode at eye height (1600 mm default).
- VIEW-01.4 The near walls fade out automatically in 3D so you can see inside the room.

#### VIEW-02 Ready-made views. `Planned`
- VIEW-02.1 One click to: 3D overview, from above, facing a chosen wall straight on, looking up at the ceiling, and each matched photo angle.
- VIEW-02.2 Moving between views is a short smooth animation, so you never lose your bearings.

#### VIEW-03 Select surfaces and objects. `Planned`
- VIEW-03.1 Clicking a wall, floor, ceiling, opening, fixed feature or item selects it and shows its details and options in the side panel.

### Phase 3: Furniture and fit

#### PROD-01 Add a product by hand. `Planned`
Name, category, width, depth, height, price, shop link, notes, pictures.
- PROD-01.1 A product needs a name and three dimensions; everything else is optional.
- PROD-01.2 Pictures are copied into `products/`.

#### PROD-02 Product shape in 3D. `Planned`
- PROD-02.1 Without a 3D model, a product shows as a clean shape of the right size: box, cylinder, or one of a set of simple furniture shapes (sofa, bed, table, chair, rug, shelf, lamp).
- PROD-02.2 A 3D model file (`.glb`, `.gltf` or `.obj`) can be attached; PLOP scales it to the typed dimensions and warns if the model's own size differs by more than 5%.
- PROD-02.3 Models over about 100,000 triangles get a warning.

#### PROD-03 Product library. `Planned`
- PROD-03.1 Shows every product in the project, how many times each is placed, and in which rooms.
- PROD-03.2 Editing a product's size or price updates every placed copy.

#### PLACE-01 Place an item. `Planned`
- PLACE-01.1 Drag from the library or click to place; the item lands on the floor (or wall, for wall items like mirrors and shelves).

#### PLACE-02 Move by dragging, with smart snapping. `Planned`
- PLACE-02.1 Items snap flush to walls, into corners, and to other items' edges and centres when close; guide lines show what it snapped to. Alt turns snapping off.
- PLACE-02.2 While dragging, live measurements show the distance to the nearest walls (and to the nearest item) on each side.
- PLACE-02.3 Arrow keys nudge 10 mm; Shift+arrow nudges 100 mm.

#### PLACE-03 Rotate in any direction. `Planned`
- PLACE-03.1 Each item rotates on its own. Spinning around (as seen from above) snaps every 15°; Shift for free rotation; the angle can be typed.
- PLACE-03.2 Items can also be tilted forwards/backwards and sideways (for example a mirror leaning on a wall), from the side panel or with tilt handles.

#### PLACE-04 Exact position. `Planned`
- PLACE-04.1 Clicking any live measurement lets you type an exact distance, and the item moves exactly there.
- PLACE-04.2 The side panel shows position, height off the floor and angles, all editable.

#### PLACE-08 Optional floor grid. `Planned`
- PLACE-08.1 A grid can be switched on over the floor (and over a wall when facing it), with a size you choose (5 cm, 10 cm, 25 cm, 50 cm, or imperial equivalents). Items then also snap to the grid.

#### PLACE-09 Stack products. `Planned`
- PLACE-09.1 Dragging an item over another item's top surface (table, sideboard, shelf, bed) drops it onto that surface.
- PLACE-09.2 A stacked item moves, rotates, duplicates and deletes with what it sits on (with a choice to keep it when the item below is deleted).
- PLACE-09.3 Stacked items do not count as clashes.

#### PLACE-10 Layer decor. `Planned`
- PLACE-10.1 Decor can sit in front of other decor or wall items (a vase in front of a painting, partly covering it) and shows correctly overlapped in 2D, 3D and renders.
- PLACE-10.2 "Bring forward" and "Send back" (nudge towards or away from the wall) adjust layering precisely.

#### PLACE-05 Height and wall items. `Planned`
- PLACE-05.1 Items can be raised off the floor (shelves, wall lights, pictures) by typing a height.

#### PLACE-06 Duplicate, align, lock, hide, delete. `Planned`
- PLACE-06.1 Duplicate places a copy 100 mm offset; align lines selected items up by edge or centre; locked items can't be moved by dragging.

#### PLACE-07 Multi-select and group. `Planned`
- PLACE-07.1 Select several items (drag a box, or Ctrl/Cmd+click) and move or rotate them together.

#### FIT-01 Clash warnings. `Planned`
- FIT-01.1 Items overlapping each other, walls, or fixed features are outlined red, with a short reason on hover. Rugs, stacked items (`PLACE-09`) and layered decor (`PLACE-10`) don't count as clashes.

#### FIT-02 Walkways. `Planned`
- FIT-02.1 Paths narrower than the minimum walkway (900 mm default, set in Settings) between items or between items and walls are shaded amber.

#### FIT-03 Swing and pull-out clearance. `Planned`
- FIT-03.1 Door swings, and front clearance set on a product (for example wardrobe doors 600 mm, drawers 500 mm), are shaded amber when blocked.

#### FIT-04 Tape measure. `Planned`
- FIT-04.1 Measure between any two points; with two items selected, shows the shortest gap between them.

### Phase 4: Finishes and lighting

#### FIN-01 Paint. `Planned`
Colour (picker, hex code, or brand name + code typed in by the user), finish (matt, silk, gloss), coats, coverage (m² per litre).
- FIN-01.1 Litres needed = (wall area − openings) × coats ÷ coverage, plus 10% waste, rounded up to the tin sizes entered.

#### FIN-02 Wallpaper. `Planned`
Pattern image, roll width and length, pattern repeat.
- FIN-02.1 Rolls needed are calculated drop by drop accounting for pattern repeat and openings, and match the test cases.

#### FIN-03 Flooring. `Planned`
Wood, tile, laminate, carpet, vinyl, with picture, plank or tile size and laying direction.
- FIN-03.1 Area plus waste (10% default, 15% for diagonal laying) is shown in m² or ft².

#### FIN-04 Ceiling and trim. `Planned`
- FIN-04.1 Ceiling, skirting and door/window frames can each get a finish.

#### FIN-05 Apply finishes. `Planned`
- FIN-05.1 Apply to one wall, selected walls, or all walls; changes show in 3D within a second.

#### LIGHT-01 Light fittings. `Planned`
Ceiling, pendant, wall, floor lamp, table lamp, spots, strip. Brightness (lumens) and warmth (2700K to 6500K).
- LIGHT-01.1 Lights show their glow in 3D and can be switched on/off individually.

#### LIGHT-02 Daylight. `Planned`
- LIGHT-02.1 Time of day and which way the room faces (compass direction) change daylight through windows.

#### LIGHT-03 Performance. `Planned`
- LIGHT-03.1 With up to 12 lights on, the 3D view stays smooth on the Surface Pro 9 (lower-quality live shadows are used automatically if needed).

### Phase 5: Costs

#### COST-01 Cost sheet. `Planned`
- COST-01.1 Lists every placed product one by one (name, room, quantity, unit price, line total, shop link), then subtotals per room and a grand total for the project. Finish quantities (paint, wallpaper, flooring) are listed too.
- COST-01.2 Missing prices are shown clearly as "No price yet", not as zero.

#### COST-02 Extra lines and budget. `Planned`
- COST-02.1 Add custom lines (labour, delivery, quotes); set a budget; see over/under.

#### COST-03 Excel export. `Planned`
- COST-03.1 Exports a formatted `.xlsx` into the project's `deliverables/` folder with a summary sheet (totals per room) and a detail sheet (every product listed one by one, then added up); totals in Excel match PLOP's exactly.

#### COST-04 Compare options. `Planned`
- COST-04.1 Costs of two design options shown side by side with the difference.

### Phase 6: Import from links and photos

#### IMPORT-01 Read a shop link. `Planned`
PLOP fetches the page only when you press "Read link". It reads the standard product information that most shops publish for search engines (name, price, currency, pictures, brand, sometimes dimensions). It does not use AI and does not guess.
- IMPORT-01.1 Found information pre-fills the product form; everything stays editable.
- IMPORT-01.2 Pictures are downloaded into `products/` so the project works offline afterwards.
- IMPORT-01.3 If nothing can be read (page blocked, no data, no internet), PLOP says so in one sentence and opens the empty form with the link saved.

#### IMPORT-02 Product from a photo. `Planned`
- IMPORT-02.1 A dropped photo becomes the product picture; the user types the size; the 3D shape uses the chosen simple shape with the photo on its preview card.

#### IMPORT-03 Product file import. `Planned`
- IMPORT-03.1 A 3D model downloaded from a manufacturer can be attached as in `PROD-02.2`.

### Phase 7: Visualise

#### PHOTO-01 Photo match (same angle for before and after). `Planned`
How it works: the user marks 4 to 6 room points PLOP already knows on the photo (for example floor corners, ceiling corners, door edges). Because PLOP knows exactly where those points are in the room, it calculates the camera's position, angle and lens from them. This is straightforward geometry, not AI. The user can fine-tune by dragging with the photo shown see-through over the 3D view.
- PHOTO-01.1 After matching, the room's edges in 3D line up with the photo within a few pixels for a photo taken with a normal (1x) phone lens.
- PHOTO-01.2 Each matched photo becomes a saved view you can jump to.
- PHOTO-01.3 If the points don't fit well (for example, the measurements or the points marked are off), PLOP says which point looks wrong.

#### OPT-01 Design options. `Planned`
- OPT-01.1 Duplicate a room's design as a new option; switch between options; the room shape is shared, the furniture and finishes are per option.

#### REND-01 Saved camera views. `Planned`
- REND-01.1 Save, name, and return to 3D camera views.

#### REND-02 High-quality render. `Planned`
- REND-02.1 Renders a saved view with realistic light and soft shadows, progressively improving, with progress and a cancel button; saves a PNG to `renders/`.
- REND-02.2 The app remains usable while rendering.

#### REND-03 Before and after (deliverable). `Planned`
- REND-03.1 For each matched photo, PLOP renders the "after" from exactly the same angle, at the same size and shape as the photo.
- REND-03.2 A slider compares before and after on screen.
- REND-03.3 Downloads: the before and after as separate images, and one combined side-by-side image, saved into the project's `deliverables/` folder.

---

## 8. Not in scope for now (`Later`)

- Measuring a room from photos.
- Typing instructions like "put the sofa against the long wall" (natural-language placement).
- Joining multiple rooms into a whole-home plan.
- Dark theme.
- AI-generated images or 3D models.
- Shared/online projects.

## 9. Open questions for Keerthi

1. **Folders inside a project:** is Project then Rooms enough, or do you also want a level in between, like floors ("Ground floor", "First floor") or groups you name yourself?
2. **Whole-home plan:** should rooms stay separate, or do you eventually want them joined into one floor plan of the whole house? (Currently `Later`.)
3. **Paint brands:** is typing a brand's colour name and code enough for now, or do you want built-in colour charts for specific brands later?
4. **Look and feel:** saved for review round 3.
