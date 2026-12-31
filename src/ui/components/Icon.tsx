import './icon.css';

// Line icons drawn for the clearer room screen mockup (APP-11, VIEW-06). Always beside words.
const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  back: 'M15 5l-7 7 7 7',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  library: 'M4 4h5v16H4zM9 4h5v16H9zM15 5l4-1 3 15-4 1z',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  paint: 'M4 4h13v6H4zM17 7h3v5h-8v3M10.5 15h3v6h-3z',
  wallpaper: 'M6 3h12v18H6zM6 9c3-3 3 3 6 0s3 3 6 0M6 15c3-3 3 3 6 0s3 3 6 0',
  tiles: 'M4 4h16v16H4zM12 4v16M4 12h16',
  curtains: 'M3 4h18M5 4c0 7 0 11-1 16h5c1-5 1-9 0-16M19 4c0 7 0 11 1 16h-5c-1-5-1-9 0-16',
  light: 'M12 3v4M6 14a6 6 0 0112 0zM10 17a2 2 0 004 0',
  door: 'M6 21V3h12v18M3 21h18M14.5 12v1',
  photo: 'M4 7h4l2-3h4l2 3h4v12H4zM12 16a3.3 3.3 0 100-6.6 3.3 3.3 0 000 6.6',
  cross: 'M6 6l12 12M18 6L6 18',
  compare: 'M4 5h16v14H4zM12 3v18',
  allWalls: 'M3 8l9-5 9 5-9 5zM3 13l9 5 9-5',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z',
  ceiling: 'M3 6h18M6 6l-2 13M18 6l2 13',
  turnLeft: 'M5 10a7.5 7.5 0 1 1 .6 6M4.5 4.5V10H10',
  turnRight: 'M19 10a7.5 7.5 0 1 0-.6 6M19.5 4.5V10H14',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
