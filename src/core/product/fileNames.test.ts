import { describe, expect, it } from 'vitest';
import { nameFromFile } from './fileNames';

describe('PROD-05.2 names from photo file names', () => {
  it('turns descriptive file names into product names, capitals as in the file (APP-12.2)', () => {
    expect(nameFromFile('arched-brass-mirror.jpg')).toBe('arched brass mirror');
    expect(nameFromFile('leopard_side_table.PNG')).toBe('leopard side table');
    expect(nameFromFile('C:\\Users\\k\\Pictures\\Velvet armchair.jpeg')).toBe('Velvet armchair');
    expect(nameFromFile('/Users/k/rattanPendant.webp')).toBe('rattan Pendant');
  });

  it('leaves camera and chat-app names blank, to be typed', () => {
    for (const f of ['IMG_2041.jpg', 'IMG20261213103344.jpg', 'DSC01234.JPG', 'PXL_20261213_101010123.jpg', 'WhatsApp Image 2026-12-13 at 10.02.11.jpeg', '20261213_101010.jpg', 'pasted 0a1b2c3d4e5f6789.png', 'Screenshot 2026-12-13.png', '.jpg']) {
      expect(nameFromFile(f), f).toBe('');
    }
  });
});
