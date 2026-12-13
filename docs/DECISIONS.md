# Decision log

Short record of decisions that shape PLOP, and why. Newest at the bottom. To revisit one, add a request in `docs/REQUESTS.md`.

| # | Date | Decision | Why |
|---|---|---|---|
| 1 | 2026-12-10 | Electron + React + TypeScript desktop app | Runs on Windows and Mac from one codebase; huge free ecosystem; TypeScript catches mistakes early. |
| 2 | 2026-12-10 | Three.js for 3D, SVG for the 2D plan | Free (MIT), mature, run well on integrated graphics like Iris Xe; SVG gives crisp, exact plans. |
| 3 | 2026-12-10 | Project = a normal folder with a JSON design file | Users can see, copy and back up their work; no database to corrupt; portable between computers. |
| 4 | 2026-12-10 | Millimetres everywhere internally | One unit means no conversion drift; display converts to whatever the user prefers. |
| 5 | 2026-12-10 | ExcelJS for cost export; Vitest + Playwright for tests | Free and permissive licences; work offline. |
| 6 | 2026-12-10 | Fully offline, no AI, no paid services | PLOP must be free and private; accuracy comes from measurements, not guesses. |
| 7 | 2026-12-10 | Manual room dimensions first; photo measurement later | Typed measurements are exact and reliable; photo measurement is hard to make accurate. |
| 8 | 2026-12-10 | Grid click-to-place, drag, rotate and exact typing instead of natural-language placement | Predictable and precise without AI. |
| 9 | 2026-12-10 | Link import reads only standard structured product data, with manual fallback | Works offline-first and without AI; never blocks the user. |
| 10 | 2026-12-10 | Dropped shop-link reading and 3D model file import; products come in only from photos plus typed dimensions, price and notes | Keerthi's call: keep product entry simple and fully offline. Supersedes #9. |
| 11 | 2026-12-10 | Product library shared across all projects, with a copy kept inside each project that uses a product | Add once, use anywhere, while every project folder stays complete and portable. |
| 12 | 2026-12-10 | Look and feel: retro editorial studio (oat paper, tomato main action, sage/butter/violet accents, cobalt selection; Fraunces, Space Grotesk, JetBrains Mono) | From Keerthi's moodboard. The fonts are free under the SIL Open Font License, which is fine for bundling. |
| 13 | 2026-12-10 | Wordmark "plop." in Shrikhand (free, SIL OFL), tomato letters with a cobalt full stop | Keerthi asked for lowercase, a full stop in another colour, and a fun, bubbly, retro editorial feel. Supersedes the olive and outline version. |
| 14 | 2026-12-10 | Autosave plus Ctrl+S; autosave and backups write text only; images deduplicated by content; temporary renders in a capped cache; projects refer to library products, and "Pack project" bundles them for moving | Keerthi wants no clutter: keep originals, design files and downloaded deliverables only. |
| 15 | 2026-12-10 | Changing a project's currency converts prices using a rate the user types | PLOP is offline, so it can't look rates up. |
| 16 | 2026-12-10 | Build tools: electron-vite (Vite) to build, electron-builder to package, zod to check data from disk, Fontsource packages for the bundled fonts (all MIT, fonts SIL OFL) | Free, widely used, fast builds; one portable Windows .exe per test version. |
| 17 | 2026-12-10 | Test versions for Keerthi are a single portable Windows .exe (no installer) attached in the project chat | Keerthi can't open GitHub links; a portable file runs with a double-click and leaves nothing behind. Not code-signed yet, so Windows shows a "protected your PC" warning the first time. |
| 18 | 2026-12-10 | plop. switches off Electron's spell-check dictionary download and blocks every web request | Keeps the "no network requests at all" promise; found by watching network traffic during tests. |
| 19 | 2026-12-10 | Undo keeps whole room states rather than hand-written undo steps; each edit is still a named command | The room is small plain data, so keeping states is exact, simple and fast, and every command gets undo for free. |
| 20 | 2026-12-10 | The room file format (version 1) describes every Phase 2 part at once: shapes, doors and windows, fixed features, sockets and lights, photos | Later room-builder steps then add screens without changing the file format or needing a migration. |
| 21 | 2026-12-10 | A PR can merge on the Windows tests alone when GitHub has no Mac machine free, if Keerthi agrees on that PR | GitHub's Mac machines kept not starting. Windows is what Keerthi uses; the Mac check runs again on the next change. |
| 22 | 2026-12-12 | 3D view built with Three.js (MIT) and its OrbitControls, drawn flat (no lighting or shadows) with ink outlines, to match the room builder mockup | Light and fast on the Surface Pro 9's built-in graphics, and it looks like the approved mockup. Realistic lighting comes with renders later. |
| 23 | 2026-12-12 | The library is one file (`Documents/PLOP Library/library.plop.json`) plus a `photos/` folder where each picture is stored once; rooms point to library products by id. A product deleted from the library is only hidden, so rooms that use it keep it | Matches decision 14 and PROD-03.3: no picture is stored twice, and nothing in a room disappears. Pack project (later) bundles the products a project uses. |
| 24 | 2026-12-12 | Room file version 2 adds placed products (position in plan millimetres, height, turn). Version 1 rooms are upgraded on opening, after a backup | First real use of the migration rules in CLAUDE.md section 7. |
| 25 | 2026-12-13 | Room file version 3 remembers dismissed fit warnings per placed product | FIT-06.4: "I know, that's fine" must stay dismissed after closing the room. |
| 26 | 2026-12-13 | Cartoon products are built from rounded furniture shapes sized exactly to the product and coloured by plain pixel maths on its photo (main, accent, trim, light, edge colours; background and home-photo wall and floor left out; patterned middles repeated). No AI, no 3D model files | Keerthi's cartoon idea (VIEW-05). A photo can't become a 3D shape without AI, so shapes come from the product's shape or category. Realistic pictures come later from Reveal (REND-04). |
