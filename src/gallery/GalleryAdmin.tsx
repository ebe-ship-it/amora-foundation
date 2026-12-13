import { useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus } from 'lucide-react';
import type { FormEvent } from 'react';
import { categories, preparePhoto, saveAlbum } from './store';
import type { Album, Category, DemoEvent, Photo } from './store';
import { usePhotoUrls } from './Media';
import { Art } from '../MotionArt';
import { UniverseButton, UniverseCheck, UniverseArt } from '../Universe';

const newAlbum = (): Album => ({
  id: crypto.randomUUID(), title: '', description: '', date: '', category: 'event', eventId: '',
  coverId: '', published: false, revision: 0, photos: [],
});

export default function GalleryAdmin({ albums, events, onSave }: {
  albums: Album[]; events: DemoEvent[]; onSave: (album: Album) => void;
}) {
  const [album, setAlbum] = useState<Album | null>(null);
  return <>
    <p className="notice">Local gallery management. This role picker and the photos are stored in this browser. Use approved test assets only.</p>
    <div className="gallery-manager section">
      <aside className="card stack">
        <h2>Albums</h2>
        <UniverseButton variant="cta" onClick={() => setAlbum(newAlbum())}>Create album</UniverseButton>
        {albums.map(item => <button type="button" key={item.id} aria-pressed={album?.id === item.id}
          onClick={() => setAlbum(item)}>{item.title} · {item.published ? 'Published' : 'Draft'}</button>)}
      </aside>
      {album && <AlbumEditor key={album.id} album={album} events={events} onSave={saved => {
        setAlbum(saved);
        onSave(saved);
      }} />}
    </div>
  </>;
}

function AlbumEditor({ album, events, onSave }: { album: Album; events: DemoEvent[]; onSave: (album: Album) => void }) {
  const [draft, setDraft] = useState(album);
  const [busy, setBusy] = useState<'upload' | 'save'>();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const urls = usePhotoUrls(draft.photos);
  const update = (patch: Partial<Album>) => {
    setSaved('');
    setDraft(current => ({ ...current, ...patch }));
  };
  const photos = draft.photos;

  function updatePhoto(id: string, patch: Partial<Photo>) {
    update({ photos: photos.map(photo => photo.id === id ? { ...photo, ...patch } : photo) });
  }

  function movePhoto(index: number, offset: number) {
    const next = [...photos];
    const [photo] = next.splice(index, 1);
    next.splice(index + offset, 0, photo);
    update({ photos: next });
  }

  async function addPhotos(files: File[]) {
    if (!files?.length) return;
    if (files.length + photos.length > 30) {
      setError('An album can hold up to 30 photos.');
      return;
    }
    setBusy('upload');
    setError('');
    try {
      const prepared: Photo[] = [];
      for (const file of files) prepared.push(await preparePhoto(file));
      setDraft(current => ({
        ...current, photos: [...current.photos, ...prepared], coverId: current.coverId || prepared[0].id,
      }));
      setSaved('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'These photographs could not be loaded.');
    } finally {
      setBusy(undefined);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publish = button?.value === 'publish';
    setSaved('');
    setError('');
    if (!draft.title.trim()) {
      setError('Enter an album title.');
      return;
    }
    if (publish && (!confirmed || !photos.length || photos.some(photo => !photo.caption.trim()))) {
      setError('Add a caption to each photo and confirm approval before publishing.');
      return;
    }
    setBusy('save');
    try {
      const result = await saveAlbum({
        ...draft, title: draft.title.trim(), description: draft.description.trim(), published: publish,
      });
      setDraft(result);
      setConfirmed(false);
      onSave(result);
      setSaved(publish ? 'Album published on this device.' : 'Draft saved on this device.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The album could not be saved.');
    } finally {
      setBusy(undefined);
    }
  }

  return <form className="card album-editor" onSubmit={submit}>
    <h2>{draft.revision ? 'Edit album' : 'New album'}</h2>
    <fieldset disabled={!!busy}>
      <div className="gallery-filters">
        <label>Album title<input value={draft.title} maxLength={100} required onChange={event => update({ title: event.target.value })} /></label>
        <label>Category<select value={draft.category} onChange={event => update({ category: event.target.value as Category })}>
          {Object.entries(categories).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select></label>
        <label>Album date<input type="date" value={draft.date} required onChange={event => update({ date: event.target.value })} /></label>
        <label>Linked event<select value={draft.eventId} onChange={event => update({ eventId: event.target.value })}>
          <option value="">No linked event</option>
          {events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
        </select></label>
      </div>
      <label>Description<textarea value={draft.description} maxLength={1500} onChange={event => update({ description: event.target.value })} /></label>
      <label className="upload-field"><ImagePlus size={19} /> Upload photographs<input type="file" multiple
        accept="image/jpeg,image/png,image/webp" onChange={event => {
          void addPhotos(Array.from(event.target.files ?? []));
          event.target.value = '';
        }} /></label>
      <p className="muted">JPEG, PNG or WebP up to 4 MB each.</p>
      {photos.map((photo, index) => <div key={photo.id} className="photo-edit section">
        {urls.find(url => url.id === photo.id) && <img alt="" src={urls.find(url => url.id === photo.id)?.src} />}
        <div>
          <label>Caption for photo {index + 1}<input value={photo.caption} maxLength={240} onChange={event => updatePhoto(photo.id, { caption: event.target.value })} /></label>
          <div className="photo-options">
            <label><input type="radio" name="album-cover" checked={draft.coverId === photo.id} onChange={() => update({ coverId: photo.id })} /> Cover photo</label>
            <UniverseCheck variant="check" checked={photo.featured} onChange={featured => updatePhoto(photo.id, { featured })}>Featured</UniverseCheck>
            <UniverseCheck variant="menuCheck" checked={photo.downloadable} onChange={downloadable => updatePhoto(photo.id, { downloadable })}>Allow download</UniverseCheck>
          </div>
          <div className="photo-options">
            <button type="button" onClick={() => movePhoto(index, -1)} disabled={index === 0} aria-label={`Move photo ${index + 1} up`}><ArrowUp size={17} /></button>
            <button type="button" onClick={() => movePhoto(index, 1)} disabled={index === photos.length - 1} aria-label={`Move photo ${index + 1} down`}><ArrowDown size={17} /></button>
            <button type="button" className="danger" onClick={() => {
              const next = photos.filter(item => item.id !== photo.id);
              update({ photos: next, coverId: draft.coverId === photo.id ? next[0]?.id ?? '' : draft.coverId });
            }}>Remove photo {index + 1}</button>
          </div>
        </div>
      </div>)}
      <UniverseCheck variant="approvalSwitch" checked={confirmed} onChange={setConfirmed}>I confirm these photographs are approved for this demo album.</UniverseCheck>
      <div className="gallery-actions">
        <UniverseButton variant="save" disabled={!!busy} type="submit" value="draft">{draft.published ? 'Unpublish and save draft' : 'Save draft'}</UniverseButton>
        <UniverseButton variant="approve" disabled={!!busy} type="submit" value="publish">{draft.published ? 'Save published album' : 'Publish album'}</UniverseButton>
      </div>
    </fieldset>
    {busy && <p className="motion-message" role="status"><UniverseArt variant={busy === 'upload' ? 'uploadLoader' : 'saveLoader'} />{busy === 'upload' ? 'Preparing photographs…' : 'Saving album…'}</p>}
    {error && <p className="motion-message red" role="alert"><Art name="generic-error" />{error}</p>}
    {saved && <p className="motion-message green" role="status"><Art name="completion-check" />{saved}</p>}
  </form>;
}
