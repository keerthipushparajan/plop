# PLOP

**plop.** A free, offline Windows desktop app (Mac later) that lets you recreate your real rooms and see how the products you've been eyeing look in them: exact 2D plans and 3D rooms, precise placement, paint, tiles and lighting, before-and-after pictures, and a cost sheet. No design software knowledge needed.

## Where it is now (0.45.0, 31 December 2026)

- **Built:** projects and rooms (rectangle, L-shape, wall by wall, open sides); doors, windows, fixed features and sockets, with copy and paste and dragging their sides; 2D plan and 3D view; a shared product library with cartoons made from product photos; placing, stacking, hanging and fit checks; paint, wallpaper, tiles, wood and curtains; lights and time of day; flowers; room photos; running totals; the cost sheet with a budget and an Excel file; design options with a favourite, compared side by side.
- **Also built:** reveal!, a realistic picture of the room from inside or outside, by day or night, with a line that slides from the design to the picture; feng shui and vastu hints, switched on in settings.
- **And:** a list of products with their links, ready to copy into a video description.
- **And:** a before and after for every photo of the room, after clearing out the things that were in it.
- **And:** a PowerPoint deck of how the room came together, step by step.
- **Not built yet:** Pack project.

## Start here

- [Product spec](docs/PRODUCT_SPEC.md): what PLOP does. The single source of truth.
- [How we change PLOP](docs/CHANGE_PROCESS.md): how to ask for a change and how it gets built safely.
- [How PLOP is built](docs/HOW_PLOP_IS_BUILT.md): plain-language guide to the technical side.
- [Vision notes](docs/VISION_NOTES.md): Keerthi's own brainstorm words.
- [Requests inbox](docs/REQUESTS.md): drop ideas here.
- [Status](docs/STATUS.md): open problems, builds waiting to be tried, unanswered questions.
- [Decision log](docs/DECISIONS.md): why things are the way they are.
- [Changelog](CHANGELOG.md): what changed, version by version.
- [CLAUDE.md](CLAUDE.md): the engineering rules every build session follows.

## For developers

```
npm install
npm run dev        # run plop. with live reload
npm run check      # lint, type check, unit tests
npm run build && npx playwright test   # journey tests on the real app (Linux needs xvfb-run)
npm run dist:win   # portable Windows test build in dist/
```

Code layout and rules: see [CLAUDE.md](CLAUDE.md) section 5.
