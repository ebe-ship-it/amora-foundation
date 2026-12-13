import { lazy, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Art } from './MotionArt';
import { RiveArt } from './RiveArt';
import { universeVariants, UniverseArt, UniverseButton, UniverseCheck, UniverseNotice, UniverseTooltip } from './Universe';
import type { RiveName } from './RivePlayer';
import type { UniverseVariant } from './Universe';
import './gallery/gallery.css';

const SampleGallery = lazy(() => import('./gallery/GalleryPage').then(module => ({ default: module.SampleGallery })));
const UpcomingEvents = lazy(() => import('./UpcomingEvents').then(module => ({ default: module.UpcomingEvents })));
const Woven = lazy(() => import('./WovenClothPanel'));

const lottie = [
  'payment-success', 'payment-success-alternate', 'payment-spinner', 'payment-error', 'charity',
  'giving-heart', 'award-badge', 'certificate', 'completion-check', 'notification-bell', 'empty-notifications',
  'loading-spinner', 'loading-error', 'generic-error', 'transactions',
];
const rive: RiveName[] = ['toggle', 'checkmark-box', 'kellia-button', 'ryuhei-button', 'download-progress', 'interactive-progress'];

function LottieSample({ name }: { name: string }) {
  const [play, setPlay] = useState(0);
  return <section className="card stack"><h3>{name}</h3>
    {play > 0 && <Art key={play} name={name} />}
    <button type="button" onClick={() => setPlay(play + 1)}>Play {name}</button>
  </section>;
}

function RiveSample({ name }: { name: RiveName }) {
  const [value, setValue] = useState(0);
  return <section className="card stack"><h3>{name}</h3>
    <RiveArt name={name} value={name === 'download-progress' ? value : Boolean(value)} />
    {name === 'download-progress'
      ? <label>Prepared file progress<input type="range" min={0} max={100} value={value} onChange={event => setValue(+event.target.value)} /></label>
      : <button type="button" aria-pressed={Boolean(value)} onClick={() => setValue(value ? 0 : 1)}>Change {name} state</button>}
  </section>;
}

function UniverseSample({ variant }: { variant: UniverseVariant }) {
  const [checked, setChecked] = useState(false);
  const [presses, setPresses] = useState(0);
  let sample;
  if (variant === 'check' || variant === 'menuCheck' || variant === 'approvalSwitch' || variant === 'pinkSwitch') {
    sample = <UniverseCheck variant={variant} checked={checked} onChange={setChecked}>{`Sample ${variant}`}</UniverseCheck>;
  } else if (variant === 'uploadLoader' || variant === 'saveLoader' || variant === 'galleryLoader' || variant === 'downloadLoader' || variant === 'bell') {
    sample = <UniverseArt variant={variant} />;
  } else if (variant === 'toast') {
    sample = <UniverseNotice message="Example notification" />;
  } else if (variant === 'tooltip') {
    sample = <UniverseTooltip label="Focus or hover" hint="Example control hint" />;
  } else {
    sample = <UniverseButton variant={variant} onClick={() => setPresses(presses + 1)}>Try {variant}</UniverseButton>;
  }
  return <section className="card stack"><h3>{variant}</h3>{sample}
    {presses > 0 && <p role="status">Activated {presses} {presses === 1 ? 'time' : 'times'}</p>}
  </section>;
}

function Showcase() {
  const [woven, setWoven] = useState(false);
  return <main className="wrap stack">
    <a href="./">Back to Amora</a><h1>Amora component showcase</h1>
    <p className="muted">Development samples with fictional states and publisher demonstration images.</p>
    <Suspense fallback={<p role="status">Loading carousel components…</p>}>
      <UpcomingEvents events={[
        { id:'sample-1', name:'Sample welcome event', theme:'Developer sample', date:'Sample date', venue:'Sample venue', price:'Free', registration:{ action:'sample', label:'Registration example' } },
        { id:'sample-2', name:'Sample charity visit', theme:'Developer sample', date:'Sample date', venue:'Sample venue', price:'TZS 25,000', registration:{ action:'sample', label:'Contribution example' } },
      ]} />
      <SampleGallery />
      <section className="card stack">
        <h2>Woven Cloth</h2><button type="button" onClick={() => setWoven(!woven)}>{woven ? 'Close cloth' : 'Render cloth'}</button>
        {woven && <Woven />}
      </section>
    </Suspense>
    <h2>dotLottie states</h2><div className="gallery-albums">{lottie.map(name => <LottieSample key={name} name={name} />)}</div>
    <h2>Rive controls</h2><div className="gallery-albums">{rive.map(name => <RiveSample key={name} name={name} />)}</div>
    <h2>Uiverse controls</h2><div className="gallery-albums">{universeVariants.map(variant => <UniverseSample key={variant} variant={variant} />)}</div>
  </main>;
}

export function mountShowcase() {
  createRoot(document.querySelector('#app')!).render(<Showcase />);
}
