import { PHOTO_ANGLES, type PhotoAngle } from '../../core/product/schema';
import { addProductStrings as t, ANGLE_NAMES } from './strings';

// PROD-01.10: the four photo boxes in Add product. Clicking a box picks it as the place the next
// pasted photo goes; browsing for a file and removing a photo have their own buttons in the box.

/** A photo in a slot: a library file ("photos/…") or a file just chosen (absolute path), with its preview. */
export type Slot = { value: string; thumb: string | null };

interface PhotoSlotsProps {
  photos: Partial<Record<PhotoAngle, Slot>>;
  /** Where the next pasted photo goes. */
  picked: PhotoAngle | null;
  /** "ctrl+v" or "⌘v". */
  pasteKeys: string;
  onPick: (angle: PhotoAngle) => void;
  onBrowse: (angle: PhotoAngle) => void;
  onRemove: (angle: PhotoAngle) => void;
}

export function PhotoSlots({ photos, picked, pasteKeys, onPick, onBrowse, onRemove }: PhotoSlotsProps) {
  return (
    <div className="add-product__slots">
      {PHOTO_ANGLES.map((a) => {
        const slot = photos[a], name = ANGLE_NAMES[a], isPicked = a === picked;
        return (
          <div key={a} className={`add-product__slot${slot ? ' is-full' : ''}${isPicked ? ' is-picked' : ''}`}>
            <button type="button" className="add-product__slot-pick" aria-pressed={isPicked} aria-label={slot ? t.replaceHere(name) : t.pasteHere(name)} onClick={() => onPick(a)}>
              {slot ? (slot.thumb ? <img src={slot.thumb} alt="" /> : <span className="add-product__slot-need">✓</span>) : <span className="add-product__slot-need">{t.slotEmpty[a]}</span>}
            </button>
            <span className="add-product__slot-name">{name}</span>
            {slot && <button type="button" className="add-product__slot-remove" aria-label={t.removePhoto(name)} title={t.removePhoto(name)} onClick={() => onRemove(a)}>×</button>}
            {isPicked && (
              <div className="add-product__slot-bar">
                <span>{slot ? t.slotReplace(pasteKeys) : t.slotPaste(pasteKeys)}</span>
                <button type="button" aria-label={t.browseFor(name)} onClick={() => onBrowse(a)}>{t.browse}</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
