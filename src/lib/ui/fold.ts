/** On a section's page, the whole radio shows at the top and folds into a navigation bar once you scroll. */
const root = document.documentElement;
/** Two different points, so a page resting between them doesn't flicker. */
const FOLD_AT = 24;
const OPEN_AT = 4;

const pieces = () => [...document.querySelectorAll<HTMLElement>('#radio .shell, #dial, #presets a')];

/** Moves each piece from where it was to where it is now. Works mid-move, because it starts from what is on screen. */
function morph(change: () => void) {
  const parts = pieces();
  const before = parts.map((p) => p.getBoundingClientRect());
  for (const p of parts) for (const a of p.getAnimations()) if (a.id === 'fold') a.cancel();
  change();
  const after = parts.map((p) => p.getBoundingClientRect());
  parts.forEach((p, i) => {
    const [a, b] = [before[i], after[i]];
    if (!a.width || !b.width) return;
    p.animate(
      [
        { transformOrigin: '0 0', translate: `${a.x - b.x}px ${a.y - b.y}px`, scale: `${a.width / b.width} ${a.height / b.height}` },
        { transformOrigin: '0 0', translate: '0 0', scale: '1 1' },
      ],
      { id: 'fold', duration: 340, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  });
}

export function fold(smooth: boolean): void {
  if (root.dataset.view !== 'page') return;
  const is = 'folded' in root.dataset;
  const should = is ? scrollY > OPEN_AT : scrollY > FOLD_AT;
  if (is === should) return;
  const change = () => void root.toggleAttribute('data-folded', should);
  if (smooth) morph(change);
  else change();
}

/** Tabbing to something the radio covers scrolls it clear, which also folds the radio. Not every browser does this itself. */
export function keepFocusClear(e: FocusEvent): void {
  const at = e.target as HTMLElement;
  if (root.dataset.view !== 'page' || !at.closest('main') || !at.matches(':focus-visible')) return;
  const covered = at.getBoundingClientRect().bottom + 10 - document.querySelector('#radio')!.getBoundingClientRect().top;
  if (covered > 0) scrollBy({ top: Math.max(covered, FOLD_AT + 8), behavior: 'instant' });
}
