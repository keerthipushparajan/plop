// APP-08.1: the whole opening lasts no more than about 1.5 s. The screen starts sliding
// away at SLIDE_START_MS and is gone by TOTAL_MS. Keep in step with --opening-* tokens.
export const SLIDE_START_MS = 1200;
export const SLIDE_MS = 300;
export const TOTAL_MS = SLIDE_START_MS + SLIDE_MS;
// APP-08.3: with reduce-motion on, the wordmark fades in and out instead.
export const REDUCED_TOTAL_MS = 1200;
// The full stop touches down about halfway through its drop (see --opening-dot-delay).
export const DOT_LANDS_MS = 850;
