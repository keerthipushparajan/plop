import './crop-marks.css';

/** Print-proof crop marks (+) for the corners of a selected card. */
export function CropMarks() {
  return (
    <>
      {['tl', 'tr', 'bl', 'br'].map((corner) => (
        <span key={corner} className={`crop-mark crop-mark--${corner}`} aria-hidden="true" />
      ))}
    </>
  );
}
