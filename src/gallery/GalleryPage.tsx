import { Camera, Images } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import type { Album, DemoEvent } from './store';
import { categories, listAlbums } from './store';
import { PhotoGrid, PhotoViewer, usePhotoUrls } from './Media';
import type { DisplayPhoto } from './Media';
import { Art, motionAllowed } from '../MotionArt';
import { UniverseArt, UniverseButton } from '../Universe';
import './gallery.css';

const GalleryAdmin = lazy(() => import('./GalleryAdmin'));
const PhotoStack = lazy(() => import('./PhotoStack'));
const ThreeCylinder = lazy(() => import('./ThreeCylinder').then(module => ({ default: module.Gallery })));
const CodropsFrame = lazy(() => import('./CodropsFrame'));
const sampleUrls = import.meta.glob<string>('../../vendor/carousel-source/01-threeui-gallery/src/shaders/gallery/assets/*.webp', {
  eager: true, import: 'default', query: '?url',
});
const samplePhotos = Object.values(sampleUrls).map((src, index) => ({
  id: `vendor-${index}`, src, caption: `ThreeUI publisher sample ${index + 1}`,
}));
const dateLabel = (date: string) => date ? new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Dar_es_Salaam' }) : '';

export function Loading({ label = 'Loading gallery…' }: { label?: string }) {
  return <div className="empty gallery-empty" role="status"><Art name="loading-spinner" loop />
    <UniverseArt variant="galleryLoader" /><p>{label}</p>
  </div>;
}

export function ImmersiveGallery({ photos }: { photos: DisplayPhoto[] }) {
  const [started, setStarted] = useState(() => motionAllowed());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const images = useMemo(() => photos.slice(0, 8).map(photo => photo.src), [photos]);
  const onError = useCallback(() => setFailed(true), []);
  const onReady = useCallback(() => setReady(true), []);

  return <section className="card section immersive-gallery">
    <div className="row gallery-wrap">
      <div><h2>Immersive gallery</h2><p className="muted">ThreeUI photograph cylinder</p></div>
      {started && !failed
        ? <button type="button" onClick={() => setPaused(!paused)}>{paused ? 'Resume rotation' : 'Pause rotation'}</button>
        : !failed && motionAllowed() && <UniverseButton variant="primary" onClick={() => setStarted(true)}>Open 3D gallery</UniverseButton>}
    </div>
    {started && !failed && <div className="three-canvas-frame">
      {!ready && <Loading label="Loading the 3D gallery…" />}
      <Suspense fallback={null}><ThreeCylinder images={images} onError={onError} onReady={onReady} speed={paused ? 0 : 0.75} /></Suspense>
    </div>}
    {(failed || !motionAllowed()) && <p className="notice section">You can browse all photographs in the list below.</p>}
  </section>;
}

export function SampleGallery() {
  const [viewer, setViewer] = useState<number>();
  const [recap, setRecap] = useState(() => motionAllowed());
  return <section className="section">
    <div className="card">
      <h2>Vendor sample photographs</h2>
      <p className="muted">These are publisher demonstration images supplied with ThreeUI. They do not depict Amora activities.</p>
      <div className="gallery-actions"><UniverseButton variant="story" onClick={() => setRecap(!recap)}>{recap ? 'Close sample recap' : 'Open sample recap'}</UniverseButton></div>
      {recap && <Suspense fallback={<Loading />}><CodropsFrame recap={{
        title: 'Vendor sample recap', date: '', description: 'ThreeUI publisher images used to demonstrate the original Codrops scene.', photos: samplePhotos,
      }} /></Suspense>}
    </div>
    <ImmersiveGallery photos={samplePhotos} />
    <Suspense fallback={<Loading />}><PhotoStack photos={samplePhotos} title="Publisher photo stack" date="Vendor demonstration" onOpen={setViewer} /></Suspense>
    <PhotoGrid photos={samplePhotos} onOpen={setViewer} />
    {viewer !== undefined && <PhotoViewer photos={samplePhotos} start={viewer} onClose={() => setViewer(undefined)} />}
  </section>;
}

