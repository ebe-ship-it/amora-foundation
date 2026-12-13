import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, X } from 'lucide-react';
import type { Photo } from './store';

export type DisplayPhoto = { id: string; caption: string; src: string; original?: string; extension?: string; color?: string };

export function usePhotoUrls(photos: Photo[]) {
  const [urls, setUrls] = useState<DisplayPhoto[]>([]);
  useEffect(() => {
    const next = photos.map(photo => ({
      id: photo.id, caption: photo.caption, src: URL.createObjectURL(photo.preview), color: photo.color,
      original: photo.downloadable ? URL.createObjectURL(photo.image) : undefined,
      extension: ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[photo.image.type],
    }));
    setUrls(next);
    return () => next.forEach(photo => {
      URL.revokeObjectURL(photo.src);
      if (photo.original) URL.revokeObjectURL(photo.original);
    });
  }, [photos]);
  return urls;
}

export function PhotoGrid({ photos, onOpen }: { photos: DisplayPhoto[]; onOpen?: (index: number) => void }) {
  return <div className="photo-grid">
    {photos.map((photo, index) => <figure key={photo.id}>
      <button type="button" onClick={() => onOpen?.(index)} aria-label={`View photo: ${photo.caption}`}>
        <img loading="lazy" decoding="async" src={photo.src} alt={photo.caption} style={{ backgroundColor: photo.color }} />
      </button>
      <figcaption>{photo.caption}</figcaption>
    </figure>)}
  </div>;
}

export function PhotoViewer({ photos, start, onClose }: { photos: DisplayPhoto[]; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const photo = photos[index];
  const move = (offset: number) => setIndex(current => Math.max(0, Math.min(photos.length - 1, current + offset)));

  useEffect(() => {
    const node = dialog.current;
    const lastFocus = document.activeElement;
    node?.showModal();
    return () => {
      node?.close();
      if (lastFocus instanceof HTMLElement && lastFocus.isConnected) lastFocus.focus();
    };
  }, []);

  if (!photo) return null;
  return <dialog ref={dialog} className="photo-dialog" aria-label="Full-screen photo viewer"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onKeyDown={event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}>
    <div className="row viewer-toolbar"><p role="status">{index + 1} of {photos.length}</p>
      <button type="button" aria-label="Close photo viewer" onClick={onClose}><X size={20} /></button>
    </div>
    <figure onTouchStart={event => {
      const { clientX: x, clientY: y } = event.touches[0];
      touch.current = { x, y };
    }} onTouchEnd={event => {
      const start = touch.current;
      touch.current = null;
      if (!start) return;
      const { clientX, clientY } = event.changedTouches[0];
      const delta = clientX - start.x;
      if (Math.abs(delta) > 40 && Math.abs(delta) > Math.abs(clientY - start.y)) move(delta < 0 ? 1 : -1);
    }}>
      <img src={photo.src} alt={photo.caption} />
      <figcaption>{photo.caption}</figcaption>
    </figure>
    <div className="row viewer-toolbar">
      <button type="button" onClick={() => move(-1)} disabled={index === 0} aria-label="Previous photo"><ArrowLeft size={20} /></button>
      {photo.original && <a className="photo-download" href={photo.original} download={`amora-photo-${photo.id}.${photo.extension}`}><Download size={18} /> Save photo</a>}
      <button type="button" onClick={() => move(1)} disabled={index === photos.length - 1} aria-label="Next photo"><ArrowRight size={20} /></button>
    </div>
  </dialog>;
}
