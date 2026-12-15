// PROD-05.2: a product's name guessed from its photo's file name, so a batch of photos named
// "arched-brass-mirror.jpg" needs no typing. Camera and chat-app names ("IMG_2041",
// "WhatsApp Image 2026-12-13 at 10.02.11") say nothing about the product, so they give "".

const CAMERA_NAMES = [
  /^(img|dsc|dscn|dscf|pxl|mvimg|photo|image|picture|screenshot|scan|p|dji|gopr)[\s_-]*[\d_ -]*$/i,
  /^whatsapp image/i,
  /^pasted [0-9a-f]+$/i,
  /^[\d\s_.-]+$/,
  /^(img|pxl)[_-]?\d{8}[_-]?\d+/i,
];

export function nameFromFile(fileName: string): string {
  const stem = fileName.replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]+$/i, '').trim();
  if (!stem || CAMERA_NAMES.some((re) => re.test(stem))) return '';
  const words = stem.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  if (!/[a-z]/i.test(words)) return '';
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 120);
}
