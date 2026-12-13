import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';
import '../../vendor/carousel-source/04-gsap-codrops-scroll-carousel/css/base.css';
import './recap.css';
import type { Recap } from './CodropsFrame';

const globals = { gsap, ScrollTrigger, ScrollSmoother, SplitText };
Object.assign(window, globals);

function safeImage(src: string) {
  const url = new URL(src, location.href);
  const backend = import.meta.env.VITE_SUPABASE_URL;
  const approvedStorage = typeof backend === 'string' && /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(backend) && url.origin === new URL(backend).origin && url.pathname.startsWith('/storage/v1/object/sign/amora-gallery/');
  if ((!approvedStorage && url.origin !== location.origin) || !['https:', 'http:', 'blob:'].includes(url.protocol)) return '';
  return `url(${JSON.stringify(url.href)})`;
}

function createScene(recap: Recap, photos: Recap['photos'], index: number) {
  const scene = document.createElement('div');
  scene.className = 'scene';
  const heading = document.createElement('h2');
  heading.className = 'scene__title';
  heading.dataset.speed = '0.7';
  const link = document.createElement('a');
  link.href = `#preview-${index}`;
  const title = document.createElement('span');
  title.textContent = recap.title;
  link.append(title);
  heading.append(link);
  const ring = document.createElement('div');
  ring.className = 'carousel';
  for (const photo of photos) {
    const cell = document.createElement('div');
    cell.className = 'carousel__cell';
    const card = document.createElement('div');
    card.className = 'card';
    card.style.setProperty('--img', safeImage(photo.src));
    card.innerHTML = '<div class="card__face card__face--front"></div><div class="card__face card__face--back"></div>';
    cell.append(card);
    ring.append(cell);
  }
  scene.append(heading, ring);
  document.querySelector('.scene-wrapper')?.append(scene);

  const preview = document.createElement('div');
  preview.className = 'preview';
  preview.id = `preview-${index}`;
  preview.innerHTML = '<header class="preview__header"><h2 class="preview__title"><span></span></h2><button aria-label="Close preview" class="preview__close">Close ×</button></header><div class="grid"></div>';
  preview.querySelector('.preview__title span')!.textContent = recap.title;

  const grid = preview.querySelector('.grid')!;
  photos.forEach((photo, item) => {
    const frame = document.createElement('figure');
    frame.className = 'grid__item';
    frame.setAttribute('role', 'img');
    frame.setAttribute('aria-labelledby', `caption-${index}-${item}`);
    const image = document.createElement('div');
    image.className = 'grid__item-image';
    image.style.backgroundImage = safeImage(photo.src);
    const caption = document.createElement('figcaption');
    caption.className = 'grid__item-caption';
    caption.id = `caption-${index}-${item}`;
    const text = document.createElement('h3');
    text.textContent = photo.caption;
    caption.append(text);
    frame.append(image, caption);
    grid.append(frame);
  });
  document.querySelector('.previews')?.append(preview);
}

function initialize(event: MessageEvent) {
  if (event.source !== window.parent || event.origin !== location.origin || event.data?.type !== 'amora-recap') return;
  window.removeEventListener('message', initialize);
  try {
    const recap: Recap = event.data.recap;
    document.querySelector('h1')!.textContent = recap.title;
    document.querySelector('.story-end')!.textContent = [recap.date, recap.description].filter(Boolean).join(' · ');
    for (let index = 0; index < recap.photos.length; index += 4) {
      createScene(recap, recap.photos.slice(index, index + 4), index);
    }
    // The original Codrops module owns scene layout, scroll timelines, drag inertia,
    // GridTransition and previews. This isolated document gives it a full lifecycle.
    import('../../vendor/carousel-source/04-gsap-codrops-scroll-carousel/js/index.js')
      .then(() => window.parent.postMessage({ type: 'amora-recap-ready' }, location.origin))
      .catch(() => window.parent.postMessage({ type: 'amora-recap-error' }, location.origin));
  } catch {
    window.parent.postMessage({ type: 'amora-recap-error' }, location.origin);
  }
}
window.addEventListener('message', initialize);
