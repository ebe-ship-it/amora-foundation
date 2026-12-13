declare module '*assets/app.js' {
  export function startDemo(enhancements: {
    mountEvents: (host: HTMLElement, events: UpcomingEvent[]) => () => void;
    mountAnimation: (host: HTMLElement) => () => void;
  }): void;
}

declare module '*assets/qr.js';

interface UpcomingEvent {
  id: string;
  name: string;
  theme: string;
  date: string;
  venue: string;
  price: string;
}
