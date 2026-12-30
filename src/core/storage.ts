// APP-09.4: how much space plop. uses, in plain groups.

export type StorageGroup = 'photos' | 'design' | 'backups' | 'deliverables';
export const STORAGE_GROUPS: readonly StorageGroup[] = ['photos', 'design', 'backups', 'deliverables'];

const PICTURE = /\.(jpe?g|png|webp|gif|heic|bmp|tiff?)$/i;

/** Sorts one file of a project (path relative to the project folder, "/" separated). */
export function storageGroup(relativePath: string): StorageGroup {
  const [top] = relativePath.split('/');
  if (top === 'backups') return 'backups';
  // REND-04.7: reveal pictures live in renders/.
  if (top === 'deliverables' || top === 'renders') return 'deliverables';
  if (PICTURE.test(relativePath)) return 'photos';
  return 'design';
}

/** "0 bytes", "12 KB", "3.4 MB", "1.2 GB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${value < 10 ? value.toFixed(1).replace(/\.0$/, '') : Math.round(value)} ${units[unit]}`;
}
