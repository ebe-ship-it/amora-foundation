import { useEffect, useRef } from 'react';
import { CircleCheck, type LucideIcon } from 'lucide-react';

export function motionAllowed() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches && !connection?.saveData;
}

export function mountAnimation(host: HTMLElement) {
  let disposed = false;
  let unmount: (() => void) | undefined;
  if (motionAllowed()) {
    import('./StatusAnimation').then(({ playStatusAnimation }) => {
      if (!disposed) unmount = playStatusAnimation(host);
    }).catch(() => { /* Keep the native status icon. */ });
  }
  return () => {
    disposed = true;
    unmount?.();
  };
}

export function Art({ name, icon: Icon = CircleCheck, loop = false }: { name: string; icon?: LucideIcon; loop?: boolean }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => host.current ? mountAnimation(host.current) : undefined, [name, loop]);
  return <span ref={host} className="status-art" data-animation={name} data-loop={loop ? 'true' : undefined} aria-hidden="true">
    <Icon className="icon" size={23} />
  </span>;
}
