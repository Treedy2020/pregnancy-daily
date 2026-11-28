// Native, interruptible motion. No frame loop, geometry reads or layout animation.
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const active = new Map();
const paperEase = 'cubic-bezier(.22,.78,.24,1)';
const springEase = 'cubic-bezier(.2,.8,.25,1.12)';
export const reducedMotion = () => preference.matches;

function stop(node) {
  active.get(node)?.cancel();
  active.delete(node);
}
function motion(node, frames, duration = 260, easing = paperEase) {
  if (!node || reducedMotion() || !node.animate) return Promise.resolve();
  if (active.has(node)) {
    const current = getComputedStyle(node);
    frames = frames.map((frame, index) => index ? frame : {...frame,
      ...(frame.transform !== undefined ? {transform:current.transform} : {}),
      ...(frame.opacity !== undefined ? {opacity:current.opacity} : {})
    });
  }
  stop(node);
  const animation = node.animate(frames, {duration, easing});
  active.set(node, animation);
  return animation.finished.catch(() => {}).finally(() => {
    if (active.get(node) === animation) active.delete(node);
  });
}
export function paperIn(node, direction = 1) {
  return motion(node, [
    {opacity:.55, transform:`translate3d(${direction * 7}px,5px,0)`},
    {opacity:1, transform:'translate3d(0,0,0)'}
  ]);
}
export function expandDetails(details) {
  delete details.dataset.motionClosing;
  details.open = true;
  [...details.children].slice(1).forEach(node => paperIn(node));
}

export function feedback(node) {
  return motion(node, [
    {transform:'scale(1)'}, {transform:'scale(.97)', offset:.28},
    {transform:'scale(1.012)', offset:.7}, {transform:'scale(1)'}
  ], 230, springEase);
}

// Keep the old drawing above the new one during date / due-date changes.
// Clones are decorative, contain no IDs and never enter the accessibility tree.
export function captureGrowth() {
  if (reducedMotion()) return null;
  const svg = document.querySelector('.growth-previous') || document.querySelector('.growth-svg');
  return svg?.cloneNode(true);
}
export function revealGrowth(previous) {
  const figure = document.querySelector('#growth-visual');
  figure.querySelectorAll('.growth-previous').forEach(node => { stop(node); node.remove(); });
  if (!previous || reducedMotion()) return;
  previous.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  previous.removeAttribute('aria-labelledby');
  previous.querySelectorAll('[aria-labelledby]').forEach(node => node.removeAttribute('aria-labelledby'));
  previous.setAttribute('aria-hidden', 'true'); previous.setAttribute('role', 'presentation');
  previous.classList.add('growth-previous');
  figure.append(previous);
  motion(previous, [{opacity:1},{opacity:0}], 300).then(() => previous.remove());
  motion(figure.querySelector('.growth-svg:not(.growth-previous)'), [
    {opacity:0,transform:'translate3d(0,3px,0)'}, {opacity:1,transform:'translate3d(0,0,0)'}
  ], 300);
  paperIn(figure.querySelector('figcaption'));
}

export function initMotion() {
  const sync = () => {
    document.documentElement.classList.toggle('reduced-motion', reducedMotion());
    if (!reducedMotion()) return;
    for (const animation of active.values()) animation.cancel();
    active.clear();
    document.querySelectorAll('.growth-previous').forEach(node => node.remove());
  };
  sync(); preference.addEventListener('change', sync);
  // Capture phase ensures dynamic buttons receive feedback before a render replaces them.
  document.addEventListener('click', event => {
    const control = event.target.closest('button, a, summary');
    if (control && !control.disabled) feedback(control);
    const summary = event.target.closest('summary');
    if (!summary || event.defaultPrevented) return;
    const details = summary.parentElement;
    if (details.tagName !== 'DETAILS') return;
    event.preventDefault();
    const content = [...details.children].filter(node => node !== summary);
    if (details.dataset.motionClosing === 'true') {
      delete details.dataset.motionClosing;
      content.forEach(node => paperIn(node));
      return;
    }
    if (!details.open) {
      details.open = true;
      content.forEach(node => paperIn(node));
    } else {
      details.dataset.motionClosing = 'true';
      Promise.all(content.map(node => motion(node, [
        {opacity:1,transform:'translateY(0)'}, {opacity:0,transform:'translateY(-3px)'}
      ], 140))).then(() => {
        if (details.dataset.motionClosing !== 'true') return;
        details.open = false; delete details.dataset.motionClosing;
      });
    }
  }, true);
  // Programmatic opens (insert material / stage care) retain native details semantics.
  document.addEventListener('toggle', event => {
    if (event.target.tagName === 'DETAILS' && event.target.open) {
      [...event.target.children].slice(1).forEach(node => paperIn(node));
    }
  }, true);
  document.addEventListener('change', event => {
    const target = event.target;
    if (target.matches('input, select')) feedback(target.closest('label') || target);
  });
  const status = new MutationObserver(entries => {
    for (const entry of entries) {
      const node = entry.target.nodeType === Node.TEXT_NODE ? entry.target.parentElement : entry.target;
      if (node.textContent.trim()) paperIn(node);
    }
  });
  for (const node of document.querySelectorAll('#material-status, #meal-status, #meal-permission-status')) {
    status.observe(node, {childList:true, characterData:true, subtree:true});
  }
}
