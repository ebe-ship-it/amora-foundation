import { createRoot } from 'react-dom/client';
import { useCallback, useMemo, useState } from 'react';
import { UpcomingEvents } from '../UpcomingEvents';
import MembershipExperience, { type MemberModel } from '../MembershipExperience';
import { Gallery } from '../gallery/ThreeCylinder';
import PhotoStack from '../gallery/PhotoStack';
import CodropsFrame, { type Recap } from '../gallery/CodropsFrame';
import { PhotoViewer } from '../gallery/Media';
import { motionAllowed } from '../MotionArt';
import '../gallery/gallery.css';

type Action = (name: string) => Promise<void> | void;
type ReportError = (error: Error) => void;
function bind(host: HTMLElement, action: Action, report: ReportError) {
  let pending = false;
  const handler = (event: MouseEvent) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-act]') : null;
    if (!button || button.disabled || pending) return;
    const name = button.dataset.act;
    if (!name) return;
    pending = true;
    button.disabled = true;
    Promise.resolve().then(() => action(name)).catch(report).finally(() => { pending = false; button.disabled = false; });
  };
  host.addEventListener('click', handler);
  return () => host.removeEventListener('click', handler);
}
export function mountLiveEvents(host: HTMLElement, events: UpcomingEvent[], action: Action, report: ReportError) {
  const root = createRoot(host);
  const cleanup = bind(host, action, report);
  root.render(<UpcomingEvents events={events} live />);
  return () => { cleanup(); root.unmount(); };
}
export function mountLiveMembership(host: HTMLElement, member: MemberModel, action: Action, report: ReportError) {
  const root = createRoot(host);
  const cleanup = bind(host, action, report);
  root.render(<MembershipExperience member={member} />);
  return () => { cleanup(); root.unmount(); };
}
function LiveGallery({ recap }: {recap: Recap}) {
  const [failed,setFailed] = useState(false);
  const [paused,setPaused] = useState(false);
  const [viewer,setViewer] = useState<number>();
  const images = useMemo(()=>recap.photos.slice(0,8).map(photo=>photo.src),[recap.photos]);
  const error=useCallback(()=>setFailed(true),[]);
  const ready=useCallback(()=>{},[]);
  return <>
    {motionAllowed() && !failed && <section className="section">
      <div className="row gallery-wrap"><h3>Immersive gallery</h3><button type="button" onClick={()=>setPaused(!paused)}>{paused?'Resume rotation':'Pause rotation'}</button></div>
      <div className="three-canvas-frame"><Gallery images={images} onError={error} onReady={ready} speed={paused?0:0.75}/></div>
    </section>}
    {recap.photos.length>0 && <PhotoStack photos={recap.photos} title={recap.title} date={recap.date} onOpen={setViewer}/>}
    {motionAllowed() && recap.photos.length>0 && <CodropsFrame recap={recap}/>}
    {viewer!==undefined && <PhotoViewer photos={recap.photos} start={viewer} onClose={()=>setViewer(undefined)}/>}
  </>;
}
export function mountLiveGallery(host:HTMLElement,recap:Recap) {
  const root=createRoot(host);root.render(<LiveGallery recap={recap}/>);return ()=>root.unmount();
}
