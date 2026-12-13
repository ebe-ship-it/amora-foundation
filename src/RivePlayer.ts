import { Alignment, Fit, Layout, Rive, RuntimeLoader, StateMachineInputType } from '@rive-app/canvas';
import wasm from '@rive-app/canvas/rive.wasm?url';
import fallbackWasm from '@rive-app/canvas/rive_fallback.wasm?url';

RuntimeLoader.setWasmUrl(wasm);
RuntimeLoader.setWasmFallbackUrl(fallbackWasm);

const sources = import.meta.glob<string>('../vendor/interaction-library/assets/rive/*.riv', {
  eager: true, import: 'default', query: '?url&no-inline',
});
export const riveNames = ['toggle', 'checkmark-box', 'kellia-button', 'ryuhei-button', 'download-progress', 'interactive-progress'] as const;
export type RiveName = typeof riveNames[number];

export function inspectRive(name: RiveName) {
  return new Promise((resolve, reject) => {
    const player = new Rive({
      canvas: document.createElement('canvas'), src: sources[`../vendor/interaction-library/assets/rive/${name}.riv`],
      autoplay: false, enableRiveAssetCDN: false, autoBind: name === 'checkmark-box', stateMachine: configurations[name].state,
      onLoad: () => {
        const binding = player.viewModelInstance;
        resolve({ ...player.contents, viewModel: binding?.properties ?? [] });
        player.cleanup();
      },
      onLoadError: reject,
    });
  });
}

const configurations: Record<RiveName, { artboard: string; state: string }> = {
  toggle: { artboard: 'New Artboard', state: 'State Machine 1' },
  'checkmark-box': { artboard: 'Artboard', state: 'State Machine 1' },
  'kellia-button': { artboard: 'Button', state: 'State Machine 1' },
  'ryuhei-button': { artboard: 'button', state: 'State Machine' },
  'download-progress': { artboard: 'DownloadIcon', state: 'DownloadIcon SM' },
  'interactive-progress': { artboard: 'Artboard', state: 'State Machine 1' },
};

export function playRive(host: HTMLElement) {
  const name = host.dataset.rive as RiveName;
  const config = configurations[name];
  if (!config) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 160;
  canvas.height = 100;
  host.append(canvas);
  let ready = false;
  let previous: string | undefined;
  const player = new Rive({
    canvas, src: sources[`../vendor/interaction-library/assets/rive/${name}.riv`],
    artboard: config.artboard, stateMachine: config.state, autoplay: true,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
    enableRiveAssetCDN: false, autoBind: name === 'checkmark-box',
    onLoad() {
      ready = true;
      player.resizeDrawingSurfaceToCanvas();
      update();
      host.dataset.riveReady = 'true';
      host.dataset.riveMachine = config.state;
      host.dataset.riveArtboard = config.artboard;
    },
    onLoadError() { canvas.remove(); },
  });
  const bool = (key: string, value: boolean) => {
    const input = player.stateMachineInputs(config.state)?.find(item => item.name === key);
    if (input?.type === StateMachineInputType.Boolean) input.value = value;
  };
  const number = (key: string, value: number) => {
    const input = player.stateMachineInputs(config.state)?.find(item => item.name === key);
    if (input?.type === StateMachineInputType.Number) input.value = value;
  };
  const trigger = (key: string) => {
    const input = player.stateMachineInputs(config.state)?.find(item => item.name === key);
    if (input?.type === StateMachineInputType.Trigger) input.fire();
  };
  function update() {
    if (!ready) return;
    const value = host.dataset.riveValue;
    if (value === previous) return;
    const active = value === 'true';
    switch (name) {
      case 'toggle': bool('howered', active); break;
      case 'checkmark-box': {
        const checked = player.viewModelInstance?.boolean('Checked');
        if (checked) checked.value = active;
        else if (previous !== undefined) trigger('Toggle');
        break;
      }
      case 'kellia-button':
        bool('Hovering', active);
        if (value === 'submit') trigger('Punching');
        break;
      case 'ryuhei-button': trigger(active ? 'pressDown' : 'pressUp'); break;
      case 'download-progress': {
        const progress = Math.max(0, Math.min(100, Number(value) || 0));
        bool('Is Downloading', progress > 0);
        bool('Paused', false);
        number('Progress', progress);
        break;
      }
      case 'interactive-progress': bool('Boolean 1', active); break;
    }
    previous = value;
  }

  const observer = new MutationObserver(update);
  observer.observe(host, { attributes: true, attributeFilter: ['data-rive-value'] });
  return () => {
    observer.disconnect();
    player.cleanup();
    delete host.dataset.riveReady;
    canvas.remove();
  };
}
