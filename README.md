# PLOP

**plop.** A free, offline Windows desktop app (Mac later) that lets you recreate your real rooms and see how the products you've been eyeing look in them: exact 2D plans and 3D rooms, precise placement, paint, tiles and lighting, before-and-after pictures, and a cost sheet. No design software knowledge needed.

## Start here

- [Product spec](docs/PRODUCT_SPEC.md): what PLOP does. The single source of truth.
- [How we change PLOP](docs/CHANGE_PROCESS.md): how to ask for a change and how it gets built safely.
- [How PLOP is built](docs/HOW_PLOP_IS_BUILT.md): plain-language guide to the technical side.
- [Vision notes](docs/VISION_NOTES.md): Keerthi's own brainstorm words.
- [Requests inbox](docs/REQUESTS.md): drop ideas here.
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
