import { useEffect, useRef, useState } from 'react';
import { DirectionalLight, Group, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer, type Mesh } from 'three';
import type { ShownProduct } from '../core/room/products';
import { cartoonProduct, type ProductLook } from './cartoonProduct';
import { lookOf } from './productLook';

// VIEW-05.15: a small, slowly turning cartoon of the product in Add product, so its shape and
// colours can be checked before saving. The same cartoon the room draws (cartoonProduct), from
// the photos chosen so far. Three.js is Y-up; the product's own x right, y up, z front.

export type PreviewProduct = Pick<ShownProduct, 'name' | 'notes' | 'shape' | 'category' | 'widthMm' | 'depthMm' | 'heightMm' | 'pictures' | 'colours' | 'cutouts' | 'corner'>;

const TURN_PER_SECOND = 0.5;
const INK = '#3A230A';

interface CartoonPreviewProps {
  product: PreviewProduct;
  label: string;
}

export function CartoonPreview({ product, label }: CartoonPreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<{ renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera; holder: Group } | null>(null);
  const [look, setLook] = useState<ProductLook | null>(null);
  const [failed, setFailed] = useState(false);
  const { front, side, top } = product.pictures;
  // PROD-02.10: a tidied cut-out changes the cartoon too.
  const cutouts = JSON.stringify(product.cutouts ?? {});

  // The look of the photos chosen so far (read again only when the photos change).
  useEffect(() => {
    let live = true;
    void lookOf({ ...product, pictures: { front, side, top } }).then((l) => { if (live) setLook(l); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only for new photos, shape or cut-out
  }, [front, side, top, product.shape, product.name, cutouts]);

  // Renderer, lights and the turning, set up once.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try { renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' }); } catch { setFailed(true); return; }
    // A small, slow-turning picture: kept light so it never slows the form around it.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(el.clientWidth || 200, el.clientHeight || 200, false);
    renderer.domElement.className = 'cartoon-preview__canvas';
    el.prepend(renderer.domElement);
    const scene = new Scene();
    scene.add(new HemisphereLight('#fff8ee', '#e0cdb0', 2.0));
    const sun = new DirectionalLight('#ffffff', 1.3);
    sun.position.set(2500, 6000, 3500);
    scene.add(sun);
    const holder = new Group();
    scene.add(holder);
    const camera = new PerspectiveCamera(30, 1, 10, 200_000);
    stage.current = { renderer, scene, camera, holder };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = performance.now();
    let drawn = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // About 20 pictures a second turning (4 when still) is smooth enough at this speed.
      if (now - drawn < (still ? 250 : 50) || document.hidden) return;
      drawn = now;
      if (!still) holder.rotation.y += ((now - last) / 1000) * TURN_PER_SECOND;
      last = now;
      renderer.render(scene, camera);
    };
    holder.rotation.y = -0.6;
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      renderer.dispose();
      // Give the graphics context back straight away rather than when it is garbage collected.
      renderer.forceContextLoss();
      renderer.domElement.remove();
      stage.current = null;
    };
  }, []);

  // The cartoon itself, rebuilt when the product or its look changes.
  const { widthMm: w, depthMm: d, heightMm: h } = product;
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    // Free the last cartoon's parts (shapes shared with the room are kept, see cartoonProduct).
    s.holder.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      if (!m.geometry.userData.kept) m.geometry.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
    });
    s.holder.clear();
    const shown: ShownProduct = { ...product, id: 'preview', xMm: 0, yMm: 0, fromFloorMm: 0, turnDeg: 0, round: false, flat: false };
    const g = cartoonProduct(shown, look, INK, null);
    g.position.y = -h / 2;
    s.holder.add(g);
    // Frame the whole product from a little above, whatever way it faces.
    const reach = Math.hypot(w, d, h) / 2;
    const distance = reach / Math.tan((s.camera.fov * Math.PI) / 360) * 1.15;
    s.camera.position.set(0, distance * 0.35, distance);
    s.camera.lookAt(0, 0, 0);
    s.camera.updateProjectionMatrix();
  }, [product, look, w, d, h]);

  if (failed) return null;
  return <div ref={host} className="cartoon-preview" role="img" aria-label={label} data-testid="cartoon-preview" />;
}
