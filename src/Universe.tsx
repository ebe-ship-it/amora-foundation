/* Uiverse Galaxy MIT originals are used in open shadow roots so the source
   selectors and keyframes cannot affect the portal or each other. */
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { RiveArt } from './RiveArt';
import cta from '../vendor/interaction-library/assets/uiverse/Buttons/0x-Sarthak_hungry-penguin-30.html?raw';
import browse from '../vendor/interaction-library/assets/uiverse/Buttons/0x3ther_heavy-dragon-56.html?raw';
import save from '../vendor/interaction-library/assets/uiverse/Buttons/1osm_black-chicken-65.html?raw';
import approve from '../vendor/interaction-library/assets/uiverse/Buttons/212004ALJI_sour-bullfrog-96.html?raw';
import primary from '../vendor/interaction-library/assets/uiverse/Buttons/2Fl00rian6_empty-dolphin-52.html?raw';
import bell from '../vendor/interaction-library/assets/uiverse/Buttons/3bdel3ziz-T_dangerous-newt-76.html?raw';
import member from '../vendor/interaction-library/assets/uiverse/Buttons/A3zra_empty-lionfish-28.html?raw';
import check from '../vendor/interaction-library/assets/uiverse/Checkboxes/AIVIIID_hungry-robin-21.html?raw';
import menuCheck from '../vendor/interaction-library/assets/uiverse/Checkboxes/AKAspidey01_itchy-wombat-76.html?raw';
import toast from '../vendor/interaction-library/assets/uiverse/Notifications/Gianluks90_funny-impala-78.html?raw';
import pinkSwitch from '../vendor/interaction-library/assets/uiverse/Toggle-switches/AbanoubMagdy1_pink-panda-32.html?raw';
import approvalSwitch from '../vendor/interaction-library/assets/uiverse/Toggle-switches/AbanoubMagdy1_ugly-dodo-38.html?raw';
import tooltip from '../vendor/interaction-library/assets/uiverse/Tooltips/Cksunandh_afraid-snail-51.html?raw';
import uploadLoader from '../vendor/interaction-library/assets/uiverse/loaders/A-nshuman_fluffy-fox-90.html?raw';
import galleryLoader from '../vendor/interaction-library/assets/uiverse/loaders/AHMED-MIT_cold-ape-73.html?raw';
import saveLoader from '../vendor/interaction-library/assets/uiverse/loaders/AHMED-MIT_dry-wolverine-85.html?raw';
import downloadLoader from '../vendor/interaction-library/assets/uiverse/loaders/AbanoubMagdy1_evil-bullfrog-30.html?raw';

const sources = {
  cta, browse, save, approve, primary, bell, member, check, menuCheck, toast, pinkSwitch,
  approvalSwitch, tooltip, uploadLoader, galleryLoader, saveLoader, downloadLoader,
};
export type UniverseVariant = keyof typeof sources;
export const universeVariants = Object.keys(sources) as UniverseVariant[];
type ButtonVariant = 'cta' | 'browse' | 'save' | 'approve' | 'primary' | 'member' | 'story' | 'retry';
type CheckVariant = 'check' | 'menuCheck' | 'pinkSwitch' | 'approvalSwitch';

