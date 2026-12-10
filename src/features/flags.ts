// Switches for unfinished features (CLAUDE.md 5.3). A feature that isn't ready stays false
// so half-built work can be merged safely.
export const flags = {
  projects: false, // PROJ-01..06: Phase 1 step 2
  settingsScreen: false, // APP-05: Phase 1 step 3
} as const;
