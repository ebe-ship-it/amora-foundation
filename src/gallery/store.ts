export const categories = {
  event: 'Events',
  charity: 'Charity activities',
  memory: 'Foundation memories',
} as const;

export type Category = keyof typeof categories;
export type DemoEvent = { id: string; name: string };
export type Photo = {
  id: string;
  caption: string;
  color: string;
  image: Blob;
  preview: Blob;
  featured: boolean;
  downloadable: boolean;
};
export type Album = {
  id: string;
  title: string;
  description: string;
  date: string;
  category: Category;
  eventId: string;
  coverId: string;
  published: boolean;
  revision: number;
  photos: Photo[];
};

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('amora-demo-gallery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('albums', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listAlbums() {
  const db = await database();
  try {
    return await new Promise<Album[]>((resolve, reject) => {
      const request = db.transaction('albums').objectStore('albums').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveAlbum(album: Album) {
  const db = await database();
  try {
    return await new Promise<Album>((resolve, reject) => {
      const transaction = db.transaction('albums', 'readwrite');
      const albums = transaction.objectStore('albums');
      const request = albums.get(album.id);
      const next = { ...album, revision: album.revision + 1 };
      let conflict = false;
      request.onsuccess = () => {
        if ((request.result?.revision ?? 0) !== album.revision) {
          conflict = true;
          transaction.abort();
          return;
        }
        albums.put(next);
      };
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(conflict
        ? new Error('This album changed in another tab. Reload the album and try again.')
        : transaction.error ?? new Error('The album could not be saved.'));
    });
  } finally {
    db.close();
  }
}

export async function preparePhoto(file: File): Promise<Photo> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024) {
    throw new Error('Choose a JPEG, PNG or WebP under 4 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 24_000_000) throw new Error('Choose a photo under 24 megapixels.');
    const ratio = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This device could not prepare the photo.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const color = context.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
    const preview = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The photo could not be resized.')), 'image/webp', 0.83);
    });
    return {
      id: crypto.randomUUID(), caption: '', image: file, preview,
      color: `rgb(${color[0]} ${color[1]} ${color[2]})`,
      featured: false, downloadable: false,
    };
  } finally {
    bitmap.close();
  }
}