const baseStyles = `
  :host { font-family: inherit; color: var(--text); box-sizing: border-box; }
  *, *::before, *::after { box-sizing: border-box; }
  svg { vertical-align: middle; }
  :focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
const refinements = `
  button.ui-button {
    display: inline-flex; align-items: center; justify-content: center; gap: .45rem;
    width: auto; min-height: 44px; height: auto; max-width: 100%; margin: 0;
    padding: .6rem .85rem; border-radius: 10px; font: 700 .88rem/1.35 inherit;
    font-family: inherit; font-size: .88rem; font-weight: 700; line-height: 1.35;
    letter-spacing: normal; text-transform: none; white-space: normal; cursor: pointer;
    background-color: var(--surface); color: var(--text); border: 1px solid var(--line);
  }
  button.ui-button:disabled { opacity: .55; cursor: default; }
  button.ui-button svg { width: 17px; height: 17px; }
  button.cta::before { background: var(--soft); opacity: .85; }
  button.cta span { font: inherit; color: inherit; z-index: 1; }
  button.cta svg { transform: none; stroke: currentColor; }
  button.Btn, :host([data-universe="primary"]) button, :host([data-universe="member"]) button {
    background: #146d42; border-color: #146d42; color: white;
  }
  :host([data-universe="approve"]) button { overflow: hidden; background: var(--soft); color: var(--green); }
  :host([data-universe="approve"]) button::before { background: color-mix(in srgb, var(--green) 17%, transparent); }
  :host([data-universe="member"]) button::before { color: white; }
  :host([data-universe="browse"]) button:hover { transform: translateX(2px); color: var(--green); }
  .container { font-size: 15px; }
  .container input:focus-visible ~ .checkmark, #toggleChecker:focus-visible + label, .switch input:focus-visible + .slider {
    outline: 2px solid var(--ring); outline-offset: 2px;
  }
  .container .checkmark { position: relative; }
  .container input, #toggleChecker, .switch input {
    display:block; position:absolute; opacity:0; width:1px; height:1px; pointer-events:none;
  }
  .container input:checked ~ .checkmark { background: #14773f; }
  .checkboxtoggler { transform: scale(.58); transform-origin: center; }
  #togglerLable { display: inline-grid; place-items: center; width: 35px; height: 28px; }
  .switch { font-size: 13px; }
  .switch input:checked + .slider { background: #168447; }
  .tooltip-container { display: inline-flex; padding: 5px 8px; background: var(--soft); color: var(--green); font-size: .8rem; }
  .tooltip-container:focus .tooltip, .tooltip-container:focus-within .tooltip { opacity: 1; visibility: visible; top: -38px; }
  .tooltip { z-index: 5; min-width: max-content; }
  :host([data-universe="bell"]) .bell { border-color: var(--text); }
  :host([data-universe="bell"]) .bell::before, :host([data-universe="bell"]) .bell::after { background: var(--text); }
  :host([data-universe="bell"]) .notification { padding: 10px 12px; }
  :host([data-universe="bell"]) .notification::before { content: none; }
  .notification.gradient-border { --borderSize: 1px; background: var(--surface); color: var(--text); width: auto; min-height: 50px; padding: 6px 12px; border-radius: 10px; }
  .notification.gradient-border::after { border-radius: 11px; background: linear-gradient(90deg, var(--line), var(--green), var(--line)); background-size: 300% 100%; }
  .notification .icon { width: 31px; height: 31px; background: var(--soft); color: var(--green); margin-right: 7px; }
  .notification .title, .notification .message { color: var(--text); }
  :host([data-universe="uploadLoader"]) .blocks { transform: scale(.32); transform-origin: top left; margin-bottom: -90px; margin-right: -110px; }
  :host([data-universe="downloadLoader"]) .loader { --dim: 27px; }
`;

function appendSlot(element: Element, name = 'label') {
  const slot = document.createElement('slot');
  slot.name = name;
  element.append(slot);
}

export function mountUniverse(host: HTMLElement, variant: UniverseVariant, label?: string) {
  host.dataset.universe = variant;
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const template = document.createElement('template');
  // The inputs are static, reviewed snippets from the imported MIT source pack.
  template.innerHTML = sources[variant];
  const content = template.content;
  const button = content.querySelector('button');
  if (button) {
    content.querySelectorAll('button').forEach(item => { if (item !== button) item.remove(); });
    button.type = 'button';
    button.classList.add('ui-button');
    if (variant === 'cta') {
      const text = button.querySelector('span')!;
      text.textContent = '';
      appendSlot(text);
    } else if (variant === 'browse') {
      const icons = Array.from(button.querySelectorAll('svg'));
      icons.forEach(svg => svg.setAttribute('aria-hidden', 'true'));
      button.replaceChildren(...icons);
      appendSlot(button);
    } else {
      button.textContent = '';
      appendSlot(button);
      if (variant === 'member' && label) button.setAttribute('alt', label);
    }
    if (label) button.setAttribute('aria-label', label);
  }
  const input = content.querySelector('input');
  if (input) {
    if (label) input.setAttribute('aria-label', label);
    if (variant.endsWith('Switch')) input.setAttribute('role', 'switch');
  }
  if (variant === 'tooltip') {
    const trigger = content.querySelector<HTMLElement>('.tooltip-container')!;
    trigger.tabIndex = 0;
    trigger.setAttribute('aria-describedby', 'hint');
    const tip = trigger.querySelector('.tooltip')!;
    tip.id = 'hint';
    tip.setAttribute('role', 'tooltip');
    tip.textContent = '';
    appendSlot(tip, 'hint');
    const text = trigger.querySelector('.text')!;
    text.textContent = '';
    appendSlot(text);
  }
  if (variant === 'toast') {
    const title = content.querySelector('.title')!;
    title.textContent = 'Amora';
    content.querySelector('.icon')!.textContent = '•';
    const message = content.querySelector('.message')!;
    message.textContent = label ?? '';
  }
  const styles = document.createElement('style');
  styles.textContent = baseStyles + refinements;
  root.replaceChildren(content, styles);
  return { button, input };
}

export function UniverseButton({ variant, children, onClick, type = 'button', value, disabled }: {
  variant: ButtonVariant; children: ReactNode; onClick?: () => void;
  type?: 'button' | 'submit'; value?: string; disabled?: boolean;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const proxy = useRef<HTMLButtonElement>(null);
  const actual = variant === 'story' ? 'browse' : variant === 'retry' ? 'primary' : variant;
  const label = typeof children === 'string' ? children : undefined;
  useLayoutEffect(() => {
    const { button } = mountUniverse(host.current!, actual, label);
    if (button) button.disabled = !!disabled;
  }, [actual, disabled, label]);
  return <span className="universe-control" ref={host} onClick={event => {
    const clicked = event.nativeEvent.composedPath().some(node =>
      node instanceof HTMLButtonElement && node.getRootNode() === host.current?.shadowRoot);
    if (!clicked || disabled) return;
    onClick?.();
    const button = proxy.current;
    if (button?.form) button.form.requestSubmit(button);
  }}>
    <span slot="label">{children}</span>
    {type === 'submit' && <button aria-hidden="true" tabIndex={-1} hidden type="submit" value={value} ref={proxy} />}
  </span>;
}

export function UniverseCheck({ variant, checked, onChange, children }: {
  variant: CheckVariant; checked: boolean; onChange: (value: boolean) => void; children: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const update = useRef(onChange);
  update.current = onChange;
  useLayoutEffect(() => {
    const result = mountUniverse(host.current!, variant, children);
    input.current = result.input;
    if (result.input) result.input.onchange = () => update.current(!!result.input?.checked);
  }, [variant, children]);
  useLayoutEffect(() => { if (input.current) input.current.checked = checked; }, [variant, checked]);
  return <span className="universe-choice"><span ref={host} /><span aria-hidden="true" onClick={() => input.current?.click()}>{children}</span>
    {variant === 'check' && <RiveArt name="checkmark-box" value={checked} />}</span>;
}

export function UniverseArt({ variant }: { variant: 'bell' | 'uploadLoader' | 'galleryLoader' | 'saveLoader' | 'downloadLoader' }) {
  const host = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { mountUniverse(host.current!, variant); }, [variant]);
  return <span className="universe-art" ref={host} aria-hidden="true" />;
}

export function UniverseTooltip({ label, hint }: { label: string; hint: string }) {
  const host = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { mountUniverse(host.current!, 'tooltip'); }, []);
  return <span ref={host}><span slot="label">{label}</span><span slot="hint">{hint}</span></span>;
}

export function UniverseNotice({ message }: { message: string }) {
  const host = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { mountUniverse(host.current!, 'toast', message); }, [message]);
  return <span ref={host} role="status" />;
}

export function mountLegacyControl(original: HTMLButtonElement, variant: 'member' | 'primary') {
  const host = document.createElement('span');
  host.className = 'universe-control legacy-bridge';
  const label = original.textContent?.trim() || '';
  const content = document.createElement('span');
  content.slot = 'label';
  content.textContent = label;
  const rive = original.querySelector<HTMLElement>('[data-rive]');
  if (rive) content.append(rive);
  host.append(content);
  original.before(host);
  const { button } = mountUniverse(host, variant, label);
  if (!button) { host.remove(); return; }
  original.hidden = true;
  button.onclick = () => {
    if (rive) rive.dataset.riveValue = 'submit';
    original.click();
  };
  if (rive) {
    button.onpointerenter = button.onfocus = () => { rive.dataset.riveValue = 'true'; };
    button.onpointerleave = button.onblur = () => { rive.dataset.riveValue = 'false'; };
  }
  return () => {
    if (rive) original.append(rive);
    original.hidden = false;
    host.remove();
  };
}
