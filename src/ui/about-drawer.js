import { ABOUT_ENTRY } from './about-data.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function mountAboutDrawer(entry = ABOUT_ENTRY) {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
  const host = document.querySelector('.header-controls');
  if (!host || !entry || document.getElementById('desk-about-trigger')) return;

  const trigger = el('button', 'about-pill-btn');
  trigger.type = 'button';
  trigger.id = 'desk-about-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');

  const dot = el('span', 'about-pill-dot', '?');
  dot.setAttribute('aria-hidden', 'true');
  const label = el('span', 'about-pill-label', entry.triggerLabel);
  trigger.append(dot, label);
  host.append(trigger);

  const layer = el('div', 'about-drawer-layer');
  layer.hidden = true;

  const scrim = el('button', 'about-drawer-scrim');
  scrim.type = 'button';
  scrim.tabIndex = -1;
  scrim.setAttribute('aria-label', `Dismiss ${entry.triggerLabel}`);

  const drawer = el('aside', 'about-drawer');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-labelledby', 'desk-about-title');

  const head = el('header', 'about-drawer-head');
  const titleGroup = el('div', 'about-drawer-title-group');
  titleGroup.append(
    el('span', 'about-drawer-eyebrow', 'Portfolio app'),
    Object.assign(el('h2', 'about-drawer-title', entry.name), { id: 'desk-about-title' })
  );
  const closeBtn = el('button', 'about-drawer-close');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', `Close ${entry.triggerLabel}`);
  closeBtn.append(Object.assign(el('span', '', '×'), { ariaHidden: 'true' }));
  head.append(titleGroup, closeBtn);

  const body = el('div', 'about-drawer-body');
  const blockDefs = [
    { data: entry.blocks.problem, extraClass: '' },
    { data: entry.blocks.dataBoundary, extraClass: 'is-muted' },
    { data: entry.blocks.tryNow, extraClass: 'is-try' },
  ];
  for (const { data, extraClass } of blockDefs) {
    const section = el('section', `about-drawer-block${extraClass ? ` ${extraClass}` : ''}`);
    section.append(
      el('h3', 'about-drawer-kicker', data.heading),
      el('p', 'about-drawer-copy', data.body)
    );
    body.append(section);
  }

  drawer.append(head, body);
  layer.append(scrim, drawer);

  let isOpen = false;
  const setOpen = (next) => {
    isOpen = next;
    layer.hidden = !isOpen;
    trigger.setAttribute('aria-expanded', String(isOpen));
    trigger.classList.toggle('is-open', isOpen);
    if (isOpen) {
      if (!layer.isConnected) document.body.append(layer);
      closeBtn.focus();
    } else {
      if (layer.isConnected) layer.remove();
      trigger.focus();
    }
  };

  trigger.addEventListener('click', () => setOpen(!isOpen));
  closeBtn.addEventListener('click', () => setOpen(false));
  scrim.addEventListener('click', () => setOpen(false));
  window.addEventListener('keydown', (event) => {
    if (isOpen && event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  }, true);
}
