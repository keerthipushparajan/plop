# PLOP product spec

**Spec version:** 1.0 (first draft, awaiting Keerthi's review)
**Status:** Nothing is built yet. Every item below is `Planned`.

This document is the single source of truth for what PLOP does. If it is not written here, PLOP does not do it. If PLOP does something different from what is written here, that is a bug.

---

## How to read and edit this document

- **Journeys** (section 6) describe what a person does, step by step, in everyday words.
- **Features** (section 7) describe how each piece works: what you see, the rules, and the **acceptance checks** that prove it works.
- Every feature has an ID such as `ROOM-03`. Every check has an ID such as `ROOM-03.2`. Tests in the code carry the same IDs, so you can always trace a promise in this document to the test that proves it.
- Each feature has a **status**:
  - `Planned`: agreed, not started.
  - `Building`: in progress (may be hidden behind a switch in the app).
  - `Done`: built, tested, in the app.
  - `Proposed`: a change suggested but not yet agreed by Keerthi.
  - `Later`: a good idea, parked.
- **To change anything**, follow `docs/CHANGE_PROCESS.md`. The short version: tell Claude in words, or edit this file directly, or drop a note in `docs/REQUESTS.md`. Claude will update this spec first and show you before touching code.

---

## 1. What PLOP is

PLOP is a free Windows desktop app (Mac later) that lets anyone redesign a real room without CAD skills. You type in your room's real measurements, PLOP builds an accurate 2D floor plan and 3D model, you add real furniture and decor from shops (by link, photo, or typing the details), arrange it precisely, try paint, wallpaper, floors and lights, see realistic pictures of the result, and get a full cost sheet.

### What PLOP is not

- Not an AI image generator. Every picture comes from an accurate, measured 3D model.
- Not a cloud service. No account, no subscription, no internet needed (except when you ask PLOP to read a shop link).
- Not a professional CAD tool. No technical drawing knowledge needed.

### Product principles (used to settle any design argument)

1. **Accurate first.** A sofa that fits in PLOP fits in the room.
2. **Obvious over clever.** If a first-time user needs a tutorial, the design is wrong.
3. **Your files, your computer.** Everything lives in normal folders you can see, copy and back up.
4. **Nothing is ever lost.** Autosave, undo, backups.
5. **Beautiful and calm.** The app should feel like a pleasure to spend an evening in.

## 2. Who uses it

- **Primary:** a homeowner or renter redesigning a room, with a tape measure and some shop links, and no design software experience.
- **Secondary:** a hobbyist decorator helping friends, who manages several projects.

## 3. Words we use (glossary)

| Word | Meaning in PLOP |
|---|---|
| Project | One design job, for example "Flat in Leeds" or "Mum's living room". Has its own folder on disk. Can hold several rooms. |
| Room | One space with walls, floor and ceiling, built from real measurements. |
| Wall | One straight wall section between two corners. |
| Opening | A door, window or open archway in a wall. |
| Fixed feature | Something in the room you can't move: radiator, column, beam, fireplace, built-in cupboard, socket, switch. |
| Item | A piece of furniture or decor placed in a room. |
| Product | The shop record behind an item: name, size, price, link, pictures, 3D model. One product can be placed many times. |
| Finish | What covers a surface: paint, wallpaper, tiles, wood floor, carpet. |
| Design option | A saved variation of a room (for example "Option A: green sofa", "Option B: grey sofa"). |
| Render | A high-quality picture of a 3D view, saved as an image. |
| Clearance | Free space needed around or in front of something (walkways, door swings, drawer pull-out). |

## 4. Rules that apply everywhere

### 4.1 Measurements
- You can work in **metric** (mm, cm, m) or **imperial** (feet and inches). Chosen in Settings, changeable any time, and nothing is lost when switching.
- Any measurement box accepts what people naturally type: `3.2m`, `320 cm`, `3200` (uses your default unit), `10' 6"`, `10ft 6in`, `10 6` (in imperial mode, feet then inches).
- PLOP shows measurements to the nearest millimetre (metric) or nearest 1/8 inch (imperial).
- Behind the scenes everything is stored in millimetres, so switching units never causes rounding drift.

### 4.2 Saving and safety
- PLOP saves automatically a moment after every change. There is no "Save" button to forget. The title bar shows "Saved" or "Saving...".
- Undo and redo (Ctrl+Z / Ctrl+Y on Windows; Cmd on Mac) work for every change to the design, with at least 200 steps.
- PLOP keeps rolling backups in the project's `backups` folder (the last 20 saves plus one per day for 30 days).
- If PLOP or the computer crashes, the next launch reopens the project as it was at the last autosave.

### 4.3 Money
- Each project has a currency (chosen when the project is created, defaulting to the one in Settings).
- Prices are stored exactly (in whole pennies/paise/cents), so totals never show rounding errors.

### 4.4 Look and feel (initial direction, for Keerthi to shape)
- Calm, warm, light interface with generous white space; the room is the hero, controls stay quiet around it.
- A light theme first; a dark theme later (`Later`).
- One clear accent colour for actions; muted neutrals elsewhere.
- Clear, readable type at Surface Pro 9 screen size; works with touch and pen as well as mouse.
- All of this lives in one "design tokens" file, so the whole look can change in one place.

### 4.5 Works offline, free
- PLOP never needs the internet, except to read a shop link you paste (`IMPORT-01`), and only when you press "Read link".
- No account, no sign-in, no tracking.

## 5. The app at a glance (screens)

| Screen | What it is for |
|---|---|
| **Home** | See all your projects as picture cards, create a new one, open, rename, duplicate, delete. |
| **Project overview** | One project: its rooms, products, photos, renders and total cost at a glance. |
| **Room editor** | The main workspace. Big canvas showing the 2D plan, the 3D view, or both side by side. A toolbar on the left (tools), a properties panel on the right (whatever is selected), a bottom bar for views, options and zoom. |
| **Product library** | All products in this project: add, edit, see where each is used. |
| **Finishes library** | Paints, wallpapers, floors and materials used in this project. |
| **Costs** | The cost sheet for the project, with budget and Excel export. |
| **Renders and compare** | Saved camera views, renders, and before/after comparisons. |
| **Settings** | Units, currency, where projects are stored, default clearances, performance options. |

## 5a. What a project looks like on disk

Each project is a normal folder. By default projects live in `Documents/PLOP Projects/` (changeable in Settings).

```
PLOP Projects/
  Mums Living Room/
    project.plop.json      The design itself: rooms, items, finishes, costs, settings
    photos/                Photos of the real room you added
    products/              Product pictures and saved product details
    models/                3D model files for products
    textures/              Wallpaper, floor and material images
    renders/               Pictures PLOP has rendered for you
    reports/               Cost sheets exported to Excel
    backups/               Automatic backups of project.plop.json
```

- You can copy, zip, email or move a project folder to another computer (Windows or Mac) and it opens exactly the same. Everything inside refers to files by their place *within* the project folder.
- PLOP only ever writes inside the project folder and its own settings area.

---

## 6. User journeys

Each journey lists the steps, the features it uses, and what "it works" means from the user's point of view. Each journey has an end-to-end test.

### J1. First launch
1. Open PLOP. A short welcome screen asks two things: metric or imperial, and your currency. Both have sensible defaults and can be changed later.
2. You land on Home, which shows an empty state with one big "New project" button and a one-line explanation.

Uses: `APP-01`, `APP-05`.
**Done when:** a new user reaches an empty Home in under a minute without reading any help.

### J2. Create a project and build a room from measurements
1. Press "New project", type a name ("Mum's living room"). PLOP creates the folder.
2. PLOP asks "What shape is the room?" with picture choices: Rectangle, L-shape, Custom.
3. **Rectangle:** type length, width and ceiling height. The room appears instantly in 2D and 3D.
4. **L-shape:** type the six wall lengths shown on a labelled diagram.
5. **Custom:** walk round the room wall by wall: type each wall's length and the turn at each corner (90° by default, any angle allowed). Or draw on the grid by clicking corners, then correct the lengths by typing.
6. If the walls don't quite meet (common with real tape measurements), PLOP shows the gap and offers to adjust the last wall.
7. Optionally attach photos of the real room for reference.

Uses: `PROJ-01`, `ROOM-01` to `ROOM-06`.
**Done when:** a rectangular room can be created in under 2 minutes, and every dimension shown in PLOP equals what was typed.

### J3. Add doors, windows and fixed features
1. Pick "Door" (or Window, Archway, Radiator, Column, etc.) from the toolbar.
2. Click on a wall to drop it there. Then type its width, height, distance from the nearest corner, and (for windows) the height from the floor.
3. For doors, choose the hinge side and which way it swings; the swing arc shows on the plan.

Uses: `OPEN-01` to `OPEN-04`, `FIX-01`.
**Done when:** openings sit exactly where typed, cannot overlap each other or run past a wall end, and appear correctly in 2D and 3D.

### J4. Add products and arrange furniture
1. Open the product library and add a product: type its name, width, depth, height and price, and optionally add a picture, a link and a 3D model file. (Or import from a link or photo, see J8.)
2. Drag the product into the room, or select it and click on the plan to place it.
3. Move it by dragging (it snaps to walls and to other items), rotate with the handle (snaps every 15°, hold Shift for free rotation), or type exact numbers: distance from a wall, angle.
4. Duplicate, lock, hide, or delete items. Arrange in 2D or 3D, whichever feels easier.

Uses: `PROD-01` to `PROD-03`, `PLACE-01` to `PLACE-07`.
**Done when:** an item can be placed to the exact millimetre by typing, and dragging feels smooth and predictable.

### J5. Check that everything fits
1. PLOP marks items that overlap each other, a wall, or a fixed feature in red.
2. Walkways narrower than the minimum (900 mm by default) are shaded amber.
3. Door swings and drawer or wardrobe-door clearances that are blocked are shaded amber.
4. The tape measure tool measures any two points, or the gap between two items.

Uses: `FIT-01` to `FIT-04`.
**Done when:** every overlap and blocked clearance in a test room is flagged, and nothing that fits is wrongly flagged.

### J6. Try paint, wallpaper, floors and lighting
1. Click a wall, floor or ceiling and pick a finish: paint colour (from a palette, a colour code, or a brand's colour name and code typed in), wallpaper (a picture of the pattern plus roll size), floor (wood, tile, carpet, with a picture and plank or tile size).
2. Apply to one wall (accent wall) or all walls at once.
3. Add lights: ceiling light, pendant, wall light, lamp, spotlights, strip lights. Set brightness and warmth (colour temperature).
4. Switch time of day (morning, midday, evening, night) to see daylight through the windows change.
5. PLOP works out quantities: litres of paint, rolls of wallpaper, square metres of flooring, including waste.

Uses: `FIN-01` to `FIN-05`, `LIGHT-01` to `LIGHT-03`.
**Done when:** finishes show in 3D within a second and quantities match a hand calculation in the test cases.

### J7. Cost it up and export
1. Open Costs. Every placed product and every finish quantity is already listed with its price.
2. Add your own lines (labour, delivery, a decorator's quote).
3. Set a budget and see how far over or under you are.
4. Compare design options side by side.
5. Export to Excel. The file lands in the project's `reports` folder and opens in Excel.

Uses: `COST-01` to `COST-04`.
**Done when:** the Excel totals exactly equal PLOP's totals, and the file opens in Excel and in free spreadsheet apps.

### J8. Import a product from a link or a photo
1. Paste a shop link and press "Read link". PLOP reads the product's name, price, pictures and, where the shop provides them, dimensions.
2. PLOP shows everything in an editable form. You check, correct, and fill anything missing (very often the dimensions).
3. Or drop in a photo of a product. PLOP uses it as the product's picture; you type the size. In 3D it appears as a simple shape in the right size, with the photo shown on its label.
4. If a link can't be read, PLOP says so plainly and opens the same form for manual entry. Nothing is ever lost.

Uses: `IMPORT-01` to `IMPORT-03`.
**Done when:** links from shops that publish standard product data fill the form, and every other link falls back gracefully to the manual form.

### J9. See it for real: renders and before/after
1. Move the 3D camera to a nice view and save it ("view from sofa").
2. Press "Render" for a high-quality picture with soft shadows and realistic light. A progress bar shows; you can keep working or cancel.
3. The picture saves to `renders/`.
4. Compare: a slider between a photo of the real room and the render from the same angle, or between two design options.

Uses: `VIEW-01`, `REND-01` to `REND-03`, `OPT-01`.
**Done when:** a render of a typical room finishes on the Surface Pro 9 within a few minutes and looks clearly more realistic than the live 3D view.

### J10. Manage, back up and move projects
1. From Home: rename, duplicate, delete (to the Recycle Bin / Trash, never permanently), or show the project folder in Explorer / Finder.
2. Restore from a backup in Project overview.
3. Copy the project folder to another computer, including a Mac, and open it there.

Uses: `PROJ-01` to `PROJ-05`.
**Done when:** a project created on Windows opens identically on a Mac in a CI test.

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
- PROJ-01.1 Creating "Mum's living room" creates a folder with a safe name (valid on Windows and Mac) and the standard subfolders.
- PROJ-01.2 Two projects can't end up with the same folder; PLOP adds " (2)" and so on.

#### PROJ-02 Open, rename, duplicate. `Planned`
- PROJ-02.1 Renaming updates the project's name and folder name together.
- PROJ-02.2 Duplicating copies everything except backups.

#### PROJ-03 Delete. `Planned`
- PROJ-03.1 Delete asks for confirmation and moves the folder to the Recycle Bin / Trash; it is never permanently deleted by PLOP.

#### PROJ-04 Show in folder. `Planned`
- PROJ-04.1 Opens the project folder in Explorer (Windows) or Finder (Mac).

#### PROJ-05 Portable projects and versions. `Planned`
- PROJ-05.1 A project folder moved to another computer or drive opens with all pictures and models intact.
- PROJ-05.2 A project saved by an older PLOP opens in a newer PLOP, upgraded automatically, with the original backed up first.
- PROJ-05.3 A project saved by a newer PLOP than the one installed shows a clear message asking to update PLOP, and is not changed.

### Phase 2: Room builder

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

#### ROOM-06 Reference photos. `Planned`
- ROOM-06.1 Photos dropped onto a room are copied into `photos/` and shown in a strip; the originals are untouched.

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
- VIEW-01.1 Toggle 2D, 3D, or side by side. Selecting something in one selects it in the other.
- VIEW-01.2 2D shows wall lengths and item dimensions; labels never overlap unreadably.
- VIEW-01.3 3D: orbit, pan, zoom with mouse, touch or pen; a "walk" mode at eye height (1600 mm default).
- VIEW-01.4 The near walls fade out automatically in 3D so you can see inside the room.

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

#### PLACE-02 Move by dragging. `Planned`
- PLACE-02.1 Items snap flush to walls and to other items' edges when close (within 50 mm on screen-scale); Alt turns snapping off.
- PLACE-02.2 Arrow keys nudge 10 mm; Shift+arrow nudges 100 mm.

#### PLACE-03 Rotate. `Planned`
- PLACE-03.1 Rotation handle snaps every 15°; Shift for free rotation; the angle can be typed.

#### PLACE-04 Exact position. `Planned`
- PLACE-04.1 The properties panel shows the item's distance to the nearest wall on each side; typing a distance moves it exactly.

#### PLACE-05 Height and wall items. `Planned`
- PLACE-05.1 Items can be raised off the floor (shelves, wall lights, pictures) by typing a height.

#### PLACE-06 Duplicate, align, lock, hide, delete. `Planned`
- PLACE-06.1 Duplicate places a copy 100 mm offset; align lines selected items up by edge or centre; locked items can't be moved by dragging.

#### PLACE-07 Multi-select and group. `Planned`
- PLACE-07.1 Select several items (drag a box, or Ctrl/Cmd+click) and move or rotate them together.

#### FIT-01 Clash warnings. `Planned`
- FIT-01.1 Items overlapping each other, walls, or fixed features are outlined red, with a short reason on hover. Rugs and items that are meant to sit under/on others (rug under table, lamp on side table) don't count as clashes.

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
- COST-01.1 Lists every placed item (quantity × price) and every finish quantity × unit price, grouped by room and category.
- COST-01.2 Missing prices are shown clearly as "No price yet", not as zero.

#### COST-02 Extra lines and budget. `Planned`
- COST-02.1 Add custom lines (labour, delivery, quotes); set a budget; see over/under.

#### COST-03 Excel export. `Planned`
- COST-03.1 Exports a formatted `.xlsx` into `reports/` with a summary sheet and a detail sheet; totals in Excel match PLOP's exactly.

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

#### OPT-01 Design options. `Planned`
- OPT-01.1 Duplicate a room's design as a new option; switch between options; the room shape is shared, the furniture and finishes are per option.

#### REND-01 Saved camera views. `Planned`
- REND-01.1 Save, name, and return to 3D camera views.

#### REND-02 High-quality render. `Planned`
- REND-02.1 Renders a saved view with realistic light and soft shadows, progressively improving, with progress and a cancel button; saves a PNG to `renders/`.
- REND-02.2 The app remains usable while rendering.

#### REND-03 Before and after. `Planned`
- REND-03.1 A slider compares a room photo with a render, or two options' renders.
- REND-03.2 The before/after picture can be exported as an image.

---

## 8. Not in scope for now (`Later`)

- Measuring a room from photos.
- Typing instructions like "put the sofa against the long wall" (natural-language placement).
- Joining multiple rooms into a whole-home plan.
- Dark theme.
- AI-generated images or 3D models.
- Shared/online projects.

## 9. Open questions for Keerthi

1. **Currency:** which currency should be the default? (Each project can still pick its own.)
2. **Units:** metric or imperial as the default?
3. **Look and feel:** any apps, websites or interiors whose feel you love? A few screenshots in `docs/REQUESTS.md` would help set the colour and type tokens.
4. **Paint brands:** is typing a brand's colour name and code enough for now, or do you want built-in colour charts for specific brands later?
