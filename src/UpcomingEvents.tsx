/**
 * Adapted from Eduardo Calvo's SmoothUI Coverflow Carousel (MIT).
 * See vendor/carousel-source/02-21st-smoothui-coverflow/ for the original
 * source and license. Amora supplies event cards, finite controls and a
 * static reduced-motion layout.
 */
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createRoot } from 'react-dom/client';

const DEPTH = 180;
const ROTATION = 35;
const SCALE_STEP = 0.15;
const SWIPE_VELOCITY = 500;
const SWIPE_DISTANCE = 80;

function EventSlide({ event }: { event?: UpcomingEvent }) {
  if (!event) {
    return (
      <article className="coverflow-card coverflow-card--suggest">
        <div className="coverflow-art" aria-hidden="true"><Plus /></div>
        <h3>Suggest an event</h3>
        <p>What should Amora organize next?</p>
        <button type="button" className="primary" data-act="suggest">Share your idea <ArrowRight /></button>
      </article>
    );
  }

  return (
    <article className="coverflow-card">
      <div className="coverflow-art" aria-hidden="true"><CalendarDays /></div>
      <div className="coverflow-meta"><span>{event.theme}</span><span>{event.price}</span></div>
      <h3>{event.name}</h3>
      <div className="coverflow-details">
        <p><CalendarDays /> {event.date}</p>
        <p><MapPin /> {event.venue}</p>
      </div>
      <button type="button" data-act={`event:${event.id}`}>View event <ArrowRight /></button>
    </article>
  );
}

function UpcomingEvents({ events }: { events: UpcomingEvent[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = useReducedMotion();
  const region = useRef<HTMLElement>(null);
  const slides = [...events, undefined];
  const last = slides.length - 1;

  function goTo(next: number) {
    const index = Math.min(Math.max(next, 0), last);
    if (index === activeIndex) return;

    const focused = document.activeElement;
    if (focused && region.current?.contains(focused) &&
        (focused.closest('.coverflow-slide') ||
         (index === 0 && focused.id === 'coverflow-prev') ||
         (index === last && focused.id === 'coverflow-next'))) {
      region.current.focus({ preventScroll: true });
    }
    setActiveIndex(index);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const next = new Map([['ArrowRight', activeIndex + 1], ['ArrowLeft', activeIndex - 1], ['Home', 0], ['End', last]]).get(event.key);
    if (next === undefined) return;
    event.preventDefault();
    goTo(next);
  }

  return (
    <section className="coverflow" ref={region} aria-labelledby="coverflow-heading"
      aria-roledescription="carousel" tabIndex={0} onKeyDown={onKeyDown}>
      <div className="row coverflow-header">
        <h2 id="coverflow-heading">Upcoming events</h2>
        {last > 0 && <div className="coverflow-controls">
          <span aria-hidden="true">{activeIndex + 1} / {slides.length}</span>
          <button type="button" id="coverflow-prev" aria-label="Previous event"
            disabled={activeIndex === 0} onClick={() => goTo(activeIndex - 1)}><ArrowLeft /></button>
          <button type="button" id="coverflow-next" aria-label="Next event"
            disabled={activeIndex === last} onClick={() => goTo(activeIndex + 1)}><ArrowRight /></button>
        </div>}
      </div>
      <div className="coverflow-viewport">
        <motion.div className="coverflow-stage" initial={false}
          data-edge={activeIndex === 0 ? 'start' : activeIndex === last ? 'end' : undefined}
          drag={last > 0 && !reducedMotion ? 'x' : false} dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.12} dragMomentum={false}
          onDragEnd={(_, { offset, velocity }) => {
            if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_VELOCITY) goTo(activeIndex + 1);
            else if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_VELOCITY) goTo(activeIndex - 1);
          }}>
          {slides.map((slide, index) => {
            const offset = index - activeIndex;
            const distance = Math.abs(offset);
            const active = distance === 0;
            if (distance > 1 || (reducedMotion && !active)) return null;

            return (
              <motion.div key={slide?.id ?? 'suggest-event'} className="coverflow-slide" initial={false}
                aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`} role="group"
                aria-hidden={!active} inert={!active}
                animate={{
                  x: reducedMotion ? '0%' : `${offset * 84}%`,
                  z: reducedMotion ? 0 : -distance * DEPTH,
                  rotateY: reducedMotion ? 0 : -offset * ROTATION,
                  scale: reducedMotion ? 1 : 1 - distance * SCALE_STEP,
                }}
                transition={reducedMotion ? { duration: 0 } : { type: 'spring', duration: 0.3, bounce: 0.1 }}
                style={{ zIndex: active ? 2 : 1 }}>
                <EventSlide event={slide} />
              </motion.div>
            );
          })}
        </motion.div>
      </div>
      <p className="sr-only" role="status">Event {activeIndex + 1} of {slides.length}</p>
    </section>
  );
}

export function mountUpcomingEvents(host: HTMLElement, events: UpcomingEvent[]) {
  const root = createRoot(host);
  root.render(<UpcomingEvents events={events} />);
  return () => root.unmount();
}
