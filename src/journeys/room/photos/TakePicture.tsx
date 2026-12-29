import { useCallback, useEffect, useRef, useState } from 'react';
import type { PickedPhoto } from '../../../core/bridge';
import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { photoStrings as t } from './strings';

interface TakePictureProps {
  onTaken: (photos: PickedPhoto[]) => void;
  onClose: () => void;
}

/** A photo keeps nearly all its detail at this JPEG quality, at a sensible size. */
const JPEG_QUALITY = 0.92;

const problemOf = (e: unknown): string => {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return t.noCamera;
  if (name === 'NotAllowedError' || name === 'SecurityError') return t.cameraBlocked;
  return t.cameraBusy;
};

// ROOM-06.3: a live picture from the computer's camera and a button to take a photo. A tablet's
// back camera is used first, since it points at the room. The camera stops when this closes.
export function TakePicture({ onTaken, onClose }: TakePictureProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [cameras, setCameras] = useState<string[]>([]);
  /** Which camera is on; `ask` changes on every request, so Try again asks afresh. */
  const [want, setWant] = useState<{ id: string | null; ask: number }>({ id: null, ask: 0 });
  const [current, setCurrent] = useState<string | null>(null);
  const [state, setState] = useState<'starting' | 'on' | 'saving'>('starting');
  const [problem, setProblem] = useState<string | null>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let live = true;
    let stream: MediaStream | null = null;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    setState('starting');
    setProblem(null);
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { ...(want.id ? { deviceId: { exact: want.id } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 3840 }, height: { ideal: 2160 } },
        });
        if (!live) { stop(); return; }
        const el = video.current!;
        el.srcObject = stream;
        await el.play();
        const found = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').map((d) => d.deviceId);
        if (!live) return;
        setCameras(found);
        setCurrent(stream.getVideoTracks()[0]?.getSettings().deviceId ?? null);
        setState('on');
      } catch (e) {
        stop();
        if (live) setProblem(problemOf(e));
      }
    })();
    return () => { live = false; stop(); };
  }, [want]);

  const snap = useCallback(async () => {
    const el = video.current;
    if (!el?.videoWidth) return;
    setState('saving');
    setProblem(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = el.videoWidth;
      canvas.height = el.videoHeight;
      canvas.getContext('2d')!.drawImage(el, 0, 0);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY));
      const photos = blob ? await window.plop.photos.fromCamera(new Uint8Array(await blob.arrayBuffer())) : [];
      if (!photos.length) throw new Error('not saved');
      onTaken(photos);
      setCount((n) => n + 1);
    } catch {
      setProblem(t.cameraFailed);
    }
    setState('on');
  }, [onTaken]);

  const next = () => setWant((w) => ({ id: cameras[(cameras.indexOf(current ?? '') + 1) % cameras.length] ?? null, ask: w.ask + 1 }));
  const off = problem !== null && state === 'starting';
  return (
    <Dialog title={t.cameraTitle} onClose={onClose}>
      {!off && (
        <div className="take-picture">
          <video ref={video} muted playsInline aria-label={t.cameraPreview} data-testid="camera" data-on={state !== 'starting'} />
          {state === 'starting' && <p>{t.cameraStarting}</p>}
        </div>
      )}
      {problem && <p className="field__problem" role="alert">{problem}</p>}
      {count > 0 && <p role="status">{t.taken(count)}</p>}
      <p className="field__hint">{t.cameraNote}</p>
      <div className="dialog__actions">
        {cameras.length > 1 && <Button onClick={next} disabled={state !== 'on'}>{t.switchCamera}</Button>}
        <Button onClick={onClose}>{t.done}</Button>
        {off ? <Button variant="main" onClick={() => setWant((w) => ({ ...w, ask: w.ask + 1 }))}>{t.tryAgain}</Button>
          : <Button variant="main" data-autofocus disabled={state !== 'on'} onClick={() => void snap()}>{t.snap}</Button>}
      </div>
    </Dialog>
  );
}
