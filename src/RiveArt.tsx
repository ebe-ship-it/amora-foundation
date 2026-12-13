import { useEffect, useRef } from 'react';
import { motionAllowed } from './MotionArt';
import type { RiveName } from './RivePlayer';

export function mountRive(host: HTMLElement) {
  let disposed = false;
  let cleanup: (() => void) | undefined;
  let observer: IntersectionObserver | undefined;
  function load() {
    import('./RivePlayer').then(module => {
      if (!disposed) cleanup = module.playRive(host);
    }).catch(() => { /* Keep the native control usable. */ });
  }
  if (motionAllowed()) {
    observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer?.disconnect();
      load();
    });
    observer.observe(host);
  }
  return () => {
    disposed = true;
    observer?.disconnect();
    cleanup?.();
  };
}

export function RiveArt({ name, value, className = '' }: { name: RiveName; value?: string | boolean | number; className?: string }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => host.current ? mountRive(host.current) : undefined, [name]);
  return <span ref={host} className={`rive-art ${className}`} aria-hidden="true" data-rive={name}
    data-rive-value={value === undefined ? undefined : String(value)} />;
}
