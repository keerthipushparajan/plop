// APP-08.1: the whole opening lasts about 2.5 s, slow enough to hear each letter's note
// (APP-10.5). The screen starts sliding away at SLIDE_START_MS and is gone by TOTAL_MS.
// Keep in step with the --opening-* tokens.
export const SLIDE_START_MS = 2150;
export const SLIDE_MS = 300;
export const TOTAL_MS = SLIDE_START_MS + SLIDE_MS;
// APP-08.3: with reduce-motion on, the wordmark fades in and out instead.
export const REDUCED_TOTAL_MS = 1200;
// APP-10.5: each letter touches down about halfway through its drop (--opening-letter-drop
// 420 ms, letters --opening-letter-gap 220 ms apart).
export const LETTER_LANDS_MS = [230, 450, 670, 890] as const;
// The full stop touches down about halfway through its drop (--opening-dot-delay 1150 ms).
export const DOT_LANDS_MS = 1380;
// The splash starts at --opening-splash-delay.
export const SPLASH_MS = 1550;
