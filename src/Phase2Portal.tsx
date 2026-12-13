import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import type { DemoEvent } from './gallery/store';
import type { MemberModel } from './MembershipExperience';

const GalleryPage = lazy(() => import('./gallery/GalleryPage'));
const MembershipExperience = lazy(() => import('./MembershipExperience'));

export type Phase2View = { kind: 'gallery' | 'gallery-admin'; events: DemoEvent[] }
  | { kind: 'membership'; member: MemberModel };

export function mountPhase2(host: HTMLElement, view: Phase2View) {
  const root = createRoot(host);
  root.render(<Suspense fallback={<p className="empty" role="status">Loading…</p>}>
    {view.kind === 'membership' ? <MembershipExperience member={view.member} />
      : <GalleryPage admin={view.kind === 'gallery-admin'} events={view.events} />}
  </Suspense>);
  return () => root.unmount();
}