export default function GalleryPage({ admin, events }: { admin: boolean; events: DemoEvent[] }) {
  const [albums, setAlbums] = useState<Album[]>();
  const [error, setError] = useState(false);
  const [request, setRequest] = useState(0);
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    let current = true;
    setError(false);
    listAlbums().then(items => { if (current) setAlbums(items); }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [request]);
  useEffect(() => {
    const update = () => setRoute(location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  if (error) return <div className="card gallery-empty" role="alert"><Art name="loading-error" />
    <p>The local gallery could not be read.</p>
    <UniverseButton variant="retry" onClick={() => setRequest(request + 1)}>Try again</UniverseButton>
  </div>;
  if (!albums) return <Loading />;
  if (admin) return <Suspense fallback={<Loading />}><GalleryAdmin events={events} albums={albums} onSave={album => {
    setAlbums(current => [...(current ?? []).filter(item => item.id !== album.id), album]);
  }} /></Suspense>;

  const published = albums.filter(album => album.published && album.photos.length > 0);
  const match = route.match(/^#gallery\/(album|recap)\/([a-z0-9-]+)$/i);
  if (match) {
    const album = published.find(item => item.id === match[2]);
    return album ? <AlbumPage key={route} album={album} cinematic={match[1] === 'recap'} />
      : <section className="card"><h2>Album unavailable</h2><p className="muted">This album is unavailable on this device.</p><a href="#gallery">Back to gallery</a></section>;
  }
  return <GalleryIndex albums={published} events={events} />;
}

function GalleryIndex({ albums, events }: { albums: Album[]; events: DemoEvent[] }) {
  const [category, setCategory] = useState('');
  const [eventId, setEventId] = useState('');
  const [year, setYear] = useState('');
  const [samples, setSamples] = useState(false);
  const [viewer, setViewer] = useState<number>();
  const allPhotos = useMemo(() => albums.flatMap(album => album.photos), [albums]);
  const allUrls = usePhotoUrls(allPhotos);
  const allFeatured = new Set(allPhotos.filter(photo => photo.featured).map(photo => photo.id));
  const featured = allUrls.filter(photo => allFeatured.has(photo.id));
  const years = [...new Set(albums.map(album => album.date.slice(0, 4)))].sort().reverse();
  const filtered = albums.filter(album => (!category || album.category === category) &&
    (!eventId || album.eventId === eventId) && (!year || album.date.startsWith(year)));
  return <>
    {allUrls.length > 0 && <ImmersiveGallery photos={allUrls} />}
    {featured.length > 0 && <section className="section"><h2>Featured photographs</h2><PhotoGrid photos={featured} onOpen={setViewer} /></section>}
    <section className="section">
      <h2>Photo albums</h2>
      {albums.length > 0 && <div className="gallery-filters">
        <label>Event<select value={eventId} onChange={event => setEventId(event.target.value)}><option value="">All events</option>
          {events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}</select></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>
          {Object.entries(categories).map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label>
        <label>Year<select value={year} onChange={event => setYear(event.target.value)}><option value="">All years</option>
          {years.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      </div>}
      {filtered.length > 0 ? <div className="gallery-albums">{filtered.map(album => {
        const cover = allUrls.find(photo => photo.id === (album.coverId || album.photos[0].id));
        return <article className="card" key={album.id}>
          {cover && <img loading="lazy" decoding="async" src={cover.src} alt={cover.caption} />}
          <div className="stack"><p className="muted">{categories[album.category]} · {dateLabel(album.date)}</p><h3>{album.title}</h3>
            {album.description && <p>{album.description}</p>}
            <a href={`#gallery/album/${album.id}`}>Open album</a>
          </div>
        </article>;
      })}</div> : <div className="card gallery-empty">
        <Camera size={30} aria-hidden="true" />
        <p>{albums.length ? 'No albums match these filters.' : 'No approved Amora photographs have been published on this device.'}</p>
      </div>}
    </section>
    <div className="gallery-actions">
      <UniverseButton variant="browse" onClick={() => setSamples(!samples)}><Images size={17} /> {samples ? 'Hide vendor samples' : 'Preview motion with vendor samples'}</UniverseButton>
    </div>
    {samples && <SampleGallery />}
    {viewer !== undefined && <PhotoViewer photos={featured} start={viewer} onClose={() => setViewer(undefined)} />}
  </>;
}

function AlbumPage({ album, cinematic }: { album: Album; cinematic: boolean }) {
  const photos = usePhotoUrls(album.photos);
  const [viewer, setViewer] = useState<number>();
  return <article className="stack">
    <a href={cinematic ? `#gallery/album/${album.id}` : '#gallery'}>{cinematic ? 'Back to album' : 'Back to gallery'}</a>
    <h2>{album.title}</h2>
    <p className="muted">{categories[album.category]} · {dateLabel(album.date)}</p>
    {album.description && <p>{album.description}</p>}
    {cinematic
      ? photos.length > 0 && motionAllowed() && <Suspense fallback={<Loading />}>
        <CodropsFrame recap={{ title: album.title, date: dateLabel(album.date), description: album.description, photos }} />
      </Suspense>
      : <>
        {photos.length > 0 && <Suspense fallback={<Loading />}><PhotoStack photos={photos} date={dateLabel(album.date)} title={album.title} onOpen={setViewer} /></Suspense>}
        {photos.length > 0 && motionAllowed() && <Suspense fallback={<Loading />}><CodropsFrame recap={{ title: album.title, date: dateLabel(album.date), description: album.description, photos }} /></Suspense>}
        <a href={`#gallery/recap/${album.id}`}>Open cinematic {album.category === 'charity' ? 'impact story' : 'recap'}</a>
      </>}
    <PhotoGrid photos={photos} onOpen={setViewer} />
    {viewer !== undefined && <PhotoViewer photos={photos} start={viewer} onClose={() => setViewer(undefined)} />}
  </article>;
}
