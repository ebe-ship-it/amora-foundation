/* Adapted from Manu Arora’s MIT Aceternity Animated Testimonials.
   Original component and license in vendor/carousel-source/03-aceternity-photo-stack. */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { DisplayPhoto } from './Media';

export default function PhotoStack({ photos, date, title, onOpen }: {
  photos: DisplayPhoto[]; date: string; title: string; onOpen: (index: number) => void;
}) {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const current = active % photos.length;
  const move = (offset: number) => setActive((current + offset + photos.length) % photos.length);

  return <section className="aceternity-stack" aria-label="Foundation photo stack" aria-roledescription="carousel">
    <div className="photo-stack-frame">
      <AnimatePresence>
        {photos.map((photo, index) => {
          const selected = index === current;
          const tilt = ((index * 7) % 21) - 10;
          const distance = (index - current + photos.length) % photos.length;
          if (distance > 3 || (reduce && !selected)) return null;
          return <motion.div key={photo.id} className="photo-stack-layer" inert={!selected} aria-hidden={!selected}
            initial={reduce ? false : { opacity: 0, scale: 0.9, z: -100, rotate: tilt }}
            animate={{
              opacity: selected ? 1 : 0.7,
              scale: selected ? 1 : 0.95,
              z: selected ? 0 : -100,
              rotate: selected ? 0 : tilt,
              zIndex: selected ? 40 : photos.length + 2 - index,
              y: selected && !reduce ? [0, -55, 0] : 0,
            }}
            exit={reduce ? undefined : { opacity: 0, scale: 0.9, z: 100, rotate: tilt }}
            transition={{ duration: reduce ? 0 : 0.4, ease: 'easeInOut' }}>
            <button type="button" onClick={() => onOpen(current)} aria-label={`View photo: ${photo.caption}`}>
              <img src={photo.src} alt={photo.caption} draggable={false} loading="lazy" />
            </button>
          </motion.div>;
        })}
      </AnimatePresence>
    </div>
    <div className="stack-copy">
      <motion.div key={current} initial={reduce ? false : { y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }} transition={{ duration: reduce ? 0 : 0.2 }}>
        <h3>{title}</h3>
        <p className="muted">{date}</p>
        <motion.p className="stack-caption" role="status">
          {photos[current].caption.split(' ').map((word, index) => <motion.span key={index}
            initial={reduce ? false : { filter: 'blur(10px)', opacity: 0, y: 5 }}
            animate={{ filter: 'blur(0px)', opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.2, delay: reduce ? 0 : Math.min(index * 0.02, 0.3) }}>{word}{' '}</motion.span>)}
        </motion.p>
      </motion.div>
      {photos.length > 1 && <div className="coverflow-controls">
        <button type="button" aria-label="Previous stacked photo" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
        <button type="button" aria-label="Next stacked photo" onClick={() => move(1)}><ArrowRight size={18} /></button>
        <span>{current + 1} / {photos.length}</span>
      </div>}
    </div>
  </section>;
}
