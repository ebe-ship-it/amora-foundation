declare module '*assets/app.js' {
  export function startDemo(enhancements: {
    mountEvents: (host: HTMLElement, events: UpcomingEvent[]) => () => void;
    mountAnimation: (host: HTMLElement) => () => void;
    mountRive: (host: HTMLElement) => () => void;
    mountUi: (host: HTMLElement) => () => void;
    mountPhase2: (host: HTMLElement, view: import('./Phase2Portal').Phase2View) => () => void;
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
  registration: { action: string; label: string };
}
