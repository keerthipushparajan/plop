import { openingFeature } from './opening';
import { soundFeature } from './sound';

// Every feature registers here with one line. Removing a feature = deleting its folder and
// its line below (CLAUDE.md 5.2).
export const features = [openingFeature, soundFeature] as const;
