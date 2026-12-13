import { useEffect, useRef, useState } from 'react';
import type { DisplayPhoto } from './Media';

export type Recap = { title: string; date: string; description: string; photos: DisplayPhoto[] };

export default function CodropsFrame({ recap }: { recap: Recap }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
      if (event.data?.type === 'amora-recap-ready') setReady(true);
      if (event.data?.type === 'amora-recap-error') setFailed(true);
    };
    window.addEventListener('message', receive);
    const timeout = window.setTimeout(() => setFailed(true), 15000);
    return () => {
      window.removeEventListener('message', receive);
      window.clearTimeout(timeout);
    };
  }, []);

  if (failed && !ready) return <p role="status" className="notice">The cinematic view is unavailable. You can browse the photo list below.</p>;

  return <div className="recap-frame-wrap">
    {!ready && <p role="status" className="muted">Loading the cinematic view…</p>}
    <iframe ref={frame} title="Codrops scroll-driven photograph carousel"
      src={new URL('recap.html', document.baseURI).href}
      onLoad={() => frame.current?.contentWindow?.postMessage({ type: 'amora-recap', recap }, location.origin)} />
  </div>;
}
