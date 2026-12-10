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
